import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'crypto';
import { Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import { encryptApiToken } from '../../common/utils/token-crypto.util';
import type { AuthenticatedAdminContext } from '../../common/decorators/current-admin.decorator';
import type { RequestMeta } from '../../common/utils/request-meta.util';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CustomersFinanceService } from './customers-finance.service';
import type {
  CreateCustomerDto,
  ReviewKycDto,
  SaveSegmentDto,
  UpdateCustomerApiSettingsDto,
  UpdateCustomerDto,
  UpdateCustomerRoleTierDto,
  UpdateCustomerStatusDto,
  UpdateCustomerWholesaleDto,
} from './dto/customers.dto';
import {
  Customer,
  type CustomerDocument,
  type CustomerStatus,
} from './schemas/customer.schema';
import {
  CustomerDeposit,
  type CustomerDepositDocument,
} from './schemas/customer-deposit.schema';
import {
  CustomerKyc,
  type CustomerKycDocument,
} from './schemas/customer-kyc.schema';
import {
  CustomerOrder,
  type CustomerOrderDocument,
} from './schemas/customer-order.schema';
import {
  CustomerSegment,
  type CustomerSegmentDocument,
} from './schemas/customer-segment.schema';
import {
  CustomerWallet,
  type CustomerWalletDocument,
} from './schemas/customer-wallet.schema';
import {
  WalletTransaction,
  type WalletTransactionDocument,
} from './schemas/wallet-transaction.schema';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class CustomersService {
  constructor(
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
    @InjectModel(CustomerKyc.name)
    private readonly kycModel: Model<CustomerKycDocument>,
    @InjectModel(CustomerSegment.name)
    private readonly segmentModel: Model<CustomerSegmentDocument>,
    private readonly financeService: CustomersFinanceService,
    private readonly auditLogsService: AuditLogsService,
    private readonly configService: ConfigService,
  ) {}

  async resolveCustomer(idOrCode: string): Promise<CustomerDocument> {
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

  private async generateUniqueCustomerCode(): Promise<string> {
    const count = await this.customerModel.countDocuments().exec();
    let seq = 1001 + count;
    for (let i = 0; i < 20; i += 1) {
      const candidate = `CUS-${seq + i}`;
      const exists = await this.customerModel
        .exists({ customerCode: candidate })
        .exec();
      if (!exists) return candidate;
    }
    return `CUS-${Date.now().toString().slice(-6)}`;
  }

  private formatCustomer(
    c: CustomerDocument,
    wallet?: CustomerWalletDocument | null,
    orderStats?: { total: number; completed: number; pending: number; rejected: number },
  ) {
    return {
      id: c._id.toString(),
      customerCode: c.customerCode,
      displayName: c.displayName,
      email: c.email,
      phone: c.phone,
      status: c.status,
      role: c.role,
      tier: c.tier,
      currency: c.currency,
      kycVerified: c.kycVerified,
      wholesaleDiscountPercent: c.wholesaleDiscountPercent ?? 0,
      tags: c.tags ?? [],
      segmentIds: c.segmentIds ?? [],
      customProductDiscounts: c.customProductDiscounts ?? [],
      notes: c.notes ?? [],
      restrictions: c.restrictions ?? [],
      apiSettings: {
        apiEnabled: Boolean(c.apiSettings?.apiEnabled),
        maskedApiToken: c.apiSettings?.maskedApiToken ?? null,
        allowedIps: c.apiSettings?.allowedIps ?? '',
        webhookUrl: c.apiSettings?.webhookUrl ?? '',
        allowAllIps: Boolean(c.apiSettings?.allowAllIps),
        lastUpdatedAt: c.apiSettings?.lastUpdatedAt ?? null,
      },
      walletBalance: wallet?.balance ?? 0,
      walletStatus: wallet?.status ?? 'active',
      totalDeposits: wallet?.totalDeposits ?? 0,
      totalWithdrawals: wallet?.totalWithdrawals ?? 0,
      totalSpending: wallet?.totalSpending ?? 0,
      totalOrders: orderStats?.total ?? 0,
      completedOrders: orderStats?.completed ?? 0,
      pendingOrders: orderStats?.pending ?? 0,
      rejectedOrders: orderStats?.rejected ?? 0,
      registeredAt: c.createdAt.toISOString(),
      lastLoginAt: c.lastLoginAt ? c.lastLoginAt.toISOString() : null,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }

  async listCustomers(query: {
    search?: string;
    status?: string;
    role?: string;
    tier?: string;
    sortBy?: string;
    sortDir?: string;
    page?: number;
    limit?: number;
  }) {
    const filter: Record<string, unknown> = {};
    if (query.status && query.status !== 'all') {
      filter.status = query.status;
    }
    if (query.role && query.role !== 'all') {
      filter.role = query.role;
    }
    if (query.tier && query.tier !== 'all') {
      filter.tier = query.tier;
    }

    if (query.search?.trim()) {
      const rx = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [
        { displayName: rx },
        { email: rx },
        { phone: rx },
        { customerCode: rx },
      ];
    }

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const dir = query.sortDir === 'asc' ? 1 : -1;
    const sortMap: Record<string, Record<string, 1 | -1>> = {
      createdAt: { createdAt: dir },
      displayName: { displayName: dir },
      status: { status: dir },
      tier: { tier: dir },
    };
    const sort = sortMap[query.sortBy || 'createdAt'] ?? { createdAt: -1 };

    const [
      customers,
      totalMatched,
      allCustomers,
      allWallets,
      allOrders,
    ] = await Promise.all([
      this.customerModel
        .find(trustFilter(filter))
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec(),
      this.customerModel.countDocuments(trustFilter(filter)).exec(),
      this.customerModel.find().exec(),
      this.walletModel.find().exec(),
      this.orderModel.find().exec(),
    ]);

    const walletMap = new Map<string, CustomerWalletDocument>();
    for (const w of allWallets) walletMap.set(w.customerId.toString(), w);

    const orderStatsMap = new Map<
      string,
      { total: number; completed: number; pending: number; rejected: number }
    >();
    for (const o of allOrders) {
      const key = o.customerId.toString();
      const s = orderStatsMap.get(key) ?? {
        total: 0,
        completed: 0,
        pending: 0,
        rejected: 0,
      };
      s.total += 1;
      if (o.status === 'completed') s.completed += 1;
      else if (o.status === 'pending_review' || o.status === 'processing')
        s.pending += 1;
      else if (o.status === 'rejected' || o.status === 'failed')
        s.rejected += 1;
      orderStatsMap.set(key, s);
    }

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const stats = {
      total: allCustomers.length,
      active: allCustomers.filter((c) => c.status === 'active').length,
      restricted: allCustomers.filter((c) => c.status !== 'active').length,
      vipCount: allCustomers.filter(
        (c) => c.role === 'VIP' || c.role === 'WHOLESALE',
      ).length,
      newCustomersCount: allCustomers.filter(
        (c) => c.createdAt.getTime() >= thirtyDaysAgo,
      ).length,
      spending: allWallets.reduce((s, w) => s + w.totalSpending, 0),
      totalBalances: allWallets.reduce((s, w) => s + w.balance, 0),
    };

    return {
      customers: customers.map((c) =>
        this.formatCustomer(
          c,
          walletMap.get(c._id.toString()) ?? null,
          orderStatsMap.get(c._id.toString()),
        ),
      ),
      pagination: {
        page,
        limit,
        total: totalMatched,
        totalPages: Math.max(1, Math.ceil(totalMatched / limit)),
      },
      stats,
    };
  }

  async getCustomerDetail(idOrCode: string) {
    const customer = await this.resolveCustomer(idOrCode);
    const wallet = await this.financeService.ensureWalletForCustomer(
      customer._id,
    );
    const [orders, deposits, transactions] = await Promise.all([
      this.orderModel
        .find({ customerId: customer._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .exec(),
      this.depositModel
        .find({ customerId: customer._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .exec(),
      this.txModel
        .find({ customerId: customer._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .exec(),
    ]);

    const orderStats = {
      total: orders.length,
      completed: orders.filter((o) => o.status === 'completed').length,
      pending: orders.filter(
        (o) => o.status === 'pending_review' || o.status === 'processing',
      ).length,
      rejected: orders.filter(
        (o) => o.status === 'rejected' || o.status === 'failed',
      ).length,
    };

    return {
      customer: this.formatCustomer(customer, wallet, orderStats),
      wallet: this.financeService.formatWallet(wallet, customer),
      orders: orders.map((o) => this.financeService.formatOrder(o, customer)),
      deposits: deposits.map((d) =>
        this.financeService.formatDeposit(d, customer),
      ),
      transactions: transactions.map((t) =>
        this.financeService.formatTransaction(t, customer),
      ),
    };
  }

  async createCustomer(
    dto: CreateCustomerDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existingEmail = await this.customerModel
      .exists({ email: normalizedEmail })
      .exec();
    if (existingEmail) {
      throw new ConflictException('البريد الإلكتروني مسجل لعميل آخر بالفعل.');
    }

    const customerCode = dto.customerCode?.trim()
      ? dto.customerCode.trim().toUpperCase()
      : await this.generateUniqueCustomerCode();

    const existingCode = await this.customerModel
      .exists({ customerCode })
      .exec();
    if (existingCode) {
      throw new ConflictException('كود العميل مستخدم بالفعل.');
    }

    const created = await this.customerModel.create({
      customerCode,
      displayName: dto.displayName.trim(),
      email: normalizedEmail,
      phone: dto.phone?.trim() || '',
      status: dto.status ?? 'active',
      role: dto.role ?? 'CUSTOMER',
      tier: dto.tier ?? 'BRONZE',
      currency: dto.currency?.trim() || 'EGP',
      kycVerified: dto.kycVerified ?? false,
      wholesaleDiscountPercent: dto.wholesaleDiscountPercent ?? 0,
    });

    let wallet = await this.financeService.ensureWalletForCustomer(created._id);
    if (dto.initialBalance && dto.initialBalance > 0) {
      const res = await this.financeService.applyWalletMovement({
        customerId: created._id,
        direction: 'credit',
        type: 'adjustment',
        amount: dto.initialBalance,
        description: 'رصيد افتتاحي عند إنشاء حساب العميل',
        performedBy: admin.email,
        referenceId: created._id.toString(),
        idempotencyKey: `init_wallet_${created._id.toString()}`,
      });
      wallet = res.wallet;
    }

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'إنشاء حساب عميل',
      entityId: created._id.toString(),
      summary: `تم إنشاء العميل (${created.displayName} - ${created.customerCode}) وإنشاء محفظته.`,
      result: 'success',
      ...meta,
    });

    return { customer: this.formatCustomer(created, wallet) };
  }

  async updateCustomer(
    idOrCode: string,
    dto: UpdateCustomerDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(idOrCode);

    if (dto.email) {
      const normalized = dto.email.trim().toLowerCase();
      const conflict = await this.customerModel
        .exists(trustFilter({ email: normalized, _id: { $ne: customer._id } }))
        .exec();
      if (conflict) {
        throw new ConflictException('البريد الإلكتروني مستخدم لعميل آخر.');
      }
      customer.email = normalized;
    }

    if (dto.displayName !== undefined)
      customer.displayName = dto.displayName.trim();
    if (dto.phone !== undefined) customer.phone = dto.phone.trim();
    if (dto.currency !== undefined) customer.currency = dto.currency.trim();
    if (dto.kycVerified !== undefined) customer.kycVerified = dto.kycVerified;
    if (dto.tags !== undefined) customer.tags = dto.tags;

    await customer.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'تحديث بيانات عميل',
      entityId: customer._id.toString(),
      summary: `تم تحديث بيانات العميل (${customer.displayName} - ${customer.customerCode}).`,
      result: 'success',
      ...meta,
    });

    const wallet = await this.financeService.ensureWalletForCustomer(
      customer._id,
    );
    return { customer: this.formatCustomer(customer, wallet) };
  }

  async updateCustomerStatus(
    idOrCode: string,
    dto: UpdateCustomerStatusDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(idOrCode);
    const prev = customer.status;
    customer.status = dto.status as CustomerStatus;
    if (dto.reason?.trim()) {
      customer.notes.unshift({
        id: `note-${Date.now()}`,
        content: `تغيير الحالة (${prev} -> ${dto.status}): ${dto.reason.trim()}`,
        author: admin.email,
        createdAt: new Date().toISOString(),
      });
    }
    await customer.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'تغيير حالة عميل',
      entityId: customer._id.toString(),
      summary: `تغيير حالة (${customer.customerCode}) من ${prev} إلى ${dto.status}.`,
      result: 'success',
      ...meta,
    });

    const wallet = await this.financeService.ensureWalletForCustomer(
      customer._id,
    );
    return { customer: this.formatCustomer(customer, wallet) };
  }

  async updateRoleAndTier(
    idOrCode: string,
    dto: UpdateCustomerRoleTierDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(idOrCode);
    customer.role = dto.role;
    customer.tier = dto.tier ?? '';
    await customer.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'تغيير نوع ومستوى عميل',
      entityId: customer._id.toString(),
      summary: `تحديث (${customer.customerCode}) إلى نوع ${dto.role} ومستوى ${dto.tier}.`,
      result: 'success',
      ...meta,
    });

    const wallet = await this.financeService.ensureWalletForCustomer(
      customer._id,
    );
    return { customer: this.formatCustomer(customer, wallet) };
  }

  async updateWholesaleAndSegments(
    idOrCode: string,
    dto: UpdateCustomerWholesaleDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(idOrCode);
    if (dto.wholesaleDiscountPercent !== undefined) {
      customer.wholesaleDiscountPercent = dto.wholesaleDiscountPercent;
    }
    if (dto.segmentIds !== undefined) {
      customer.segmentIds = dto.segmentIds;
    }
    if (dto.customProductDiscounts !== undefined) {
      customer.customProductDiscounts = dto.customProductDiscounts;
    }
    await customer.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'تحديث خصومات وشرائح عميل',
      entityId: customer._id.toString(),
      summary: `تحديث خصومات الجملة والشرائح للعميل (${customer.customerCode}).`,
      result: 'success',
      ...meta,
    });

    const wallet = await this.financeService.ensureWalletForCustomer(
      customer._id,
    );
    return { customer: this.formatCustomer(customer, wallet) };
  }

  async addNote(
    idOrCode: string,
    content: string,
    admin: AuthenticatedAdminContext,
  ) {
    const customer = await this.resolveCustomer(idOrCode);
    customer.notes.unshift({
      id: `note-${Date.now()}`,
      content: content.trim(),
      author: admin.email,
      createdAt: new Date().toISOString(),
    });
    await customer.save();
    return { notes: customer.notes };
  }

  async deleteNote(idOrCode: string, noteId: string) {
    const customer = await this.resolveCustomer(idOrCode);
    customer.notes = customer.notes.filter((n) => n.id !== noteId);
    await customer.save();
    return { notes: customer.notes };
  }

  async addRestriction(
    idOrCode: string,
    type: 'orders' | 'wallet' | 'deposits' | 'promotions' | 'login',
    reason: string,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(idOrCode);
    customer.restrictions.unshift({
      id: `rst-${Date.now()}`,
      type,
      reason: reason.trim(),
      active: true,
      createdAt: new Date().toISOString(),
      createdBy: admin.email,
    });
    if (customer.status === 'active') {
      customer.status = 'restricted';
    }
    await customer.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'فرض قيد على عميل',
      entityId: customer._id.toString(),
      summary: `فرض قيد (${type}) على (${customer.customerCode}): ${reason.trim()}`,
      result: 'success',
      ...meta,
    });

    return { restrictions: customer.restrictions, status: customer.status };
  }

  async toggleRestriction(
    idOrCode: string,
    restrictionId: string,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(idOrCode);
    customer.restrictions = customer.restrictions.map((r) =>
      r.id === restrictionId ? { ...r, active: !r.active } : r,
    );
    await customer.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'تبديل حالة قيد عميل',
      entityId: customer._id.toString(),
      summary: `تعديل قيد (${restrictionId}) للعميل (${customer.customerCode}).`,
      result: 'success',
      ...meta,
    });

    return { restrictions: customer.restrictions };
  }

  async updateApiSettings(
    idOrCode: string,
    dto: UpdateCustomerApiSettingsDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(idOrCode);
    customer.apiSettings = {
      ...customer.apiSettings,
      apiEnabled: dto.apiEnabled,
      allowedIps: dto.allowedIps ?? customer.apiSettings?.allowedIps ?? '',
      webhookUrl: dto.webhookUrl ?? customer.apiSettings?.webhookUrl ?? '',
      allowAllIps:
        dto.allowAllIps ?? customer.apiSettings?.allowAllIps ?? false,
      lastUpdatedAt: new Date().toISOString(),
    };
    await customer.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'تحديث إعدادات API للعميل',
      entityId: customer._id.toString(),
      summary: `تحديث إعدادات API للعميل (${customer.customerCode}).`,
      result: 'success',
      ...meta,
    });

    const wallet = await this.financeService.ensureWalletForCustomer(
      customer._id,
    );
    return { customer: this.formatCustomer(customer, wallet) };
  }

  async regenerateApiToken(
    idOrCode: string,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    const customer = await this.resolveCustomer(idOrCode);
    const rawToken = randomBytes(20).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const maskedApiToken = `••••${rawToken.slice(-4)}`;
    const encKey =
      this.configService.get<string>('security.providerEncryptionKey') || '';
    const apiTokenEncrypted = encryptApiToken(rawToken, encKey);

    customer.apiSettings = {
      ...customer.apiSettings,
      apiEnabled: true,
      maskedApiToken,
      apiTokenHash: tokenHash,
      apiTokenEncrypted,
      lastUpdatedAt: new Date().toISOString(),
    };
    customer.markModified('apiSettings');
    await customer.save();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'العملاء',
      action: 'إعادة توليد API Token لعميل',
      entityId: customer._id.toString(),
      summary: `تمت إعادة توليد API Token للعميل (${customer.customerCode}).`,
      result: 'success',
      ...meta,
    });

    // Raw token returned once upon explicit regeneration
    return { token: rawToken, maskedApiToken };
  }

  async listSegments() {
    const [segments, customers] = await Promise.all([
      this.segmentModel.find().sort({ createdAt: -1 }).exec(),
      this.customerModel.find().exec(),
    ]);

    return segments.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      description: s.description,
      status: s.status,
      segmentType: s.segmentType,
      enableApiAccess: s.enableApiAccess,
      defaultDiscountPercent: s.defaultDiscountPercent,
      productDiscounts: s.productDiscounts,
      minSpending: s.minSpending,
      statusFilter: s.statusFilter,
      roleFilter: s.roleFilter,
      criteria: s.criteria,
      count: customers.filter((c) => c.segmentIds.includes(s._id.toString()))
        .length,
      createdAt: s.createdAt.toISOString(),
    }));
  }

  async saveSegment(dto: SaveSegmentDto) {
    if (dto.id && Types.ObjectId.isValid(dto.id)) {
      const updated = await this.segmentModel
        .findByIdAndUpdate(
          dto.id,
          {
            $set: {
              name: dto.name,
              description: dto.description ?? '',
              status: dto.status ?? 'active',
              segmentType: dto.segmentType ?? 'standard',
              enableApiAccess: dto.enableApiAccess ?? false,
              defaultDiscountPercent: dto.defaultDiscountPercent ?? 0,
              productDiscounts: dto.productDiscounts ?? [],
              minSpending: dto.minSpending ?? 0,
              statusFilter: dto.statusFilter ?? 'all',
              roleFilter: dto.roleFilter ?? 'all',
              criteria: dto.criteria ?? '',
            },
          },
          { new: true },
        )
        .exec();
      if (!updated) throw new NotFoundException('الشريحة غير موجودة.');
      return { segment: { id: updated._id.toString(), name: updated.name } };
    }

    const created = await this.segmentModel.create({
      name: dto.name,
      description: dto.description ?? '',
      status: dto.status ?? 'active',
      segmentType: dto.segmentType ?? 'standard',
      enableApiAccess: dto.enableApiAccess ?? false,
      defaultDiscountPercent: dto.defaultDiscountPercent ?? 0,
      productDiscounts: dto.productDiscounts ?? [],
      minSpending: dto.minSpending ?? 0,
      statusFilter: dto.statusFilter ?? 'all',
      roleFilter: dto.roleFilter ?? 'all',
      criteria: dto.criteria ?? '',
    });
    return { segment: { id: created._id.toString(), name: created.name } };
  }

  async deleteSegment(segmentId: string) {
    if (!Types.ObjectId.isValid(segmentId)) {
      throw new NotFoundException('الشريحة غير موجودة.');
    }
    await this.segmentModel.deleteOne({ _id: new Types.ObjectId(segmentId) }).exec();
    return { deleted: true };
  }

  async listKycRequests() {
    const [requests, customers] = await Promise.all([
      this.kycModel.find().sort({ createdAt: -1 }).exec(),
      this.customerModel.find().exec(),
    ]);
    const custMap = new Map<string, CustomerDocument>();
    for (const c of customers) custMap.set(c._id.toString(), c);

    return requests.map((r) => {
      const c = custMap.get(r.customerId.toString());
      return {
        id: r._id.toString(),
        customerId: r.customerId.toString(),
        customerCode: c?.customerCode ?? '',
        customerName: c?.displayName ?? 'عميل',
        email: c?.email ?? '',
        phone: c?.phone ?? '',
        docType: r.docType,
        idNumber: r.idNumber,
        country: r.country,
        status: r.status,
        reviewedBy: r.reviewedBy,
        reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        rejectionReason: r.rejectionReason,
        frontImageUrl: r.frontImageUrl,
        selfieImageUrl: r.selfieImageUrl,
        submittedAt: r.createdAt.toISOString(),
      };
    });
  }

  async reviewKycRequest(
    kycId: string,
    dto: ReviewKycDto,
    admin: AuthenticatedAdminContext,
    meta: RequestMeta,
  ) {
    if (!Types.ObjectId.isValid(kycId)) {
      throw new NotFoundException('طلب التوثيق غير موجود.');
    }
    const reqDoc = await this.kycModel.findById(kycId).exec();
    if (!reqDoc) {
      throw new NotFoundException('طلب التوثيق غير موجود.');
    }

    reqDoc.status = dto.status;
    reqDoc.reviewedBy = admin.email;
    reqDoc.reviewedAt = new Date();
    reqDoc.rejectionReason = dto.rejectionReason?.trim() || null;
    await reqDoc.save();

    await this.customerModel
      .updateOne(
        { _id: reqDoc.customerId },
        { $set: { kycVerified: dto.status === 'approved' } },
      )
      .exec();

    await this.auditLogsService.record({
      actorId: admin.id,
      actorEmail: admin.email,
      module: 'توثيق الهوية',
      action: `مراجعة طلب KYC (${dto.status})`,
      entityId: reqDoc._id.toString(),
      summary: `تحديث طلب التوثيق للعميل إلى ${dto.status}.`,
      result: 'success',
      ...meta,
    });

    return { kycRequest: { id: reqDoc._id.toString(), status: reqDoc.status } };
  }
}
