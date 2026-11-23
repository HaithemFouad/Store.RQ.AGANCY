export interface SelectableIsoCurrency {
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  defaultDecimals: number;
  countryNameAr: string;
  lockedRatePerUsd?: string;
}

export const SELECTABLE_ISO_CURRENCIES: readonly SelectableIsoCurrency[] = [
  // Arab Countries
  {
    code: 'EGP',
    nameAr: 'جنيه مصري',
    nameEn: 'Egyptian Pound',
    symbol: 'ج.م',
    defaultDecimals: 2,
    countryNameAr: 'مصر',
  },
  {
    code: 'SAR',
    nameAr: 'ريال سعودي',
    nameEn: 'Saudi Riyal',
    symbol: 'ر.س',
    defaultDecimals: 2,
    countryNameAr: 'المملكة العربية السعودية',
  },
  {
    code: 'AED',
    nameAr: 'درهم إماراتي',
    nameEn: 'UAE Dirham',
    symbol: 'د.إ',
    defaultDecimals: 2,
    countryNameAr: 'الإمارات العربية المتحدة',
  },
  {
    code: 'KWD',
    nameAr: 'دينار كويتي',
    nameEn: 'Kuwaiti Dinar',
    symbol: 'د.ك',
    defaultDecimals: 3,
    countryNameAr: 'الكويت',
  },
  {
    code: 'QAR',
    nameAr: 'ريال قطري',
    nameEn: 'Qatari Riyal',
    symbol: 'ر.ق',
    defaultDecimals: 2,
    countryNameAr: 'قطر',
  },
  {
    code: 'BHD',
    nameAr: 'دينار بحريني',
    nameEn: 'Bahraini Dinar',
    symbol: 'د.ب',
    defaultDecimals: 3,
    countryNameAr: 'البحرين',
  },
  {
    code: 'OMR',
    nameAr: 'ريال عماني',
    nameEn: 'Omani Rial',
    symbol: 'ر.ع',
    defaultDecimals: 3,
    countryNameAr: 'سلطنة عمان',
  },
  {
    code: 'JOD',
    nameAr: 'دينار أردني',
    nameEn: 'Jordanian Dinar',
    symbol: 'د.أ',
    defaultDecimals: 3,
    countryNameAr: 'الأردن',
  },
  {
    code: 'IQD',
    nameAr: 'دينار عراقي',
    nameEn: 'Iraqi Dinar',
    symbol: 'د.ع',
    defaultDecimals: 0,
    countryNameAr: 'العراق',
  },
  {
    code: 'SYP',
    nameAr: 'ليرة سورية',
    nameEn: 'Syrian Pound',
    symbol: 'ل.س',
    defaultDecimals: 0,
    countryNameAr: 'سوريا',
  },
  {
    code: 'LBP',
    nameAr: 'ليرة لبنانية',
    nameEn: 'Lebanese Pound',
    symbol: 'ل.ل',
    defaultDecimals: 0,
    countryNameAr: 'لبنان',
  },
  {
    code: 'YER',
    nameAr: 'ريال يمني',
    nameEn: 'Yemeni Rial',
    symbol: 'ر.ي',
    defaultDecimals: 0,
    countryNameAr: 'اليمن',
  },
  {
    code: 'SDG',
    nameAr: 'جنيه سوداني',
    nameEn: 'Sudanese Pound',
    symbol: 'ج.س',
    defaultDecimals: 2,
    countryNameAr: 'السودان',
  },
  {
    code: 'LYD',
    nameAr: 'دينار ليبي',
    nameEn: 'Libyan Dinar',
    symbol: 'د.ل',
    defaultDecimals: 3,
    countryNameAr: 'ليبيا',
  },
  {
    code: 'TND',
    nameAr: 'دينار تونسي',
    nameEn: 'Tunisian Dinar',
    symbol: 'د.ت',
    defaultDecimals: 3,
    countryNameAr: 'تونس',
  },
  {
    code: 'DZD',
    nameAr: 'دينار جزائري',
    nameEn: 'Algerian Dinar',
    symbol: 'د.ج',
    defaultDecimals: 2,
    countryNameAr: 'الجزائر',
  },
  {
    code: 'MAD',
    nameAr: 'درهم مغربي',
    nameEn: 'Moroccan Dirham',
    symbol: 'د.م',
    defaultDecimals: 2,
    countryNameAr: 'المغرب',
  },
  // Global Currencies
  {
    code: 'USD',
    nameAr: 'دولار أمريكي',
    nameEn: 'US Dollar',
    symbol: '$',
    defaultDecimals: 2,
    countryNameAr: 'الولايات المتحدة',
    lockedRatePerUsd: '1',
  },
  {
    code: 'EUR',
    nameAr: 'يورو',
    nameEn: 'Euro',
    symbol: '€',
    defaultDecimals: 2,
    countryNameAr: 'الاتحاد الأوروبي',
  },
  {
    code: 'GBP',
    nameAr: 'جنيه إسترليني',
    nameEn: 'British Pound',
    symbol: '£',
    defaultDecimals: 2,
    countryNameAr: 'المملكة المتحدة',
  },
  {
    code: 'TRY',
    nameAr: 'ليرة تركية',
    nameEn: 'Turkish Lira',
    symbol: '₺',
    defaultDecimals: 2,
    countryNameAr: 'تركيا',
  },
  {
    code: 'CAD',
    nameAr: 'دولار كندي',
    nameEn: 'Canadian Dollar',
    symbol: 'C$',
    defaultDecimals: 2,
    countryNameAr: 'كندا',
  },
  {
    code: 'AUD',
    nameAr: 'دولار أسترالي',
    nameEn: 'Australian Dollar',
    symbol: 'A$',
    defaultDecimals: 2,
    countryNameAr: 'أستراليا',
  },
  {
    code: 'CHF',
    nameAr: 'فرنك سويسري',
    nameEn: 'Swiss Franc',
    symbol: 'CHF',
    defaultDecimals: 2,
    countryNameAr: 'سويسرا',
  },
];

export const SELECTABLE_CURRENCY_BY_CODE: ReadonlyMap<
  string,
  SelectableIsoCurrency
> = new Map(SELECTABLE_ISO_CURRENCIES.map((c) => [c.code, c]));
