import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  StoreProduct,
  type StoreProductDocument,
} from '../providers/schemas/store-product.schema';
import {
  StoreSection,
  type StoreSectionDocument,
} from '../store/schemas/store-section.schema';
import {
  CustomerFavorite,
  type CustomerFavoriteDocument,
} from './schemas/customer-favorite.schema';

export interface SerializedFavoriteItem {
  id: string;
  productId: string;
  sectionId: string;
  sectionName: string;
  name: string;
  nameEn: string;
  description: string;
  logo: string;
  sellPrice: number;
  currency: string;
  fulfillment: 'manual' | 'automatic';
  monthlySalesCount: number;
  addedAt: Date;
}

@Injectable()
export class FavoritesService {
  constructor(
    @InjectModel(CustomerFavorite.name)
    private readonly favoriteModel: Model<CustomerFavoriteDocument>,
    @InjectModel(StoreProduct.name)
    private readonly productModel: Model<StoreProductDocument>,
    @InjectModel(StoreSection.name)
    private readonly sectionModel: Model<StoreSectionDocument>,
  ) {}

  private serializeItem(
    fav: CustomerFavoriteDocument,
    product: StoreProductDocument,
    sectionName: string,
  ): SerializedFavoriteItem {
    return {
      id: fav._id.toString(),
      productId: product._id.toString(),
      sectionId: product.sectionId,
      sectionName,
      name: product.name,
      nameEn: product.nameEn || '',
      description: product.description || '',
      logo: product.logo || 'inventory_2',
      sellPrice: product.sellPrice ?? 0,
      currency: product.currency || 'EGP',
      fulfillment: product.fulfillment === 'manual' ? 'manual' : 'automatic',
      monthlySalesCount: product.monthlySalesCount ?? 0,
      addedAt: fav.createdAt,
    };
  }

  async listForCustomer(customerId: string): Promise<SerializedFavoriteItem[]> {
    if (!Types.ObjectId.isValid(customerId)) {
      return [];
    }

    const customerObjectId = new Types.ObjectId(customerId);
    const favDocs = await this.favoriteModel
      .find({ customerId: customerObjectId })
      .sort({ createdAt: -1 })
      .exec();

    if (favDocs.length === 0) {
      return [];
    }

    const productIds = favDocs.map((f) => f.productId.toString());
    const [allActiveProducts, sections] = await Promise.all([
      this.productModel.find({ isActive: true, isArchived: false }).exec(),
      this.sectionModel.find().select('name').lean().exec(),
    ]);

    const productMap = new Map<string, StoreProductDocument>();
    for (const p of allActiveProducts) {
      if (productIds.includes(p._id.toString())) {
        productMap.set(p._id.toString(), p);
      }
    }

    const sectionMap = new Map<string, string>();
    for (const s of sections) {
      sectionMap.set(s._id.toString(), s.name);
    }

    const result: SerializedFavoriteItem[] = [];
    for (const fav of favDocs) {
      const product = productMap.get(fav.productId.toString());
      if (!product) continue;
      result.push(
        this.serializeItem(
          fav,
          product,
          sectionMap.get(product.sectionId) ?? 'المتجر',
        ),
      );
    }

    return result;
  }

  async addFavorite(
    customerId: string,
    productId: string,
  ): Promise<SerializedFavoriteItem> {
    if (
      !Types.ObjectId.isValid(customerId) ||
      !Types.ObjectId.isValid(productId)
    ) {
      throw new NotFoundException('المنتج غير موجود.');
    }

    const product = await this.productModel
      .findOne({
        _id: new Types.ObjectId(productId),
        isActive: true,
        isArchived: false,
      })
      .exec();

    if (!product) {
      throw new NotFoundException('المنتج غير موجود أو غير متاح حالياً.');
    }

    const fav = await this.favoriteModel
      .findOneAndUpdate(
        {
          customerId: new Types.ObjectId(customerId),
          productId: product._id,
        },
        {
          customerId: new Types.ObjectId(customerId),
          productId: product._id,
        },
        { upsert: true, new: true },
      )
      .exec();

    let sectionName = 'المتجر';
    if (Types.ObjectId.isValid(product.sectionId)) {
      const sec = await this.sectionModel
        .findById(product.sectionId)
        .select('name')
        .lean()
        .exec();
      if (sec?.name) sectionName = sec.name;
    }

    return this.serializeItem(fav, product, sectionName);
  }

  async removeFavorite(
    customerId: string,
    idOrProductId: string,
  ): Promise<{ deleted: true; id: string }> {
    if (
      !Types.ObjectId.isValid(customerId) ||
      !Types.ObjectId.isValid(idOrProductId)
    ) {
      throw new NotFoundException('العنصر غير موجود في المفضلة.');
    }

    const customerObjectId = new Types.ObjectId(customerId);
    const targetObjectId = new Types.ObjectId(idOrProductId);

    let res = await this.favoriteModel
      .deleteOne({ _id: targetObjectId, customerId: customerObjectId })
      .exec();

    if (res.deletedCount === 0) {
      res = await this.favoriteModel
        .deleteOne({ productId: targetObjectId, customerId: customerObjectId })
        .exec();
    }

    if (res.deletedCount === 0) {
      throw new NotFoundException('العنصر غير موجود في المفضلة.');
    }

    return { deleted: true, id: idOrProductId };
  }

  async clearAll(customerId: string): Promise<{ deletedCount: number }> {
    if (!Types.ObjectId.isValid(customerId)) {
      return { deletedCount: 0 };
    }
    const res = await this.favoriteModel
      .deleteMany({ customerId: new Types.ObjectId(customerId) })
      .exec();
    return { deletedCount: res.deletedCount ?? 0 };
  }
}
