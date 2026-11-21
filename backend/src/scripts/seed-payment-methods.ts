import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../app.module';
import {
  PaymentMethod,
  type PaymentMethodDocument,
} from '../modules/payment-methods/schemas/payment-method.schema';

const SEED_PRESETS: Array<Partial<PaymentMethod>> = [
  {
    code: 'vdf_cash_eg',
    nameAr: 'فودافون كاش',
    nameEn: 'Vodafone Cash EG',
    description: 'شحن عبر محفظة فودافون كاش المحلية',
    category: 'local_wallet',
    currency: 'EGP',
    conversionRate: 1,
    minAmount: 50,
    maxAmount: 10000,
    feePercentage: 0,
    fixedFee: 0,
    feeText: '0% مجاني بالكامل',
    processingTimeLabel: 'فوري (1 - 5 دقائق)',
    badgeText: 'الأكثر طلباً',
    badgeTone: 'gold',
    icon: 'contactless',
    iconWrapperClass: 'bg-[#E60000]/15 text-[#ff3333] border-[#E60000]/35',
    isActive: false,
    displayOrder: 1,
    receiptUploadEnabled: true,
    receiverWallets: [],
    fields: [
      {
        id: 'fld-sender-phone',
        sectionId: 'section_1',
        type: 'phone',
        variableKey: 'sender_phone',
        label: 'رقم المحفظة المحول منها',
        helperText: 'أدخل رقم الموبايل الذي قمت بالتحويل منه',
        required: true,
        width: '50%',
      },
      {
        id: 'fld-reference',
        sectionId: 'section_1',
        type: 'reference_code',
        variableKey: 'reference_code',
        label: 'رقم العملية / المرجع',
        helperText: 'رقم العملية الموجود في رسالة التأكيد',
        required: true,
        width: '50%',
      },
      {
        id: 'fld-receipt',
        sectionId: 'section_2',
        type: 'receipt_image',
        variableKey: 'receipt_image',
        label: 'صورة إيصال التحويل',
        helperText: 'ارفق لقطة شاشة واضحة للإيصال (PNG / JPG / WEBP / PDF)',
        required: true,
        width: '100%',
        allowedExtensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
        maxFileSizeMb: 5,
      },
    ],
    verificationConfig: {
      providerType: 'manual',
      timeWindowMinutes: 60,
      amountTolerancePct: 0,
      autoApproveEnabled: false,
    },
  },
  {
    code: 'instapay_eg',
    nameAr: 'إنستاباي مصر',
    nameEn: 'InstaPay Egypt',
    description: 'تحويل لحظي عبر شبكة إنستاباي المصرية (IPA أو رقم الهاتف)',
    category: 'bank_instapay',
    currency: 'EGP',
    conversionRate: 1,
    minAmount: 100,
    maxAmount: 50000,
    feePercentage: 0,
    fixedFee: 0,
    feeText: '0% مجاني',
    processingTimeLabel: 'فوري (1 - 5 دقائق)',
    badgeText: 'تحويل بنكي فوري',
    badgeTone: 'purple',
    icon: 'account_balance',
    iconWrapperClass: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
    isActive: false,
    displayOrder: 2,
    receiptUploadEnabled: true,
    receiverWallets: [],
    fields: [
      {
        id: 'fld-sender-ipa',
        sectionId: 'section_1',
        type: 'short_text',
        variableKey: 'sender_ipa',
        label: 'عنوان الدفع (IPA) أو رقم الهاتف المحول منه',
        helperText: 'مثال: username@instapay',
        required: true,
        width: '50%',
      },
      {
        id: 'fld-instapay-ref',
        sectionId: 'section_1',
        type: 'reference_code',
        variableKey: 'instapay_ref',
        label: 'الرقم المرجعي للعملية',
        helperText: 'الرقم المرجعي الظاهر في إيصال إنستاباي',
        required: true,
        width: '50%',
      },
      {
        id: 'fld-receipt',
        sectionId: 'section_2',
        type: 'receipt_image',
        variableKey: 'receipt_image',
        label: 'صورة إيصال التحويل',
        helperText: 'ارفق لقطة شاشة واضحة للإيصال (PNG / JPG / WEBP / PDF)',
        required: true,
        width: '100%',
        allowedExtensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
        maxFileSizeMb: 5,
      },
    ],
    verificationConfig: {
      providerType: 'instapay',
      timeWindowMinutes: 60,
      amountTolerancePct: 0,
      autoApproveEnabled: false,
    },
  },
  {
    code: 'binance_pay',
    nameAr: 'Binance Pay (USDT)',
    nameEn: 'Binance Pay',
    description: 'دفع فوري بالـ USDT عبر Binance Pay بدون رسوم شبكة',
    category: 'crypto',
    currency: 'USDT',
    conversionRate: 50,
    minAmount: 5,
    maxAmount: 5000,
    feePercentage: 0,
    fixedFee: 0,
    feeText: '0% بدون رسوم',
    processingTimeLabel: 'فوري (آلي)',
    badgeText: 'USDT / Pay ID',
    badgeTone: 'mint',
    icon: 'currency_bitcoin',
    iconWrapperClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    isActive: false,
    displayOrder: 3,
    receiptUploadEnabled: true,
    receiverWallets: [],
    fields: [
      {
        id: 'fld-order-id',
        sectionId: 'section_1',
        type: 'reference_code',
        variableKey: 'order_id',
        label: 'معرّف الطلب (Order ID)',
        helperText: 'معرّف الطلب الظاهر في إيصال Binance Pay',
        required: true,
        width: '100%',
      },
      {
        id: 'fld-receipt',
        sectionId: 'section_2',
        type: 'receipt_image',
        variableKey: 'receipt_image',
        label: 'صورة إيصال الدفع',
        helperText: 'ارفق لقطة شاشة واضحة من Binance Pay (PNG / JPG / WEBP)',
        required: true,
        width: '100%',
        allowedExtensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
        maxFileSizeMb: 5,
      },
    ],
    verificationConfig: {
      providerType: 'binance_pay',
      timeWindowMinutes: 60,
      amountTolerancePct: 0,
      autoApproveEnabled: false,
    },
  },
];

async function bootstrapSeed() {
  const logger = new Logger('SeedPaymentMethods');
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const paymentMethodModel = app.get<Model<PaymentMethodDocument>>(
      getModelToken(PaymentMethod.name),
    );

    let createdCount = 0;
    let skippedCount = 0;

    for (const preset of SEED_PRESETS) {
      const existing = await paymentMethodModel
        .findOne({ code: preset.code })
        .exec();
      if (existing) {
        skippedCount++;
        continue;
      }

      await paymentMethodModel.create({
        ...preset,
        isActive: false,
        isArchived: false,
        receiverWallets: [],
      });
      createdCount++;
    }

    logger.log(
      `Payment methods seed completed: created=${createdCount}, skipped=${skippedCount}. All seeded methods are INACTIVE with NO receiver wallets.`,
    );
  } finally {
    await app.close();
  }
}

void bootstrapSeed();
