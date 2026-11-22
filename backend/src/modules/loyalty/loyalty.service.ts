import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  CustomerOrder,
  type CustomerOrderDocument,
} from '../customers/schemas/customer-order.schema';
import {
  CustomerWallet,
  type CustomerWalletDocument,
} from '../customers/schemas/customer-wallet.schema';
import {
  Customer,
  type CustomerDocument,
} from '../customers/schemas/customer.schema';
import {
  CreateLoyaltyTierDto,
  CreateRewardCampaignDto,
  UpdateLoyaltyTierDto,
  UpdateRewardCampaignDto,
} from './dto/loyalty.dto';
import {
  LoyaltyTier,
  type LoyaltyTierDocument,
} from './schemas/loyalty-tier.schema';
import {
  RewardCampaign,
  type RewardCampaignDocument,
  type RewardType,
} from './schemas/reward-campaign.schema';

export interface SerializedLoyaltyTier {
  id: string;
  nameAr: string;
  nameEn: string;
  minSpendingUsd: number;
  extraDiscountPct: number;
  walletCashbackPct: number;
  executionSpeed: string;
  supportTier: string;
  icon: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedRewardCampaign {
  id: string;
  title: string;
  description: string;
  targetTier: string | null;
  rewardType: RewardType;
  rewardValue: number;
  isActive: boolean;
  claimsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class LoyaltyService {
  constructor(
    @InjectModel(LoyaltyTier.name)
    private readonly tierModel: Model<LoyaltyTierDocument>,
    @InjectModel(RewardCampaign.name)
    private readonly campaignModel: Model<RewardCampaignDocument>,
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    @InjectModel(CustomerWallet.name)
    private readonly walletModel: Model<CustomerWalletDocument>,
    @InjectModel(CustomerOrder.name)
    private readonly orderModel: Model<CustomerOrderDocument>,
  ) {}

  private serializeTier(doc: LoyaltyTierDocument): SerializedLoyaltyTier {
    return {
      id: doc._id.toString(),
      nameAr: doc.nameAr,
      nameEn: doc.nameEn ?? '',
      minSpendingUsd: doc.minSpendingUsd,
      extraDiscountPct: doc.extraDiscountPct ?? 0,
      walletCashbackPct: doc.walletCashbackPct ?? 0,
      executionSpeed: doc.executionSpeed ?? '',
      supportTier: doc.supportTier ?? '',
      icon: doc.icon || 'verified',
      isActive: Boolean(doc.isActive),
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  private serializeCampaign(
    doc: RewardCampaignDocument,
  ): SerializedRewardCampaign {
    return {
      id: doc._id.toString(),
      title: doc.title,
      description: doc.description ?? '',
      targetTier: doc.targetTier ? doc.targetTier.toString() : null,
      rewardType: doc.rewardType,
      rewardValue: doc.rewardValue,
      isActive: Boolean(doc.isActive),
      claimsCount: doc.claimsCount ?? 0,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  private assertValidObjectId(id: string, notFoundMessage: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException(notFoundMessage);
    }
    return new Types.ObjectId(id);
  }

  private async resolveTargetTierId(
    targetTier: string | null | undefined,
  ): Promise<Types.ObjectId | null> {
    if (targetTier === null || targetTier === undefined || targetTier === '') {
      return null;
    }
    const tierObjectId = this.assertValidObjectId(
      targetTier,
      'المستوى المستهدف غير موجود.',
    );
    const exists = await this.tierModel.exists({ _id: tierObjectId });
    if (!exists) {
      throw new NotFoundException('المستوى المستهدف غير موجود.');
    }
    return tierObjectId;
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: number }).code === 11000
    );
  }

  /* ───────────────────────── Tiers ───────────────────────── */

  async listTiers(): Promise<SerializedLoyaltyTier[]> {
    const docs = await this.tierModel
      .find()
      .sort({ minSpendingUsd: 1, createdAt: 1 })
      .exec();
    return docs.map((doc) => this.serializeTier(doc));
  }

  async createTier(dto: CreateLoyaltyTierDto): Promise<SerializedLoyaltyTier> {
    const existing = await this.tierModel.exists({
      minSpendingUsd: dto.minSpendingUsd,
    });
    if (existing) {
      throw new ConflictException(
        'يوجد مستوى آخر بنفس حد الترقية، اختر رقماً مختلفاً.',
      );
    }

    try {
      const created = await this.tierModel.create({
        nameAr: dto.nameAr.trim(),
        nameEn: dto.nameEn?.trim() ?? '',
        minSpendingUsd: dto.minSpendingUsd,
        extraDiscountPct: dto.extraDiscountPct ?? 0,
        walletCashbackPct: dto.walletCashbackPct ?? 0,
        executionSpeed: dto.executionSpeed?.trim() ?? '',
        supportTier: dto.supportTier?.trim() ?? '',
        icon: dto.icon?.trim() || 'verified',
        isActive: dto.isActive ?? true,
      });
      return this.serializeTier(created);
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'يوجد مستوى آخر بنفس حد الترقية، اختر رقماً مختلفاً.',
        );
      }
      throw error;
    }
  }

  async updateTier(
    id: string,
    dto: UpdateLoyaltyTierDto,
  ): Promise<SerializedLoyaltyTier> {
    const tierObjectId = this.assertValidObjectId(
      id,
      'المستوى المطلوب غير موجود.',
    );

    const tier = await this.tierModel.findById(tierObjectId).exec();
    if (!tier) {
      throw new NotFoundException('المستوى المطلوب غير موجود.');
    }

    if (
      dto.minSpendingUsd !== undefined &&
      dto.minSpendingUsd !== tier.minSpendingUsd
    ) {
      const conflict = await this.tierModel
        .findOne({ minSpendingUsd: dto.minSpendingUsd })
        .select('_id')
        .lean()
        .exec();
      if (conflict && conflict._id.toString() !== tierObjectId.toString()) {
        throw new ConflictException(
          'يوجد مستوى آخر بنفس حد الترقية، اختر رقماً مختلفاً.',
        );
      }
      tier.minSpendingUsd = dto.minSpendingUsd;
    }

    if (dto.nameAr !== undefined) tier.nameAr = dto.nameAr.trim();
    if (dto.nameEn !== undefined) tier.nameEn = dto.nameEn.trim();
    if (dto.extraDiscountPct !== undefined)
      tier.extraDiscountPct = dto.extraDiscountPct;
    if (dto.walletCashbackPct !== undefined)
      tier.walletCashbackPct = dto.walletCashbackPct;
    if (dto.executionSpeed !== undefined)
      tier.executionSpeed = dto.executionSpeed.trim();
    if (dto.supportTier !== undefined)
      tier.supportTier = dto.supportTier.trim();
    if (dto.icon !== undefined) tier.icon = dto.icon.trim() || 'verified';
    if (dto.isActive !== undefined) tier.isActive = dto.isActive;

    try {
      const saved = await tier.save();
      return this.serializeTier(saved);
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'يوجد مستوى آخر بنفس حد الترقية، اختر رقماً مختلفاً.',
        );
      }
      throw error;
    }
  }

  async deleteTier(id: string): Promise<{ deleted: true; id: string }> {
    const tierObjectId = this.assertValidObjectId(
      id,
      'المستوى المطلوب غير موجود.',
    );

    const tier = await this.tierModel.findById(tierObjectId).exec();
    if (!tier) {
      throw new NotFoundException('المستوى المطلوب غير موجود.');
    }

    const linkedCampaign = await this.campaignModel.exists({
      targetTier: tierObjectId,
    });
    if (linkedCampaign) {
      throw new ConflictException(
        'لا يمكن حذف مستوى مرتبط بحملة مكافآت، عدّل الحملة أو احذفها أولاً.',
      );
    }

    await this.tierModel.deleteOne({ _id: tierObjectId }).exec();
    return { deleted: true, id: tier._id.toString() };
  }

  /**
   * Resolves the highest active loyalty tier whose `minSpendingUsd <= totalSpentUsd`.
   */
  async getTierForSpending(
    totalSpentUsd: number,
  ): Promise<SerializedLoyaltyTier | null> {
    if (!Number.isFinite(totalSpentUsd) || totalSpentUsd < 0) {
      return null;
    }

    const activeTiers = await this.tierModel
      .find({ isActive: true })
      .sort({ minSpendingUsd: -1 })
      .exec();

    const tier =
      activeTiers.find((t) => t.minSpendingUsd <= totalSpentUsd) ?? null;

    return tier ? this.serializeTier(tier) : null;
  }

  /* ───────────────────────── Campaigns ───────────────────────── */

  async listCampaigns(): Promise<SerializedRewardCampaign[]> {
    const docs = await this.campaignModel
      .find()
      .sort({ createdAt: -1 })
      .exec();
    return docs.map((doc) => this.serializeCampaign(doc));
  }

  async createCampaign(
    dto: CreateRewardCampaignDto,
  ): Promise<SerializedRewardCampaign> {
    const targetTierId = await this.resolveTargetTierId(dto.targetTier);

    const created = await this.campaignModel.create({
      title: dto.title.trim(),
      description: dto.description?.trim() ?? '',
      targetTier: targetTierId,
      rewardType: dto.rewardType,
      rewardValue: dto.rewardValue,
      isActive: dto.isActive ?? true,
    });

    return this.serializeCampaign(created);
  }

  async updateCampaign(
    id: string,
    dto: UpdateRewardCampaignDto,
  ): Promise<SerializedRewardCampaign> {
    const campaignObjectId = this.assertValidObjectId(
      id,
      'حملة المكافآت المطلوبة غير موجودة.',
    );

    const campaign = await this.campaignModel.findById(campaignObjectId).exec();
    if (!campaign) {
      throw new NotFoundException('حملة المكافآت المطلوبة غير موجودة.');
    }

    if (dto.targetTier !== undefined) {
      campaign.targetTier = await this.resolveTargetTierId(dto.targetTier);
    }
    if (dto.title !== undefined) campaign.title = dto.title.trim();
    if (dto.description !== undefined)
      campaign.description = dto.description.trim();
    if (dto.rewardType !== undefined) campaign.rewardType = dto.rewardType;
    if (dto.rewardValue !== undefined) campaign.rewardValue = dto.rewardValue;
    if (dto.isActive !== undefined) campaign.isActive = dto.isActive;

    const saved = await campaign.save();
    return this.serializeCampaign(saved);
  }

  async deleteCampaign(id: string): Promise<{ deleted: true; id: string }> {
    const campaignObjectId = this.assertValidObjectId(
      id,
      'حملة المكافآت المطلوبة غير موجودة.',
    );

    const deleted = await this.campaignModel
      .findByIdAndDelete(campaignObjectId)
      .exec();
    if (!deleted) {
      throw new NotFoundException('حملة المكافآت المطلوبة غير موجودة.');
    }

    return { deleted: true, id: deleted._id.toString() };
  }

  /* ───────────────────────── Customer Loyalty Overview ───────────────────────── */

  async getCustomerLoyaltyOverview(customerId: string) {
    if (!Types.ObjectId.isValid(customerId)) {
      throw new NotFoundException('الحساب غير موجود.');
    }

    const customerObjectId = new Types.ObjectId(customerId);

    const [customer, wallet, activeTierDocs, activeCampaignDocs, completedOrders] =
      await Promise.all([
        this.customerModel.findById(customerObjectId).lean().exec(),
        this.walletModel
          .findOne({ customerId: customerObjectId })
          .lean()
          .exec(),
        this.tierModel
          .find({ isActive: true })
          .sort({ minSpendingUsd: 1, createdAt: 1 })
          .exec(),
        this.campaignModel
          .find({ isActive: true })
          .sort({ createdAt: -1 })
          .exec(),
        this.orderModel
          .find({ customerId: customerObjectId, status: 'completed' })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean()
          .exec(),
      ]);

    if (!customer) {
      throw new NotFoundException('الحساب غير موجود.');
    }

    const totalSpendingUsd = wallet?.totalSpending ?? 0;
    const tiers = activeTierDocs.map((doc) => this.serializeTier(doc));

    const currentTier =
      [...tiers]
        .reverse()
        .find((t) => t.minSpendingUsd <= totalSpendingUsd) ?? null;

    const nextTier =
      tiers.find((t) => t.minSpendingUsd > totalSpendingUsd) ?? null;

    const cashbackPct = currentTier?.walletCashbackPct ?? 0;

    const campaigns = activeCampaignDocs
      .filter((c) => {
        if (!c.targetTier) return true;
        return currentTier ? c.targetTier.toString() === currentTier.id : false;
      })
      .map((c) => this.serializeCampaign(c));

    const qualifyingOrders = completedOrders.map((o) => ({
      id: o._id.toString(),
      orderNumber: o.orderNumber,
      productName: o.productName,
      category: o.category || 'عام',
      amount: o.finalPrice,
      currency: o.currency || customer.currency || 'USD',
      cashbackAmount:
        Math.round(((o.finalPrice * cashbackPct) / 100) * 100) / 100,
      createdAt: o.createdAt,
    }));

    return {
      totalSpendingUsd,
      currency: customer.currency || 'USD',
      currentTier,
      nextTier,
      tiers,
      campaigns,
      qualifyingOrders,
    };
  }
}
