import { extname } from 'node:path';
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Optional,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import { SafeText } from '../../common/validation/safe-text.decorator';
import type { Request, Response } from 'express';
import { Model, trusted, Types } from 'mongoose';
import { memoryStorage } from 'multer';
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import {
  PaymentMethod,
  type PaymentMethodDocument,
} from '../payment-methods/schemas/payment-method.schema';
import {
  createDepositWithUniqueNumber,
  isDuplicateKeyError,
} from './deposit-number.util';
import { DepositOcrService } from './deposit-ocr.service';
import {
  MAX_RECEIPT_SIZE_BYTES,
  resolvePrivateReceiptPath,
  savePrivateReceiptFile,
} from './deposit-receipt-storage.util';
import {
  ACTIVE_DEPOSIT_STATUSES,
  assertDepositTransition,
  buildExpiredPendingFilter,
  buildStatusHistoryEntry,
  DEPOSIT_EXPIRY_MS,
  isDepositExpiredAt,
} from './deposit-state-machine';
import {
  CustomerDeposit,
  type CustomerDepositDocument,
} from './schemas/customer-deposit.schema';

const EGYPTIAN_MOBILE_REGEX = /^01[0125]\d{8}$/;

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class SubmitCustomerDepositDto {
  @Type(() => Number)
  @IsNumber({}, { message: 'المبلغ يجب أن يكون رقماً.' })
  @IsPositive({ message: 'المبلغ يجب أن يكون أكبر من صفر.' })
  amount!: number;

  @SafeText({ allow: '()-/_.:', maxLength: 80 })
  @IsNotEmpty({ message: 'وسيلة الدفع مطلوبة.' })
  paymentMethod!: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @SafeText({ allow: '+@._-', maxLength: 60 })
  senderNumber?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @SafeText({ allow: '-_/.', maxLength: 80 })
  transactionReference?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  receiptUrl?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @SafeText({ allow: '.,-_/()', maxLength: 500 })
  internalNotes?: string;
}

@ApiTags('Customer Deposits')
@Controller('deposits')
export class CustomerDepositsController {
  private readonly logger = new Logger(CustomerDepositsController.name);

  constructor(
    @InjectModel(CustomerDeposit.name)
    private readonly depositModel: Model<CustomerDepositDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly depositOcrService: DepositOcrService,
    @Optional()
    @InjectModel(PaymentMethod.name)
    private readonly paymentMethodModel?: Model<PaymentMethodDocument>,
  ) {}

  private extractCustomerId(req: Request): Types.ObjectId {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    if (!token) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة.');
    }

    let payload: { sub?: string; type?: string };
    try {
      payload = this.jwtService.verify<{ sub?: string; type?: string }>(token, {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new UnauthorizedException('انتهت صلاحية الجلسة، يرجى تسجيل الدخول.');
    }

    if (
      payload.type !== 'customer' ||
      !payload.sub ||
      !Types.ObjectId.isValid(payload.sub)
    ) {
      throw new UnauthorizedException('جلسة غير صالحة.');
    }

    return new Types.ObjectId(payload.sub);
  }

  private formatCustomerDeposit(d: CustomerDepositDocument) {
    const normalizedStatus = d.status === 'approved' ? 'confirmed' : d.status;
    return {
      id: d._id.toString(),
      depositNumber: d.depositNumber ?? null,
      requestNumber: d.depositNumber ?? null,
      amount: d.amount,
      paymentMethod: d.paymentMethod,
      senderNumber: d.senderNumber || '',
      status: normalizedStatus,
      expiresAt: d.expiresAt ? d.expiresAt.toISOString() : null,
      confirmedAt: d.confirmedAt ? d.confirmedAt.toISOString() : null,
      transactionReference: d.transactionReference,
      receiptUrl: d.receiptUrl
        ? `/api/v1/deposits/${d._id.toString()}/receipt`
        : null,
      receiptUploadedAt: d.receiptUploadedAt
        ? d.receiptUploadedAt.toISOString()
        : null,
      rejectionReason: d.rejectionReason,
      internalNotes: d.internalNotes || '',
      ocrStatus: d.ocrStatus ?? 'not_applicable',
      reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
      createdAt: d.createdAt.toISOString(),
    };
  }

  /**
   * Lazily transitions any pending deposit whose 20-minute window has elapsed to `expired`.
   */
  private async applyLazyExpiry(
    doc: CustomerDepositDocument,
    now = new Date(),
  ): Promise<CustomerDepositDocument> {
    if (!isDepositExpiredAt(doc.status, doc.expiresAt, doc.createdAt, now)) {
      return doc;
    }

    const updated = await this.depositModel
      .findOneAndUpdate(
        { _id: doc._id, status: 'pending' },
        {
          $set: { status: 'expired' },
          $push: {
            statusHistory: buildStatusHistoryEntry({
              from: 'pending',
              to: 'expired',
              actor: 'system:lazy_expiry',
              at: now,
              note: 'انتهت مهلة الـ 20 دقيقة',
            }),
          },
        },
        { new: true },
      )
      .exec();

    return updated ?? doc;
  }

  private async expireStalePendingForCustomer(
    customerId: Types.ObjectId,
    now = new Date(),
  ): Promise<void> {
    try {
      await this.depositModel
        .updateMany(buildExpiredPendingFilter(now, customerId), {
          $set: { status: 'expired' },
          $push: {
            statusHistory: buildStatusHistoryEntry({
              from: 'pending',
              to: 'expired',
              actor: 'system:lazy_expiry',
              at: now,
              note: 'انتهت مهلة الـ 20 دقيقة',
            }),
          },
        })
        .exec();
    } catch (err) {
      this.logger.error(
        `Lazy expiry failed for customer ${customerId.toString()}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async findActiveDepositForCustomer(
    customerId: Types.ObjectId,
  ): Promise<CustomerDepositDocument | null> {
    await this.expireStalePendingForCustomer(customerId);
    const active = await this.depositModel
      .findOne({
        customerId,
        status: trusted({ $in: [...ACTIVE_DEPOSIT_STATUSES] }),
      })
      .sort({ createdAt: -1 })
      .exec();

    if (!active) return null;
    try {
      const checked = await this.applyLazyExpiry(active);
      return ACTIVE_DEPOSIT_STATUSES.includes(checked.status) ? checked : null;
    } catch (err) {
      this.logger.error(
        `applyLazyExpiry failed for deposit ${active._id.toString()}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return active;
    }
  }

  @Get('active')
  @ApiOperation({ summary: 'Get active deposit request for authenticated customer' })
  async getActiveDeposit(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);
    const active = await this.findActiveDepositForCustomer(customerId);
    return {
      deposit: active ? this.formatCustomerDeposit(active) : null,
      serverTime: new Date().toISOString(),
    };
  }

  @Get('my')
  @ApiOperation({ summary: 'List deposit requests for authenticated customer' })
  async listMyDeposits(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);
    await this.expireStalePendingForCustomer(customerId);

    const docs = await this.depositModel
      .find({ customerId })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();

    return {
      deposits: docs.map((d) => this.formatCustomerDeposit(d)),
      serverTime: new Date().toISOString(),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single deposit request details (owner only)' })
  async getDepositById(@Req() req: Request, @Param('id') id: string) {
    const customerId = this.extractCustomerId(req);
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }

    const doc = await this.depositModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    if (!doc.customerId.equals(customerId)) {
      throw new ForbiddenException('لا تملك صلاحية عرض هذا الطلب.');
    }

    const fresh = await this.applyLazyExpiry(doc);
    return {
      deposit: this.formatCustomerDeposit(fresh),
      serverTime: new Date().toISOString(),
    };
  }

  @Get(':id/receipt')
  @ApiOperation({ summary: 'Stream deposit receipt image (owner only)' })
  async getDepositReceipt(
    @Req() req: Request,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const customerId = this.extractCustomerId(req);
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }

    const doc = await this.depositModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    if (!doc.customerId.equals(customerId)) {
      throw new ForbiddenException('لا تملك صلاحية عرض هذا الإيصال.');
    }
    if (!doc.receiptUrl) {
      throw new NotFoundException('لا يوجد إيصال مرفق لهذا الطلب.');
    }

    const filePath = resolvePrivateReceiptPath(doc.receiptUrl);
    if (!filePath) {
      throw new NotFoundException('ملف الإيصال غير متوفر على الخادم.');
    }

    const ext = extname(filePath).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.pdf'
            ? 'application/pdf'
            : 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.sendFile(filePath);
  }

  @Post('receipt')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_RECEIPT_SIZE_BYTES },
    }),
  )
  @ApiOperation({ summary: 'Upload transfer receipt image for deposit' })
  uploadReceipt(
    @Req() req: Request,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    this.extractCustomerId(req);
    if (!file || !file.buffer || file.size <= 0) {
      throw new BadRequestException('يرجى إرفاق صورة الإيصال.');
    }

    const saved = savePrivateReceiptFile(file.buffer);
    return {
      receiptUrl: saved.storageRef,
    };
  }

  @Post(':id/receipt')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_RECEIPT_SIZE_BYTES },
    }),
  )
  @ApiOperation({ summary: 'Upload receipt for existing pending/expired deposit' })
  async uploadReceiptForDeposit(
    @Req() req: Request,
    @Param('id') id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const customerId = this.extractCustomerId(req);
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    if (!file || !file.buffer || file.size <= 0) {
      throw new BadRequestException('يرجى إرفاق صورة الإيصال.');
    }

    const doc = await this.depositModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    if (!doc.customerId.equals(customerId)) {
      throw new ForbiddenException('لا تملك صلاحية تعديل هذا الطلب.');
    }

    const fresh = await this.applyLazyExpiry(doc);
    const now = new Date();
    assertDepositTransition(fresh.status, 'under_review', {
      expiresAt: fresh.expiresAt,
      createdAt: fresh.createdAt,
      now,
    });

    const saved = savePrivateReceiptFile(file.buffer);
    const ocrResult = await this.depositOcrService.analyzeReceiptUrl(
      saved.storageRef,
    );

    const isLateMatch = fresh.status === 'expired';

    try {
      const updated = await this.depositModel
        .findOneAndUpdate(
          { _id: fresh._id, status: fresh.status },
          {
            $set: {
              status: 'under_review',
              receiptUrl: saved.storageRef,
              receiptUploadedAt: now,
              ocrText: ocrResult.ocrText,
              ocrConfidence: ocrResult.ocrConfidence,
              ocrStatus: ocrResult.ocrStatus,
              receiptSha256: ocrResult.receiptSha256,
              ...(isLateMatch ? { lateMatch: true } : {}),
            },
            $push: {
              statusHistory: buildStatusHistoryEntry({
                from: fresh.status,
                to: 'under_review',
                actor: `customer:${customerId.toString()}`,
                at: now,
                note: isLateMatch
                  ? 'رفع إيصال متأخر خلال 24 ساعة بعد انتهاء المهلة'
                  : 'تم رفع إيصال التحويل',
              }),
            },
          },
          { new: true },
        )
        .exec();

      if (!updated) {
        throw new ConflictException(
          'تغيرت حالة الطلب أثناء رفع الإيصال، يرجى تحديث الصفحة.',
        );
      }

      return {
        deposit: this.formatCustomerDeposit(updated),
        serverTime: new Date().toISOString(),
      };
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        const active = await this.findActiveDepositForCustomer(customerId);
        throw new ConflictException({
          statusCode: HttpStatus.CONFLICT,
          message:
            'لديك طلب إيداع نشط بالفعل حاليًا، ولا يمكن إعادة فتح هذا الطلب المنتهي. يرجى التواصل مع الدعم الفني لمراجعة التحويل.',
          activeDeposit: active ? this.formatCustomerDeposit(active) : null,
        });
      }
      throw err;
    }
  }

  @Post(':id/cancel')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a pending deposit request' })
  async cancelDeposit(@Req() req: Request, @Param('id') id: string) {
    const customerId = this.extractCustomerId(req);
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }

    const doc = await this.depositModel.findById(id).exec();
    if (!doc) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    if (!doc.customerId.equals(customerId)) {
      throw new ForbiddenException('لا تملك صلاحية إلغاء هذا الطلب.');
    }

    const fresh = await this.applyLazyExpiry(doc);
    assertDepositTransition(fresh.status, 'cancelled');

    const now = new Date();
    const updated = await this.depositModel
      .findOneAndUpdate(
        { _id: fresh._id, status: 'pending' },
        {
          $set: { status: 'cancelled' },
          $push: {
            statusHistory: buildStatusHistoryEntry({
              from: 'pending',
              to: 'cancelled',
              actor: `customer:${customerId.toString()}`,
              at: now,
              note: 'تم الإلغاء بواسطة العميل',
            }),
          },
        },
        { new: true },
      )
      .exec();

    if (!updated) {
      throw new ConflictException('لا يمكن إلغاء هذا الطلب بعد تغير حالته.');
    }

    return {
      deposit: this.formatCustomerDeposit(updated),
      serverTime: new Date().toISOString(),
    };
  }

  @Post()
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  @ApiOperation({ summary: 'Submit a new customer deposit request' })
  async createDeposit(
    @Req() req: Request,
    @Body() dto: SubmitCustomerDepositDto,
  ) {
    const customerId = this.extractCustomerId(req);
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException('المبلغ يجب أن يكون أكبر من صفر.');
    }

    const methodName = dto.paymentMethod.trim();
    const cleanSender = dto.senderNumber?.trim() || '';
    if (cleanSender && !EGYPTIAN_MOBILE_REGEX.test(cleanSender)) {
      // Allow non-phone identifiers only if payment method is not a local Egyptian wallet
      const isLocalWallet =
        methodName.includes('فودافون') ||
        methodName.includes('اتصالات') ||
        methodName.includes('اورانج') ||
        methodName.toLowerCase().includes('vodafone') ||
        methodName.toLowerCase().includes('cash');
      if (isLocalWallet) {
        throw new BadRequestException(
          'رقم المرسل غير صحيح. يجب إدخال رقم هاتف مصري مكون من 11 رقمًا يبدأ بـ 01.',
        );
      }
    }

    // Validate min/max amount from PaymentMethod config when available
    if (this.paymentMethodModel) {
      const configuredMethod = await this.paymentMethodModel
        .findOne(
          trusted({
            $or: [{ nameAr: methodName }, { nameEn: methodName }, { code: methodName }],
            active: true,
          }),
        )
        .lean()
        .exec();

      if (configuredMethod) {
        if (
          typeof configuredMethod.minAmount === 'number' &&
          dto.amount < configuredMethod.minAmount
        ) {
          throw new BadRequestException(
            `الحد الأدنى للإيداع عبر ${methodName} هو ${configuredMethod.minAmount}.`,
          );
        }
        if (
          typeof configuredMethod.maxAmount === 'number' &&
          dto.amount > configuredMethod.maxAmount
        ) {
          throw new BadRequestException(
            `الحد الأقصى للإيداع عبر ${methodName} هو ${configuredMethod.maxAmount}.`,
          );
        }
      }
    }

    // Check active request first (after lazy-expiring stale pending requests)
    const existingActive = await this.findActiveDepositForCustomer(customerId);
    if (existingActive) {
      throw new ConflictException({
        statusCode: HttpStatus.CONFLICT,
        message: 'لديك طلب إيداع نشط بالفعل. يرجى إتمامه أو إلغاؤه أولاً.',
        activeDeposit: this.formatCustomerDeposit(existingActive),
      });
    }

    const cleanReceiptUrl = dto.receiptUrl?.trim() || null;
    const ocrResult = cleanReceiptUrl
      ? await this.depositOcrService.analyzeReceiptUrl(cleanReceiptUrl)
      : null;

    const now = new Date();
    const expiresAt = new Date(now.getTime() + DEPOSIT_EXPIRY_MS);
    const initialStatus = cleanReceiptUrl ? 'under_review' : 'pending';

    try {
      const created = await createDepositWithUniqueNumber((depositNumber) =>
        this.depositModel.create({
          depositNumber,
          customerId,
          amount: Math.round(dto.amount * 100) / 100,
          paymentMethod: methodName,
          senderNumber: cleanSender,
          status: initialStatus,
          expiresAt,
          transactionReference: dto.transactionReference?.trim() || '',
          receiptUrl: cleanReceiptUrl,
          receiptUploadedAt: cleanReceiptUrl ? now : null,
          ocrText: ocrResult?.ocrText ?? null,
          ocrConfidence: ocrResult?.ocrConfidence ?? null,
          ocrStatus: ocrResult?.ocrStatus ?? 'not_applicable',
          receiptSha256: ocrResult?.receiptSha256 ?? null,
          internalNotes: dto.internalNotes?.trim() || '',
          statusHistory: [
            buildStatusHistoryEntry({
              from: null,
              to: initialStatus,
              actor: `customer:${customerId.toString()}`,
              at: now,
            }),
          ],
        }),
      );

      return {
        deposit: this.formatCustomerDeposit(created),
        serverTime: new Date().toISOString(),
      };
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        const active = await this.findActiveDepositForCustomer(customerId);
        throw new ConflictException({
          statusCode: HttpStatus.CONFLICT,
          message: 'لديك طلب إيداع نشط بالفعل. يرجى إتمامه أو إلغاؤه أولاً.',
          activeDeposit: active ? this.formatCustomerDeposit(active) : null,
        });
      }
      throw err;
    }
  }
}
