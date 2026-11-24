import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import type { AuthenticatedAdminContext } from '../../common/decorators/current-admin.decorator';
import type { RequestMeta } from '../../common/utils/request-meta.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { createDepositWithUniqueNumber } from './deposit-number.util';
import { DepositOcrService } from './deposit-ocr.service';
import { resolvePrivateReceiptPath } from './deposit-receipt-storage.util';
import {
  assertDepositTransition,
  buildStatusHistoryEntry,
  DEPOSIT_EXPIRY_MS,
} from './deposit-state-machine';
import {
  canTransitionOrderStatus,
  isFinalOrderStatus,
} from './order-state-machine';
import {
  Customer,
  type CustomerDocument,
} from './schemas/customer.schema';
import {
  CustomerDeposit,
  type CustomerDepositDocument,
} from './schemas/customer-deposit.schema';
import {
  CustomerOrder,
  type CustomerOrderDocument,
  type CustomerOrderStatus,
} from './schemas/customer-order.schema';
import {
  CustomerWallet,
  type CustomerWalletDocument,
} from './schemas/customer-wallet.schema';
import {
  WalletTransaction,
  type WalletTransactionDocument,
  type WalletTransactionType,
} from './schemas/wallet-transaction.schema';

@Injectable()
export class CustomersFinanceService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    @InjectModel(CustomerWallet.name)
    private readonly walletModel: Model<CustomerWalletDocument>,
    @InjectModel(WalletTransaction.name)
    private readonly txModel: Model<WalletTransactionDocument>,
    @InjectModel(CustomerDeposit.name)
    private readonly depositModel: Model<CustomerDepositDocument>,
    @InjectModel(CustomerOrder.name)
    private readonly orderModel: Model<CustomerOrderDocument>,
    private readonly auditLogsService: AuditLogsService,
    @Optional() private readonly depositOcrService?: DepositOcrService,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  private async resolveCustomer(idOrCode: string): Promise<CustomerDocument> {
    const trimmed = idOrCode.trim();
    const customer = Types.ObjectId.isValid(trimmed)
      ? await this.customerModel.findById(trimmed).exec()
      : await this.customerModel
          .findOne({ customerCode: trimmed.toUpperCase() })
          .exec();

    if (!customer) {
      throw new NotFoundException('العميل غير موجود.');
    }
    return customer;
  }

  /**
   * Runs `work` inside a MongoDB transaction when connected to a Replica Set,
   * and falls back cleanly on standalone MongoDB instances (dev/test).
   */
  private async runWithOptionalTransaction<T>(
    work: (session: ClientSession | null) => Promise<T>,
  ): Promise<T> {
    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('Transaction numbers are only allowed') ||
        msg.includes('replica set')
      ) {
        return work(null);
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  async ensureWalletForCustomer(
    customerId: Types.ObjectId,
    session: ClientSession | null = null,
  ): Promise<CustomerWalletDocument> {
    const existing = await this.walletModel
      .findOne({ customerId })
      .session(session)
      .exec();
    if (existing) return existing;

    const [created] = await this.walletModel.create(
      [
        {
          customerId,
          balance: 0,
          totalDeposits: 0,
          totalWithdrawals: 0,
          totalSpending: 0,
          status: 'active',
        },
      ],
      session ? { session } : undefined,
    );
    return created;
  }

  async applyWalletMovement(params: {
    customerId: Types.ObjectId;
    direction: 'credit' | 'debit';
    type: WalletTransactionType;
    amount: number;
    description: string;
    performedBy: string;
    referenceId?: string | null;
    idempotencyKey?: string | null;
    session?: ClientSession | null;
  }): Promise<{
    wallet: CustomerWalletDocument;
    transaction: WalletTransactionDocument;
    duplicate?: boolean;
  }> {
    const amount = Math.round(params.amount * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('المبلغ يجب أن يكون أكبر من صفر.');
    }

    if (params.idempotencyKey?.trim()) {
      const existingTx = await this.txModel
        .findOne({ idempotencyKey: params.idempotencyKey.trim() })
        .session(params.session ?? null)
        .exec();
      if (existingTx) {
        const wallet = await this.ensureWalletForCustomer(
          params.customerId,
          params.session ?? null,
        );
        return { wallet, transaction: existingTx, duplicate: true };
      }
    }

    const execute = async (session: ClientSession | null) => {
      const wallet = await this.ensureWalletForCustomer(
        params.customerId,
        session,
      );

      if (wallet.status === 'frozen') {
        throw new BadRequestException('محفظة العميل مجمدة حالياً.');
      }

      const balanceBefore = wallet.balance;
      let balanceAfter = balanceBefore;

      if (params.direction === 'credit') {
        balanceAfter = Math.round((balanceBefore + amount) * 100) / 100;
        const inc: Record<string, number> = { balance: amount };
        if (params.type === 'deposit') inc.totalDeposits = amount;

        const updated = await this.walletModel
          .findOneAndUpdate(
            { _id: wallet._id },
            {
              $inc: inc,
              $set: { lastTransactionAt: new Date() },
            },
            { new: true, session: session ?? undefined },
          )
          .exec();
        if (!updated) {
          throw new NotFoundException('محفظة العميل غير موجودة.');
        }

        const [tx] = await this.txModel.create(
          [
            {
              customerId: params.customerId,
              walletId: wallet._id,
              direction: 'credit',
              type: params.type,
              amount,
              balanceBefore,
              balanceAfter: updated.balance,
              referenceId: params.referenceId ?? null,
              idempotencyKey: params.idempotencyKey?.trim() || null,
              description: params.description,
              performedBy: params.performedBy,
            },
          ],
          session ? { session } : undefined,
        );

        return { wallet: updated, transaction: tx };
      } else {
        // Atomic guard against negative balance
        const inc: Record<string, number> = { balance: -amount };
        if (params.type === 'withdrawal') inc.totalWithdrawals = amount;
        if (params.type === 'purchase') inc.totalSpending = amount;

        const updatedDoc = await this.walletModel.collection.findOneAndUpdate(
          { _id: wallet._id, balance: { $gte: amount } },
          {
            $inc: inc,
            $set: { lastTransactionAt: new Date() },
          },
          { returnDocument: 'after', session: session ?? undefined },
        );

        if (!updatedDoc) {
          throw new BadRequestException('رصيد محفظة العميل غير كافٍ.');
        }
        const updated = (await this.walletModel
          .findById(wallet._id)
          .session(session)
          .exec())!;
        balanceAfter = updated.balance;

        const [tx] = await this.txModel.create(
          [
            {
              customerId: params.customerId,
              walletId: wallet._id,
              direction: 'debit',
              type: params.type,
              amount,
              balanceBefore,
              balanceAfter,
              referenceId: params.referenceId ?? null,
              idempotencyKey: params.idempotencyKey?.trim() || null,
              description: params.description,
              performedBy: params.performedBy,
            },
          ],
          session ? { session } : undefined,
        );

        return { wallet: updated, transaction: tx };
      }
    };

    if (params.session !== undefined) {
      return execute(params.session);
    }
    return this.runWithOptionalTransaction(execute);
  }

  async creditCustomerWallet(
    customerIdOrCode: string,
    input: {
      amount: number;
      description?: string;
      idempotencyKey?: string;
      referenceId?: string;
    },
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(customerIdOrCode);
    const result = await this.applyWalletMovement({
      customerId: customer._id,
      direction: 'credit',
      type: 'adjustment',
      amount: input.amount,
      description: input.description?.trim() || 'إضافة رصيد إداري',
      performedBy: admin.email,
      referenceId: input.referenceId ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
    });

    if (!result.duplicate) {
      await this.auditLogsService.record({
        actorId: admin.id,
        actorEmail: admin.email,
        module: 'المحافظ المالية',
        action: 'إضافة رصيد لمحفظة عميل',
        entityId: customer._id.toString(),
        summary: `إضافة ${input.amount} ${customer.currency} إلى محفظة (${customer.displayName} - ${customer.customerCode}).`,
        result: 'success',
        ...meta,
      });
    }

    return {
      wallet: this.formatWallet(result.wallet, customer),
      transaction: this.formatTransaction(result.transaction, customer),
      duplicate: Boolean(result.duplicate),
    };
  }

  async debitCustomerWallet(
    customerIdOrCode: string,
    input: {
      amount: number;
      description?: string;
      idempotencyKey?: string;
      referenceId?: string;
    },
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(customerIdOrCode);
    const result = await this.applyWalletMovement({
      customerId: customer._id,
      direction: 'debit',
      type: 'withdrawal',
      amount: input.amount,
      description: input.description?.trim() || 'خصم رصيد إداري',
      performedBy: admin.email,
      referenceId: input.referenceId ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
    });

    if (!result.duplicate) {
      await this.auditLogsService.record({
        actorId: admin.id,
        actorEmail: admin.email,
        module: 'المحافظ المالية',
        action: 'خصم رصيد من محفظة عميل',
        entityId: customer._id.toString(),
        summary: `خصم ${input.amount} ${customer.currency} من محفظة (${customer.displayName} - ${customer.customerCode}).`,
        result: 'success',
        ...meta,
      });
    }

    return {
      wallet: this.formatWallet(result.wallet, customer),
      transaction: this.formatTransaction(result.transaction, customer),
      duplicate: Boolean(result.duplicate),
    };
  }

  async toggleFreezeWallet(
    customerIdOrCode: string,
    freeze: boolean,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(customerIdOrCode);
    const wallet = await this.ensureWalletForCustomer(customer._id);
    wallet.status = freeze ? 'frozen' : 'active';
    await wallet.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'المحافظ المالية',
      action: freeze ? 'تجميد محفظة عميل' : 'إلغاء تجميد محفظة عميل',
      entityId: customer._id.toString(),
      summary: `${freeze ? 'تجميد' : 'تفعيل'} محفظة العميل (${customer.displayName} - ${customer.customerCode}).`,
      result: 'success',
      ...meta,
    });

    return { wallet: this.formatWallet(wallet, customer) };
  }

  async listWallets() {
    const [wallets, customers] = await Promise.all([
      this.walletModel.find().sort({ updatedAt: -1 }).exec(),
      this.customerModel.find().exec(),
    ]);
    const custMap = new Map<string, CustomerDocument>();
    for (const c of customers) custMap.set(c._id.toString(), c);

    const formatted = wallets
      .map((w) => {
        const c = custMap.get(w.customerId.toString());
        return c ? this.formatWallet(w, c) : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const stats = {
      totalBalance: formatted.reduce((s, w) => s + w.balance, 0),
      deposits: formatted.reduce((s, w) => s + w.totalDeposits, 0),
      spending: formatted.reduce((s, w) => s + w.totalSpending, 0),
      pendingDeposits: await this.depositModel
        .countDocuments({ status: 'pending' })
        .exec(),
      activeWallets: formatted.filter((w) => w.status === 'active').length,
      transactions: await this.txModel.countDocuments().exec(),
    };

    return { wallets: formatted, stats };
  }

  async getWalletDetail(customerIdOrCode: string) {
    const customer = await this.resolveCustomer(customerIdOrCode);
    const wallet = await this.ensureWalletForCustomer(customer._id);
    const transactions = await this.txModel
      .find({ customerId: customer._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .exec();

    return {
      wallet: this.formatWallet(wallet, customer),
      transactions: transactions.map((t) =>
        this.formatTransaction(t, customer),
      ),
    };
  }

  async createDeposit(
    input: {
      customerId: string;
      amount: number;
      paymentMethod: string;
      senderNumber?: string;
      transactionReference?: string;
      receiptUrl?: string;
    },
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(input.customerId);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + DEPOSIT_EXPIRY_MS);
    const deposit = await createDepositWithUniqueNumber((depositNumber) =>
      this.depositModel.create({
        depositNumber,
        customerId: customer._id,
        amount: Math.round(input.amount * 100) / 100,
        paymentMethod: input.paymentMethod.trim(),
        senderNumber: input.senderNumber?.trim() || '',
        status: 'pending',
        expiresAt,
        transactionReference: input.transactionReference?.trim() || '',
        receiptUrl: input.receiptUrl?.trim() || null,
        statusHistory: [
          buildStatusHistoryEntry({
            from: null,
            to: 'pending',
            actor: admin.email,
            at: now,
          }),
        ],
      }),
    );

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'الإيداعات',
      action: 'إنشاء طلب إيداع',
      entityId: deposit._id.toString(),
      summary: `إنشاء إيداع بمبلغ ${deposit.amount} للعميل (${customer.customerCode}).`,
      result: 'success',
      ...meta,
    });

    return { deposit: this.formatDeposit(deposit, customer) };
  }

  async approveDeposit(
    depositId: string,
    input: { internalNotes?: string },
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(depositId)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }

    return this.runWithOptionalTransaction(async (session) => {
      const existing = await this.depositModel
        .findById(depositId)
        .session(session)
        .exec();
      if (!existing) {
        throw new NotFoundException('طلب الإيداع غير موجود.');
      }

      if (existing.status === 'confirmed' || existing.status === 'approved') {
        const customer = await this.customerModel
          .findById(existing.customerId)
          .session(session)
          .exec();
        return {
          deposit: customer
            ? this.formatDeposit(existing, customer)
            : existing,
          alreadyApproved: true,
        };
      }

      assertDepositTransition(existing.status, 'confirmed');
      const now = new Date();
      const reviewNote = input.internalNotes?.trim() || existing.internalNotes;

      const lockedDeposit = await this.depositModel
        .findOneAndUpdate(
          { _id: existing._id, status: existing.status },
          {
            $set: {
              status: 'confirmed',
              confirmedAt: now,
              reviewedBy: admin.email,
              reviewedAt: now,
              reviewNote: input.internalNotes?.trim() || null,
              internalNotes: reviewNote,
            },
            $push: {
              statusHistory: buildStatusHistoryEntry({
                from: existing.status,
                to: 'confirmed',
                actor: admin.email,
                at: now,
                note: input.internalNotes?.trim(),
              }),
            },
          },
          { new: true, session: session ?? undefined },
        )
        .exec();

      if (!lockedDeposit) {
        throw new ConflictException('تم تعديل حالة الإيداع من عملية أخرى.');
      }

      const customer = await this.customerModel
        .findById(lockedDeposit.customerId)
        .session(session)
        .exec();
      if (!customer) {
        throw new NotFoundException('العميل المرتبط بالإيداع غير موجود.');
      }

      const { transaction } = await this.applyWalletMovement({
        customerId: customer._id,
        direction: 'credit',
        type: 'deposit',
        amount: lockedDeposit.amount,
        description: `اعتماد إيداع (${lockedDeposit.paymentMethod})`,
        performedBy: admin.email,
        referenceId: lockedDeposit._id.toString(),
        idempotencyKey: `deposit_approve_${lockedDeposit._id.toString()}`,
        session,
      });

      if (transaction?._id) {
        await this.depositModel
          .updateOne(
            { _id: lockedDeposit._id },
            { $set: { walletTransactionId: transaction._id } },
            session ? { session } : undefined,
          )
          .exec();
        lockedDeposit.walletTransactionId = transaction._id;
      }

      await this.auditLogsService.record({
        actorId: admin.id,
        actorEmail: admin.email,
        module: 'الإيداعات',
        action: 'اعتماد طلب إيداع',
        entityId: lockedDeposit._id.toString(),
        summary: `اعتماد إيداع ${lockedDeposit.amount} للعميل (${customer.customerCode}).`,
        result: 'success',
        ...meta,
      });

      return {
        deposit: this.formatDeposit(lockedDeposit, customer),
        alreadyApproved: false,
      };
    });
  }

  async rejectDeposit(
    depositId: string,
    input: { reason?: string; internalNotes?: string },
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(depositId)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    const cleanReason = input.reason?.trim();
    if (!cleanReason) {
      throw new BadRequestException('يرجى إدخال سبب الرفض.');
    }

    const existing = await this.depositModel.findById(depositId).exec();
    if (!existing) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    assertDepositTransition(existing.status, 'rejected');

    const now = new Date();
    const updated = await this.depositModel
      .findOneAndUpdate(
        { _id: existing._id, status: existing.status },
        {
          $set: {
            status: 'rejected',
            reviewedBy: admin.email,
            reviewedAt: now,
            rejectionReason: cleanReason,
            reviewNote: input.internalNotes?.trim() || null,
            internalNotes: input.internalNotes?.trim() || existing.internalNotes,
          },
          $push: {
            statusHistory: buildStatusHistoryEntry({
              from: existing.status,
              to: 'rejected',
              actor: admin.email,
              at: now,
              note: cleanReason,
            }),
          },
        },
        { new: true },
      )
      .exec();

    if (!updated) {
      throw new ConflictException(
        'طلب الإيداع غير موجود أو تم البت فيه مسبقاً.',
      );
    }

    const customer = await this.customerModel
      .findById(updated.customerId)
      .exec();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'الإيداعات',
      action: 'رفض طلب إيداع',
      entityId: updated._id.toString(),
      summary: `رفض إيداع ${updated.amount} للعميل (${customer?.customerCode ?? updated.customerId.toString()}).`,
      result: 'success',
      ...meta,
    });

    return {
      deposit: customer ? this.formatDeposit(updated, customer) : updated,
    };
  }

  async listDeposits(customerId?: Types.ObjectId, search?: string) {
    const query = customerId ? { customerId } : {};
    const [deposits, customers] = await Promise.all([
      this.depositModel.find(query).sort({ createdAt: -1 }).exec(),
      this.customerModel.find().exec(),
    ]);
    const custMap = new Map<string, CustomerDocument>();
    for (const c of customers) custMap.set(c._id.toString(), c);

    const formatted = deposits.map((d) => {
      const c = custMap.get(d.customerId.toString());
      return c ? this.formatDeposit(d, c) : this.formatDeposit(d, null);
    });

    const trimmed = search?.trim();
    if (!trimmed) {
      return formatted;
    }

    const q = trimmed.toLowerCase();
    const qNumeric = q.replace(/^#/, '');
    return formatted.filter((d) => {
      if (
        d.depositNumber &&
        (d.depositNumber === qNumeric || d.depositNumber.startsWith(qNumeric))
      ) {
        return true;
      }
      return (
        d.id.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.customerCode.toLowerCase().includes(q) ||
        d.paymentMethod.toLowerCase().includes(q) ||
        d.transactionReference.toLowerCase().includes(q)
      );
    });
  }

  async getDepositById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    const deposit = await this.depositModel.findById(id).exec();
    if (!deposit) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    const customer = await this.customerModel
      .findById(deposit.customerId)
      .exec();
    return this.formatDeposit(deposit, customer);
  }

  async getDepositReceiptFilePath(depositId: string): Promise<string> {
    if (!Types.ObjectId.isValid(depositId)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    const deposit = await this.depositModel.findById(depositId).exec();
    if (!deposit || !deposit.receiptUrl) {
      throw new NotFoundException('صورة الإيصال غير موجودة.');
    }
    const resolved = resolvePrivateReceiptPath(deposit.receiptUrl);
    if (!resolved) {
      throw new NotFoundException('ملف الإيصال غير متوفر على الخادم.');
    }
    return resolved;
  }

  async recheckDepositOcr(depositId: string) {
    if (!Types.ObjectId.isValid(depositId)) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    const deposit = await this.depositModel.findById(depositId).exec();
    if (!deposit) {
      throw new NotFoundException('طلب الإيداع غير موجود.');
    }
    if (!deposit.receiptUrl) {
      throw new BadRequestException('لا يوجد إيصال مرفق لهذا الطلب.');
    }
    if (!this.depositOcrService) {
      throw new BadRequestException('خدمة فحص النصوص (OCR) غير متاحة.');
    }

    const ocrResult = await this.depositOcrService.analyzeReceiptUrl(
      deposit.receiptUrl,
    );

    const updated = await this.depositModel
      .findByIdAndUpdate(
        deposit._id,
        {
          $set: {
            ocrText: ocrResult.ocrText,
            ocrConfidence: ocrResult.ocrConfidence,
            ocrStatus: ocrResult.ocrStatus,
            receiptSha256: ocrResult.receiptSha256,
          },
        },
        { new: true },
      )
      .exec();

    const customer = await this.customerModel
      .findById(deposit.customerId)
      .exec();
    return this.formatDeposit(updated ?? deposit, customer);
  }

  async createOrder(
    input: {
      customerId: string;
      productId: string;
      productName: string;
      category?: string;
      packageName?: string;
      quantity?: number;
      originalPrice: number;
      discount?: number;
      finalPrice: number;
      paymentMethod?: string;
      fulfillmentMethod?: 'manual' | 'automatic';
      idempotencyKey?: string;
    },
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(input.customerId);
    if (customer.status === 'banned' || customer.status === 'suspended') {
      throw new BadRequestException('لا يمكن إنشاء طلب لعميل موقوف أو محظور.');
    }

    return this.runWithOptionalTransaction(async (session) => {
      const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

      if (input.finalPrice > 0) {
        await this.applyWalletMovement({
          customerId: customer._id,
          direction: 'debit',
          type: 'purchase',
          amount: input.finalPrice,
          description: `دفع طلب ${orderNumber} (${input.productName})`,
          performedBy: admin.email,
          referenceId: orderNumber,
          idempotencyKey: input.idempotencyKey || `order_${orderNumber}`,
          session,
        });
      }

      const [order] = await this.orderModel.create(
        [
          {
            orderNumber,
            customerId: customer._id,
            customerSnapshot: {
              customerCode: customer.customerCode,
              displayName: customer.displayName,
              email: customer.email,
              phone: customer.phone,
              tier: customer.tier,
            },
            productId: input.productId,
            productName: input.productName,
            category: input.category || 'عام',
            packageName: input.packageName || '',
            quantity: input.quantity ?? 1,
            originalPrice: input.originalPrice,
            discount: input.discount ?? 0,
            finalPrice: input.finalPrice,
            currency: customer.currency || 'EGP',
            paymentMethod: input.paymentMethod || 'محفظة ركن روقان',
            paymentStatus: 'paid',
            status: 'pending_review',
            fulfillmentMethod: input.fulfillmentMethod || 'manual',
          },
        ],
        session ? { session } : undefined,
      );

      await this.auditLogsService.record({
        actorId: admin.id,
        actorEmail: admin.email,
        module: 'الطلبات',
        action: 'إنشاء طلب لعميل',
        entityId: order._id.toString(),
        summary: `إنشاء طلب ${order.orderNumber} للعميل (${customer.customerCode}) بقيمة ${order.finalPrice}.`,
        result: 'success',
        ...meta,
      });

      return { order: this.formatOrder(order, customer) };
    });
  }

  async transitionOrder(
    orderIdOrNumber: string,
    status: CustomerOrderStatus,
    note: string | undefined,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const order = Types.ObjectId.isValid(orderIdOrNumber)
      ? await this.orderModel.findById(orderIdOrNumber).exec()
      : await this.orderModel
          .findOne({ orderNumber: orderIdOrNumber.trim() })
          .exec();

    if (!order) {
      throw new NotFoundException('الطلب غير موجود.');
    }

    const prevStatus = order.status;
    if (prevStatus !== status) {
      if (isFinalOrderStatus(prevStatus) || !canTransitionOrderStatus(prevStatus, status)) {
        throw new BadRequestException('لا يمكن نقل الطلب إلى هذه الحالة.');
      }
    }

    const result = await this.runWithOptionalTransaction(async (session) => {
      if (status === 'refunded' && prevStatus !== 'refunded' && order.finalPrice > 0) {
        await this.applyWalletMovement({
          customerId: order.customerId,
          direction: 'credit',
          type: 'refund',
          amount: order.finalPrice,
          description: `استرداد قيمة الطلب ${order.orderNumber}`,
          performedBy: admin.email,
          referenceId: order.orderNumber,
          idempotencyKey: `refund_${order._id.toString()}`,
          session,
        });
      }

      const updateOps: Record<string, unknown> = {
        $set: {
          status,
          ...(status === 'refunded' ? { paymentStatus: 'refunded' } : {}),
          ...(isFinalOrderStatus(status) ? { nextSyncAt: null, lockedUntil: null } : {}),
        },
      };
      if (note?.trim()) {
        updateOps.$push = { notes: `${admin.email}: ${note.trim()}` };
      }

      const updatedOrder = await this.orderModel
        .findOneAndUpdate(
          { _id: order._id, status: prevStatus },
          updateOps,
          { new: true, session: session ?? undefined },
        )
        .exec();

      if (!updatedOrder) {
        throw new ConflictException('تغيرت حالة الطلب بالفعل، يرجى التحديث.');
      }

      const customer = await this.customerModel
        .findById(updatedOrder.customerId)
        .session(session)
        .exec();

      await this.auditLogsService.record({
        actorId: admin.id,
        actorEmail: admin.email,
        module: 'الطلبات',
        action: 'تغيير حالة طلب',
        entityId: updatedOrder._id.toString(),
        summary: `تغيير حالة الطلب ${updatedOrder.orderNumber} من ${prevStatus} إلى ${status}.`,
        result: 'success',
        ...meta,
      });

      return { updatedOrder, customer };
    });

    if (prevStatus !== status) {
      this.eventEmitter?.emit('order.status.changed', {
        orderId: result.updatedOrder._id.toString(),
        orderNumber: result.updatedOrder.orderNumber,
        customerId: result.updatedOrder.customerId.toString(),
        previousStatus: prevStatus,
        newStatus: status,
        replayApi: result.updatedOrder.replayApi ?? null,
        source: 'manual',
      });
    }

    return { order: this.formatOrder(result.updatedOrder, result.customer) };
  }

  async listOrders(customerId?: Types.ObjectId) {
    const query = customerId ? { customerId } : {};
    const [orders, customers] = await Promise.all([
      this.orderModel.find(query).sort({ createdAt: -1 }).exec(),
      this.customerModel.find().exec(),
    ]);
    const custMap = new Map<string, CustomerDocument>();
    for (const c of customers) custMap.set(c._id.toString(), c);

    const formatted = orders.map((o) =>
      this.formatOrder(o, custMap.get(o.customerId.toString()) ?? null),
    );
    const counts: Record<CustomerOrderStatus, number> = {
      pending_review: 0,
      processing: 0,
      provider_unknown: 0,
      needs_admin_review: 0,
      completed: 0,
      rejected: 0,
      failed: 0,
      cancelled: 0,
      refunded: 0,
    };
    for (const o of orders) {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    }

    return { orders: formatted, counts };
  }

  async getOrderById(orderIdOrNumber: string) {
    const order = Types.ObjectId.isValid(orderIdOrNumber)
      ? await this.orderModel.findById(orderIdOrNumber).exec()
      : await this.orderModel
          .findOne({ orderNumber: orderIdOrNumber.trim() })
          .exec();

    if (!order) {
      throw new NotFoundException('الطلب غير موجود.');
    }
    const customer = await this.customerModel
      .findById(order.customerId)
      .exec();
    return this.formatOrder(order, customer);
  }

  async addOrderNote(
    orderIdOrNumber: string,
    note: string,
    admin: AuthenticatedAdminContext,
  ) {
    const order = Types.ObjectId.isValid(orderIdOrNumber)
      ? await this.orderModel.findById(orderIdOrNumber).exec()
      : await this.orderModel
          .findOne({ orderNumber: orderIdOrNumber.trim() })
          .exec();

    if (!order) {
      throw new NotFoundException('الطلب غير موجود.');
    }
    order.notes.push(`${admin.email}: ${note.trim()}`);
    await order.save();
    const customer = await this.customerModel
      .findById(order.customerId)
      .exec();
    return { order: this.formatOrder(order, customer) };
  }

  async getDashboardOverview() {
    const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const [
      wallets,
      orders,
      pendingDeposits,
      customers,
    ] = await Promise.all([
      this.walletModel.find().exec(),
      this.orderModel.find().sort({ createdAt: -1 }).limit(100).exec(),
      this.depositModel
        .find({ status: 'pending' })
        .sort({ createdAt: -1 })
        .limit(20)
        .exec(),
      this.customerModel.find().exec(),
    ]);

    const totalCustomers = customers.length;
    const newCustomersCount = customers.filter(
      (c) => c.createdAt.getTime() >= thirtyDaysAgoMs,
    ).length;

    const custMap = new Map<string, CustomerDocument>();
    for (const c of customers) custMap.set(c._id.toString(), c);

    const totalWalletsBalanceEgp = wallets.reduce((s, w) => s + w.balance, 0);
    const completedOrdersList = orders.filter((o) => o.status === 'completed');
    const inProgressOrders = orders.filter(
      (o) => o.status === 'pending_review' || o.status === 'processing',
    ).length;
    const failedOrders = orders.filter(
      (o) => o.status === 'failed' || o.status === 'rejected',
    ).length;
    const completedOrders = completedOrdersList.length;
    const ordersCompletionPct =
      orders.length > 0 ? Math.round((completedOrders / orders.length) * 100) : 0;
    const totalSalesEgp = completedOrdersList.reduce(
      (s, o) => s + o.finalPrice,
      0,
    );
    const avgOrderValueEgp =
      completedOrders > 0
        ? Math.round((totalSalesEgp / completedOrders) * 100) / 100
        : 0;
    const pendingDepositsValueEgp = pendingDeposits.reduce(
      (s, d) => s + d.amount,
      0,
    );

    const topCustomers = wallets
      .sort((a, b) => b.totalSpending - a.totalSpending)
      .slice(0, 5)
      .map((w) => {
        const c = custMap.get(w.customerId.toString());
        return {
          id: w.customerId.toString(),
          name: c?.displayName ?? 'عميل',
          customerCode: c?.customerCode ?? '',
          ordersCount: orders.filter(
            (o) => o.customerId.toString() === w.customerId.toString(),
          ).length,
          totalSpentEgp: w.totalSpending,
        };
      });

    return {
      kpis: {
        totalSalesEgp,
        salesDeltaPct: '0%',
        netProfitEgp: 0,
        profitDeltaPct: '0%',
        profitMarginPct: 0,
        ordersCount: orders.length,
        ordersCompletionPct,
        ordersDeltaText: 'بيانات حية من قاعدة البيانات',
        completedOrders,
        completedRatePct: `${ordersCompletionPct}%`,
        inProgressOrders,
        avgFulfillmentText: 'مزامنة مباشرة',
        failedOrders,
        failedDeltaText: '0%',
        pendingDepositsCount: pendingDeposits.length,
        pendingDepositsValueEgp,
        newCustomers: newCustomersCount,
        totalCustomersCount: totalCustomers,
        newCustomersCount,
        newCustomersDeltaPct: '0%',
        avgOrderValueEgp,
        avgOrderDeltaPct: '0%',
        totalWalletsBalanceEgp,
      },
      timeSeriesByGranularity: { daily: [], weekly: [], monthly: [] },
      ordersByStatus: [],
      salesBySection: [],
      depositsByMethod: [],
      attentionOrders: [],
      pendingDeposits: pendingDeposits.map((d) => {
        const c = custMap.get(d.customerId.toString());
        return {
          id: d._id.toString(),
          depositNumber: d.depositNumber ?? null,
          customerId: d.customerId.toString(),
          customerName: c?.displayName ?? 'عميل',
          amountEgp: d.amount,
          method: d.paymentMethod,
          createdAt: d.createdAt.toISOString(),
        };
      }),
      recentOrders: orders.slice(0, 10).map((o) =>
        this.formatOrder(o, custMap.get(o.customerId.toString()) ?? null),
      ),
      topProducts: [],
      topCustomers,
      customerLevels: [],
      providerStatuses: [],
      recentActivities: [],
      lastUpdatedAt: new Date().toISOString(),
    };
  }

  formatWallet(w: CustomerWalletDocument, c: CustomerDocument) {
    return {
      id: w._id.toString(),
      customerId: c._id.toString(),
      customerCode: c.customerCode,
      customerName: c.displayName,
      email: c.email,
      phone: c.phone,
      balance: w.balance,
      totalDeposits: w.totalDeposits,
      totalWithdrawals: w.totalWithdrawals,
      totalSpending: w.totalSpending,
      totalRefunds: 0,
      totalAdjustments: 0,
      status: w.status,
      lastTransactionAt: w.lastTransactionAt
        ? w.lastTransactionAt.toISOString()
        : w.updatedAt.toISOString(),
    };
  }

  formatTransaction(
    t: WalletTransactionDocument,
    c: CustomerDocument | null,
  ) {
    return {
      id: t._id.toString(),
      customerId: t.customerId.toString(),
      customerCode: c?.customerCode ?? '',
      customerName: c?.displayName ?? 'عميل',
      amount: t.amount,
      direction: t.direction,
      type: t.type === 'adjustment' && t.direction === 'credit'
        ? 'admin_credit'
        : t.type === 'withdrawal'
          ? 'admin_debit'
          : t.type === 'purchase'
            ? 'order_payment'
            : t.type,
      balanceBefore: t.balanceBefore,
      balanceAfter: t.balanceAfter,
      referenceId: t.referenceId,
      description: t.description,
      performedBy: t.performedBy,
      createdAt: t.createdAt.toISOString(),
    };
  }

  formatDeposit(d: CustomerDepositDocument, c: CustomerDocument | null) {
    const normalizedStatus =
      d.status === 'approved' ? 'confirmed' : d.status;
    return {
      id: d._id.toString(),
      depositNumber: d.depositNumber ?? null,
      requestNumber: d.depositNumber ?? null,
      customerId: d.customerId.toString(),
      customerCode: c?.customerCode ?? '',
      customerName: c?.displayName ?? 'عميل',
      customerEmail: c?.email ?? '',
      customerPhone: c?.phone ?? '',
      amount: d.amount,
      paymentMethod: d.paymentMethod,
      senderNumber: d.senderNumber || '',
      status: normalizedStatus,
      expiresAt: d.expiresAt ? d.expiresAt.toISOString() : null,
      confirmedAt: d.confirmedAt ? d.confirmedAt.toISOString() : null,
      transactionReference: d.transactionReference,
      receiptUrl: d.receiptUrl
        ? `/api/v1/admin/deposits/${d._id.toString()}/receipt`
        : null,
      receiptUploadedAt: d.receiptUploadedAt
        ? d.receiptUploadedAt.toISOString()
        : null,
      receiptHash: d.receiptSha256 ?? undefined,
      ocrText: d.ocrText ?? null,
      ocrConfidence: d.ocrConfidence ?? null,
      ocrStatus: d.ocrStatus ?? null,
      reviewedBy: d.reviewedBy,
      reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
      reviewNote: d.reviewNote ?? null,
      rejectionReason: d.rejectionReason,
      internalNotes: d.internalNotes,
      walletTransactionId: d.walletTransactionId
        ? d.walletTransactionId.toString()
        : null,
      lateMatch: Boolean(d.lateMatch),
      statusHistory: d.statusHistory ?? [],
      createdAt: d.createdAt.toISOString(),
    };
  }

  formatOrder(o: CustomerOrderDocument, c: CustomerDocument | null) {
    return {
      id: o._id.toString(),
      orderNumber: o.orderNumber,
      customerId: o.customerId.toString(),
      customerCode: c?.customerCode ?? o.customerSnapshot.customerCode,
      customerName: c?.displayName ?? o.customerSnapshot.displayName,
      customerEmail: c?.email ?? o.customerSnapshot.email,
      customerPhone: c?.phone ?? o.customerSnapshot.phone,
      customerTier: c?.tier ?? o.customerSnapshot.tier,
      productId: o.productId,
      productName: o.productName,
      productType: o.category,
      category: o.category,
      packageId: '',
      packageName: o.packageName,
      quantity: o.quantity,
      originalPrice: o.originalPrice,
      discount: o.discount,
      finalPrice: o.finalPrice,
      currency: o.currency,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      status: o.status,
      fulfillmentMethod: o.fulfillmentMethod,
      providerId: o.providerId ? o.providerId.toString() : null,
      providerSlug: o.providerSlug ?? null,
      providerOrderId: o.providerOrderId ?? null,
      providerOrderUuid: o.providerOrderUuid ?? null,
      providerStatus: o.providerStatus ?? null,
      lastSyncAt: o.lastSyncAt ? o.lastSyncAt.toISOString() : null,
      syncAttempts: o.syncAttempts ?? 0,
      lastProviderResponse: o.lastProviderResponse ?? null,
      lastProviderError: o.lastProviderError ?? null,
      replayApi: o.replayApi ?? null,
      notes: o.notes,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    };
  }
}
