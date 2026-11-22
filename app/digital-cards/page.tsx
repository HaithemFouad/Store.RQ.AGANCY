"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import {
  DigitalCardsGridSkeleton,
  LoadMoreTrigger,
} from "@/components/store/StorefrontProductSkeletons";
import { DEMO_USER, USER_ROUTES } from "@/data/user-data";
import {
  resolveStoreAssetUrl,
  type PublicStoreProduct,
} from "@/lib/api/storefront";
import {
  useDebouncedProductSearch,
  useInfiniteStoreProducts,
  useIntersectionLoadMore,
  useStorefrontSections,
} from "@/lib/hooks/useStorefrontCatalog";
import { isStoreProductAvailable } from "@/lib/mock/admin-store";

type DigitalCardCategory =
  | "all"
  | "store"
  | "gaming"
  | "entertainment"
  | "payments";

type TierFilterGroup = "all" | "small" | "popular" | "large";

interface CardDenomination {
  id: string;
  valueLabel: string; // e.g. "$10 USD" or "شهر واحد 4K"
  titleAr: string;
  description: string;
  priceEgp: number;
  group: Exclude<TierFilterGroup, "all">;
  badgeText?: string;
  isPopular?: boolean;
}

interface DigitalCardProduct {
  id: string;
  nameAr: string;
  nameEn: string;
  titleDisplay: string;
  category: Exclude<DigitalCardCategory, "all">;
  searchKeywords: string;
  description: string;
  startingPriceEgp: number;
  badgeText: string;
  badgeTone: "gold" | "mint" | "purple" | "error" | "neutral";
  secondaryBadgeText?: string;
  isFeatured?: boolean;
  imageUrl: string;
  regionNotice?: string;
  denominations: CardDenomination[];
}

/**
 * 14 Digital Cards & Gift Vouchers Catalog (Matching Stitch `code.html` & `google_play_gift_cards/code.html`).
 * TODO(BACKEND): Replace `DIGITAL_CARDS_CATALOG` with `catalogService.getDigitalCards()` API call.
 */
const DIGITAL_CARDS_CATALOG: DigitalCardProduct[] = [
  {
    id: "google-play",
    nameAr: "جوجل بلاي",
    nameEn: "Google Play",
    titleDisplay: "جوجل بلاي (Google Play)",
    category: "store",
    searchKeywords: "جوجل بلاي google play gift card بطاقات متجر",
    description:
      "شحن رصيد حساب Google Play الرسمي للتطبيقات، الألعاب، الكتب، والمشتريات الداخلية فوراً.",
    startingPriceEgp: 175,
    badgeText: "الأكثر طلباً ومبيعاً ⭐",
    badgeTone: "gold",
    secondaryBadgeText: "شحن فوري تلقائي ⚡",
    isFeatured: true,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuCP6PBErQwCvh3TBhO6BHv41q1Wusgeso-g5gSESik_UASEjRoiH8SXiz4DwFwICy9o8LZTRl3HFlg-a3oztVH5Hk-p_l6A9QWtgkjW3ef6PgigNVeg5ZjsaacvMPWT1ys6Y6c5EAkDajGcwFHWOPaZNP5wHQxpBrL-pduuyiZLDqUYhTjKcZ9J2QWAh6a3Y-07HNfelwsRphYnowzy97nFmwNl5gogyuN3bje9YKw9",
    regionNotice:
      "هذه البطاقات مخصصة لمتجر Google Play الأمريكي (US Region) فقط. تأكد من أن حسابك مربوط بالولايات المتحدة الأمريكية قبل إدخال الرمز.",
    denominations: [
      {
        id: "gp-5",
        valueLabel: "5 USD",
        titleAr: "بطاقة جوجل بلاي 5 دولار",
        description: "كود رقمي أصلي لشحن رصيد 5 USD في متجر Play",
        priceEgp: 175,
        group: "small",
        badgeText: "الفئة الاقتصادية ⚡",
      },
      {
        id: "gp-10",
        valueLabel: "10 USD",
        titleAr: "بطاقة جوجل بلاي 10 دولار",
        description: "كود رقمي أصلي لشحن رصيد 10 USD في متجر Play",
        priceEgp: 345,
        group: "popular",
        badgeText: "الأكثر مبيعاً ⭐",
        isPopular: true,
      },
      {
        id: "gp-15",
        valueLabel: "15 USD",
        titleAr: "بطاقة جوجل بلاي 15 دولار",
        description: "كود رقمي أصلي لشحن رصيد 15 USD في متجر Play",
        priceEgp: 510,
        group: "small",
        badgeText: "شحن فوري ⚡",
      },
      {
        id: "gp-20",
        valueLabel: "20 USD",
        titleAr: "بطاقة جوجل بلاي 20 دولار",
        description: "كود رقمي أصلي لشحن رصيد 20 USD في متجر Play",
        priceEgp: 680,
        group: "popular",
        badgeText: "فئة متوازنة 💎",
      },
      {
        id: "gp-25",
        valueLabel: "25 USD",
        titleAr: "بطاقة جوجل بلاي 25 دولار",
        description: "كود رقمي أصلي لشحن رصيد 25 USD في متجر Play",
        priceEgp: 840,
        group: "popular",
        badgeText: "باقة مميزة 💎",
      },
      {
        id: "gp-50",
        valueLabel: "50 USD",
        titleAr: "بطاقة جوجل بلاي 50 دولار",
        description: "كود رقمي أصلي لشحن رصيد 50 USD في متجر Play",
        priceEgp: 1670,
        group: "large",
        badgeText: "قيمة مضاعفة 🔥",
      },
    ],
  },
  {
    id: "itunes",
    nameAr: "آبل آيتونز",
    nameEn: "Apple iTunes",
    titleDisplay: "آبل آيتونز (Apple iTunes)",
    category: "store",
    searchKeywords: "آبل آيتونز itunes apple app store",
    description:
      "شحن حساب آبل، App Store، اشتراكات iCloud و Apple Music وتطبيقات iOS بمختلف العملات.",
    startingPriceEgp: 160,
    badgeText: "بطاقة رسمية 🍏",
    badgeTone: "neutral",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDM4nZSuVaH2RT0glUeUucaYU9OhE0CnOn6h2qOSyazrS47XK5FVTzz7npcdzpShXo0Qi9-DqjyKFwNfdCe8nGGI5mO8Ni_W8bAaalyHEQqbZkxfg6snl83F3ih8dkSMGo0CyYtcsPymNOOrW6Rsn5NlaC7ecimo_pclc0lU6ih5rs-tv5EEdO_S3ipeWXce1BHKbNEw6SdW5Zk-HidPw33QFpdFwbXwV_AJphPikjO",
    regionNotice:
      "تأكد من مطابقة دولة حساب Apple ID الخاص بك (US Store) قبل استرداد الكود.",
    denominations: [
      {
        id: "it-5",
        valueLabel: "5 USD",
        titleAr: "بطاقة آيتونز 5 دولار",
        description: "رصيد App Store و iTunes الأمريكي",
        priceEgp: 160,
        group: "small",
        badgeText: "فئة اقتصادية",
      },
      {
        id: "it-10",
        valueLabel: "10 USD",
        titleAr: "بطاقة آيتونز 10 دولار",
        description: "رصيد App Store و iTunes الأمريكي",
        priceEgp: 340,
        group: "popular",
        badgeText: "الأكثر طلباً ⭐",
        isPopular: true,
      },
      {
        id: "it-25",
        valueLabel: "25 USD",
        titleAr: "بطاقة آيتونز 25 دولار",
        description: "رصيد App Store و iTunes الأمريكي",
        priceEgp: 830,
        group: "popular",
      },
      {
        id: "it-50",
        valueLabel: "50 USD",
        titleAr: "بطاقة آيتونز 50 دولار",
        description: "رصيد App Store و iTunes الأمريكي",
        priceEgp: 1650,
        group: "large",
      },
    ],
  },
  {
    id: "itunes-tr",
    nameAr: "آيتونز تركي",
    nameEn: "iTunes TR",
    titleDisplay: "آيتونز تركي (iTunes Turkey)",
    category: "store",
    searchKeywords: "آيتونز تركي itunes tr turkey",
    description:
      "بطاقات آيتونز السيرفر التركي بأرخص أسعار الاشتراكات والألعاب ومشتريات البرامج الرسمية.",
    startingPriceEgp: 45,
    badgeText: "سيرفر تركيا TR 🚩",
    badgeTone: "error",
    secondaryBadgeText: "توفير اقتصادي",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuCLUwkEZQ_w4Q8GUzIXJWsI_31enSc0u8qGcVzqVb4_1J3MTDsFwVK-c16L9k7FVF9RGbWCRlEg2t5tZQTZn7diHFKd0zJbEaZPTS09XERx13ZqZOX2l_JDaeBPQSH785bYXGOuf2najJURKPvgxJVRCgARSP7wCLNFHtMaOJ3Zv-HwV1z39jiAPOVVQmfUxLsfiQmrQ4eievRoFJmq48UfHjrQET2Wh-YMcf9HECiG",
    denominations: [
      {
        id: "ittr-25",
        valueLabel: "25 TRY",
        titleAr: "آيتونز تركي 25 ليرة",
        description: "كود رصيد المتجر التركي الرسمي",
        priceEgp: 45,
        group: "small",
        badgeText: "سعر اقتصادي",
      },
      {
        id: "ittr-50",
        valueLabel: "50 TRY",
        titleAr: "آيتونز تركي 50 ليرة",
        description: "كود رصيد المتجر التركي الرسمي",
        priceEgp: 85,
        group: "popular",
        isPopular: true,
      },
      {
        id: "ittr-100",
        valueLabel: "100 TRY",
        titleAr: "آيتونز تركي 100 ليرة",
        description: "كود رصيد المتجر التركي الرسمي",
        priceEgp: 165,
        group: "popular",
      },
      {
        id: "ittr-250",
        valueLabel: "250 TRY",
        titleAr: "آيتونز تركي 250 ليرة",
        description: "كود رصيد المتجر التركي الرسمي",
        priceEgp: 410,
        group: "large",
      },
    ],
  },
  {
    id: "playstation",
    nameAr: "بلايستيشن",
    nameEn: "PlayStation Store",
    titleDisplay: "بلايستيشن (PlayStation Store)",
    category: "gaming",
    searchKeywords: "بلايستيشن playstation psn store ps4 ps5",
    description:
      "شحن محفظة PSN لـ PS4 و PS5 واشتراكات PlayStation Plus الأساسية والإضافية لمختلف الدول.",
    startingPriceEgp: 320,
    badgeText: "PSN ألعاب 🎮",
    badgeTone: "purple",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuCL09AQSgL28O3Re8CRvZx-K_LGzVyoZj1VoPNO13mMc2IaZUTTGKylAZSCVMAD_V0LnH8fGIwFe2XxFdoWcGE3kzyVKU65oLjkKhTLFgug9JnlPbx7HEIcTN9xZ691fEUUpsAT4ajkEgYjicEaaEqAW-uvlGQkX5EwVMtaGNmMu0jz8c2E3VN35TOMl00JCPz0ji_7LG0UYQ7Uxor6UzX6SKkVGSbSVZZWlvWS6A34",
    denominations: [
      {
        id: "psn-10",
        valueLabel: "10 USD",
        titleAr: "بطاقة بلايستيشن 10 دولار",
        description: "شحن محفظة PSN الأمريكي",
        priceEgp: 320,
        group: "small",
        badgeText: "الأكثر طلباً",
      },
      {
        id: "psn-20",
        valueLabel: "20 USD",
        titleAr: "بطاقة بلايستيشن 20 دولار",
        description: "شحن محفظة PSN الأمريكي",
        priceEgp: 635,
        group: "popular",
        isPopular: true,
      },
      {
        id: "psn-50",
        valueLabel: "50 USD",
        titleAr: "بطاقة بلايستيشن 50 دولار",
        description: "شحن محفظة PSN الأمريكي",
        priceEgp: 1580,
        group: "large",
      },
      {
        id: "psn-100",
        valueLabel: "100 USD",
        titleAr: "بطاقة بلايستيشن 100 دولار",
        description: "شحن محفظة PSN الأمريكي",
        priceEgp: 3120,
        group: "large",
      },
    ],
  },
  {
    id: "steam",
    nameAr: "ستيم والت",
    nameEn: "Steam Wallet",
    titleDisplay: "ستيم والت (Steam Wallet)",
    category: "gaming",
    searchKeywords: "ستيم والت steam wallet pc",
    description:
      "شحن رصيد ستيم المباشر لأقوى ألعاب وتخفيضات الكمبيوتر والمحتويات الرقمية لجميع المناطق.",
    startingPriceEgp: 150,
    badgeText: "ألعاب PC 🕹️",
    badgeTone: "neutral",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuBmbdYQnBN0jDDJEmWT-xUT2ot5_4Ystku37g-QJyesG31TXBQbmWdhfgYYRes0vjrh4wWgwOkAog8jkhazOkNPZx-gztx6_ZrdywD1Il6tPKvh_PbPj0b8ZVpeNiOCnCuuO0KyZlwIEeOQyQ87u-wM61-aN4eFzN4ccpUTFe8usUjd2-2E6Ld7ZMbaWyhqMYKSdoAZLu0OON2xSDw3Y_L7FEc7crwCcC5jJSUeyMG2",
    denominations: [
      {
        id: "stm-5",
        valueLabel: "5 USD",
        titleAr: "ستيم والت 5 دولار",
        description: "كود رصيد محفظة Steam العالمي",
        priceEgp: 150,
        group: "small",
      },
      {
        id: "stm-10",
        valueLabel: "10 USD",
        titleAr: "ستيم والت 10 دولار",
        description: "كود رصيد محفظة Steam العالمي",
        priceEgp: 300,
        group: "popular",
        isPopular: true,
      },
      {
        id: "stm-20",
        valueLabel: "20 USD",
        titleAr: "ستيم والت 20 دولار",
        description: "كود رصيد محفظة Steam العالمي",
        priceEgp: 595,
        group: "popular",
      },
      {
        id: "stm-50",
        valueLabel: "50 USD",
        titleAr: "ستيم والت 50 دولار",
        description: "كود رصيد محفظة Steam العالمي",
        priceEgp: 1490,
        group: "large",
      },
    ],
  },
  {
    id: "netflix",
    nameAr: "نتفلكس",
    nameEn: "Netflix",
    titleDisplay: "نتفلكس (Netflix Gift Cards)",
    category: "entertainment",
    searchKeywords: "نتفلكس netflix اشتراك افلام",
    description:
      "بطاقات اشتراك نتفلكس بدون حاجة لبطاقة بنكية، جودة 4K Ultra HD لمشاهدة مسلسلاتك المفضلة.",
    startingPriceEgp: 210,
    badgeText: "اشتراكات ترفيه 🎬",
    badgeTone: "error",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuCW_65raUyQOuc0Go4ZaYwjrjZrNN_7a7dlTkNFO42F0o2VugUaQ7rQvIRO2E84n_m46xdZ1Pwsuc4HflDljJp0bii22fkYavk44_P3mZIE8GYx_Sn69w7aACThZQ7QDIUhCI-CiqBKuMR_OEDw-pFj9d4CBOAb2Ui5QUTYU_Ql3Gg4Haow3O8xIbaS-3qp8-ATC2YYm0O6Nqz2fkAHJqCxpMAIPtLm5xBsZm1o7DuS",
    denominations: [
      {
        id: "nf-basic-1m",
        valueLabel: "شهر 1 Basic",
        titleAr: "اشتراك نتفلكس شهر Basic",
        description: "تفعيل رسمي لحسابك الشخصي لمدة 30 يوم",
        priceEgp: 210,
        group: "small",
        badgeText: "اقتصادي",
      },
      {
        id: "nf-4k-1m",
        valueLabel: "شهر 1 Premium 4K",
        titleAr: "اشتراك نتفلكس شهر Premium 4K",
        description: "أعلى جودة مشاهدة Ultra HD بدون إعلانات",
        priceEgp: 360,
        group: "popular",
        badgeText: "الأكثر مبيعاً ⭐",
        isPopular: true,
      },
      {
        id: "nf-4k-3m",
        valueLabel: "3 شهور 4K",
        titleAr: "اشتراك نتفلكس 3 شهور Premium",
        description: "باقة ربع سنوية مخفضة بجودة 4K",
        priceEgp: 980,
        group: "large",
      },
      {
        id: "nf-card-25",
        valueLabel: "25 USD Gift Card",
        titleAr: "بطاقة هدايا نتفلكس 25 دولار",
        description: "كود شحن رصيد محفظة Netflix الرسمي",
        priceEgp: 850,
        group: "large",
      },
    ],
  },
  {
    id: "roblox",
    nameAr: "روبلوكس",
    nameEn: "Roblox Robux",
    titleDisplay: "روبلوكس (Roblox Robux)",
    category: "gaming",
    searchKeywords: "روبلوكس روبوكس roblox robux",
    description:
      "بطاقات شحن Robux وعضوية Roblox Premium الحصرية لتخصيص شخصيتك وشراء العناصر النادرة.",
    startingPriceEgp: 180,
    badgeText: "روبوكس فوري ⚡",
    badgeTone: "mint",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuB-G1jlvZMTSaPaNcyFDQqNoiUCLFT7A5zJvJGzV7ZpkN84L4mfe4UHNwvdg9QjpEdkvFxCKUTDd6471ct_Fc49rsSzzEAMtRSmNIPst6i4P6cVWZhKVCnEVuIt0UBeVUIE0UuOZ-tNZc93Y4Io6ZJP4CaWby5zTvlNzFELVepdEXk3LLUQAGzmoH-beLELpGDg153mHV789G6Ul5vQjzxjA4XcLE1POHO2cWJyGlNX",
    denominations: [
      {
        id: "rbx-400",
        valueLabel: "400 Robux (5 USD)",
        titleAr: "بطاقة روبلوكس 400 روبوكس",
        description: "كود شحن فوري لحساب Roblox",
        priceEgp: 180,
        group: "small",
      },
      {
        id: "rbx-800",
        valueLabel: "800 Robux (10 USD)",
        titleAr: "بطاقة روبلوكس 800 روبوكس",
        description: "كود شحن فوري لحساب Roblox",
        priceEgp: 350,
        group: "popular",
        isPopular: true,
      },
      {
        id: "rbx-2000",
        valueLabel: "2,000 Robux (25 USD)",
        titleAr: "بطاقة روبلوكس 2,000 روبوكس",
        description: "كود شحن فوري لحساب Roblox",
        priceEgp: 850,
        group: "popular",
      },
      {
        id: "rbx-4500",
        valueLabel: "4,500 Robux (50 USD)",
        titleAr: "بطاقة روبلوكس 4,500 روبوكس",
        description: "كود شحن فوري لحساب Roblox",
        priceEgp: 1680,
        group: "large",
      },
    ],
  },
  {
    id: "razer-gold",
    nameAr: "رازر جولد",
    nameEn: "Razer Gold",
    titleDisplay: "رازر جولد (Razer Gold Global)",
    category: "gaming",
    searchKeywords: "رازر جولد razer gold",
    description:
      "شحن المحفظة العالمية لأكثر من 42,000 لعبة ومحتوى رقمي وحزم الألعاب الأكثر شعبية.",
    startingPriceEgp: 170,
    badgeText: "عملة الألعاب العالمية 🪙",
    badgeTone: "gold",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuCtFbxUVJobq97WgBH55scX8T_ROmajRa1K9V2j76KFEvEyVF35oMiPeuQIhFv6h_uAIf78AidA-M2yK1bdVR7gL6tVk-O6mTrdHnGaTZVl6TUJvW_l3fka4vWgtcBSR2L4dKxNG_m2voLn7MDseDduc9djOZ6drIySUOZCETXZPl3d4lGcQkEKZcMef6zyObbeiahLe-AATo7JCvgx5nt0tx2y2mEvBdAEt0R_6paZ",
    denominations: [
      {
        id: "rz-5",
        valueLabel: "5 USD",
        titleAr: "رازر جولد 5 دولار",
        description: "كود PIN عالمي معتمد لمحفظة Razer Gold",
        priceEgp: 170,
        group: "small",
      },
      {
        id: "rz-10",
        valueLabel: "10 USD",
        titleAr: "رازر جولد 10 دولار",
        description: "كود PIN عالمي معتمد لمحفظة Razer Gold",
        priceEgp: 340,
        group: "popular",
        isPopular: true,
      },
      {
        id: "rz-20",
        valueLabel: "20 USD",
        titleAr: "رازر جولد 20 دولار",
        description: "كود PIN عالمي معتمد لمحفظة Razer Gold",
        priceEgp: 675,
        group: "popular",
      },
      {
        id: "rz-50",
        valueLabel: "50 USD",
        titleAr: "رازر جولد 50 دولار",
        description: "كود PIN عالمي معتمد لمحفظة Razer Gold",
        priceEgp: 1680,
        group: "large",
      },
    ],
  },
  {
    id: "xbox",
    nameAr: "إكس بوكس",
    nameEn: "Xbox & Game Pass",
    titleDisplay: "إكس بوكس (Xbox & Game Pass)",
    category: "gaming",
    searchKeywords: "إكس بوكس جيم باس xbox game pass live",
    description:
      "بطاقات شحن رصيد Xbox واشتراكات Game Pass Ultimate للوصول لمئات الألعاب على الكونسول والحاسوب.",
    startingPriceEgp: 290,
    badgeText: "مايكروسوفت 🎮",
    badgeTone: "mint",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuC9vNnfNfcSV1K6dQ10s-rAZDsm0p2WHs4r2mHjZE9tUg06N-2seD_itILZg_BcoPiBj-K772r_mwwySjictF-SO80UgcEECQYipGmsgbEPdPqRAAKaqzToLpBsyPS3gt1eY9uiDYOHfvxmVMBXh5BMPdNGmGXmKvpneyZhr3bj8J5xvFKfSAr0XWPHS-ZRExLHQFxEWfGRf0Ez9wrQot3jWNfGSJ0vm_lcJwKmdqzS",
    denominations: [
      {
        id: "xb-gp-1m",
        valueLabel: "Game Pass 1 Month",
        titleAr: "اشتراك Xbox Game Pass شهر",
        description: "وصول لمئات الألعاب على Xbox و PC",
        priceEgp: 290,
        group: "popular",
        isPopular: true,
      },
      {
        id: "xb-15",
        valueLabel: "15 USD",
        titleAr: "بطاقة رصيد Xbox 15 دولار",
        description: "كود رصيد مايكروسوفت الرسمي",
        priceEgp: 495,
        group: "small",
      },
      {
        id: "xb-25",
        valueLabel: "25 USD",
        titleAr: "بطاقة رصيد Xbox 25 دولار",
        description: "كود رصيد مايكروسوفت الرسمي",
        priceEgp: 830,
        group: "popular",
      },
      {
        id: "xb-50",
        valueLabel: "50 USD",
        titleAr: "بطاقة رصيد Xbox 50 دولار",
        description: "كود رصيد مايكروسوفت الرسمي",
        priceEgp: 1650,
        group: "large",
      },
    ],
  },
  {
    id: "soulchill",
    nameAr: "سول تشيل",
    nameEn: "SoulChill",
    titleDisplay: "سول تشيل (SoulChill Coins)",
    category: "entertainment",
    searchKeywords: "سول تشيل soulchill coins كوينز ماسات",
    description:
      "شحن كوينز وماسات تطبيق سول تشيل للغرف الصوتية ودعم صانعي المحتوى وإرسال الهدايا الافتراضية.",
    startingPriceEgp: 65,
    badgeText: "دردشة صوتية 💎",
    badgeTone: "purple",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAvhCZzBV8LYRb0MZPEwxiBLnzzI5WFHPPIXW8r3Yt9_K3EXfx4iT89MBhCK5rHEbwapxnA4Jn5ewaSDTbd4M06SgCVHJL5qb-PWFt51CSWK--YinnhgWqs_bUfdcx2WbcjDboOpYcBf0wSP7CPXnRFxtvr32CbPyv5-FK-Dh8UDJRjeEGBjoxSy_aJ4Gbe0ocQHDNL2hbLXMaP0G3pJu6uhm8c3wrAVsnW1I9Vz9pE",
    denominations: [
      {
        id: "sc-300",
        valueLabel: "300 Coins",
        titleAr: "قسيمة سول تشيل 300 كوينز",
        description: "كود شحن كرستالات سول تشيل الفوري",
        priceEgp: 65,
        group: "small",
      },
      {
        id: "sc-1200",
        valueLabel: "1,200 Coins",
        titleAr: "قسيمة سول تشيل 1,200 كوينز",
        description: "كود شحن كرستالات سول تشيل الفوري",
        priceEgp: 245,
        group: "popular",
        isPopular: true,
      },
      {
        id: "sc-3500",
        valueLabel: "3,500 Coins",
        titleAr: "قسيمة سول تشيل 3,500 كوينز",
        description: "كود شحن كرستالات سول تشيل الفوري",
        priceEgp: 690,
        group: "popular",
      },
      {
        id: "sc-10000",
        valueLabel: "10,000 Coins",
        titleAr: "قسيمة سول تشيل 10,000 كوينز",
        description: "كود شحن كرستالات سول تشيل الفوري",
        priceEgp: 1950,
        group: "large",
      },
    ],
  },
  {
    id: "unipin",
    nameAr: "يوني بن",
    nameEn: "UniPin",
    titleDisplay: "يوني بن (UniPin Credits)",
    category: "payments",
    searchKeywords: "يوني بن unipin credits قسائم",
    description:
      "قسائم شحن يوني بن المعتمدة لكبرى ألعاب الهاتف والحاسوب مثل Free Fire و Mobile Legends.",
    startingPriceEgp: 95,
    badgeText: "رصيد ألعاب فوري 💳",
    badgeTone: "neutral",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAjk69KbVVuVUU0npY0pOAaKaNvLdm5PCLG9jYdnPzvFQ5nRR4dZRrCvbD7slB-gRl5ahPxR9sO8dNOFC5cdm5NRRDO4hohZ0J5BeaghYmUp3ZGj1E3uks2SPTRH-5lToWj8HS1Eqnt4vn8IMOXejPV807rQ2yU2Ac3JWgKjeD-5vRq-UKFn7IocYpViqcpH6n1o-cJEvfddWO24_rt-v1LNQJCU5hEwpM7j-4Mw4A8",
    denominations: [
      {
        id: "up-100",
        valueLabel: "100 UniPin Credits",
        titleAr: "قسيمة يوني بن 100 رصيد",
        description: "كود قسيمة UniPin الفوري",
        priceEgp: 95,
        group: "small",
      },
      {
        id: "up-300",
        valueLabel: "300 UniPin Credits",
        titleAr: "قسيمة يوني بن 300 رصيد",
        description: "كود قسيمة UniPin الفوري",
        priceEgp: 275,
        group: "popular",
        isPopular: true,
      },
      {
        id: "up-500",
        valueLabel: "500 UniPin Credits",
        titleAr: "قسيمة يوني بن 500 رصيد",
        description: "كود قسيمة UniPin الفوري",
        priceEgp: 450,
        group: "popular",
      },
      {
        id: "up-1000",
        valueLabel: "1,000 UniPin Credits",
        titleAr: "قسيمة يوني بن 1,000 رصيد",
        description: "كود قسيمة UniPin الفوري",
        priceEgp: 890,
        group: "large",
      },
    ],
  },
  {
    id: "iptv",
    nameAr: "اشتراكات IPTV",
    nameEn: "IPTV",
    titleDisplay: "اشتراكات IPTV الرقمية",
    category: "entertainment",
    searchKeywords: "اشتراكات iptv سيرفر بث قنوات",
    description:
      "سيرفرات IPTV ممتازة وثابتة للبث المباشر والقنوات الرياضية والأفلام بدون تقطيع وبجودات متعددة.",
    startingPriceEgp: 120,
    badgeText: "بث مباشر وبطولات 📺",
    badgeTone: "purple",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDV-7ZrKkGbYewJ5jhDrrJt8iYkb6d1yn7nnnhZv6aYhdKJGaPuL_iXeSRX2_xxr6zhpbnCHAGYN4GvWKL0_Lr6fgiSOiddPghnkyzcCjltMx5TVBIutHXM5dT-RinuOYaQ8t5EXGOt-6jhQiWeBzFAFvkG8DhcTpDYLjDhktiIK8t9m51hSGr-gwRoMXYYqDDxcPLFoWDZJdbq338C978CCQwNe1ZA-c2Gp0wj7g8e",
    denominations: [
      {
        id: "iptv-1m",
        valueLabel: "1 Month VIP",
        titleAr: "اشتراك IPTV شهر واحد",
        description: "كود تفعيل فوري يدعم جميع الشاشات والأجهزة",
        priceEgp: 120,
        group: "small",
      },
      {
        id: "iptv-3m",
        valueLabel: "3 Months VIP",
        titleAr: "اشتراك IPTV 3 شهور",
        description: "كود تفعيل فوري بثابت عالي 4K",
        priceEgp: 290,
        group: "popular",
        isPopular: true,
      },
      {
        id: "iptv-6m",
        valueLabel: "6 Months VIP",
        titleAr: "اشتراك IPTV 6 شهور",
        description: "كود تفعيل نصف سنوي شامل مكتبة الأفلام",
        priceEgp: 490,
        group: "popular",
      },
      {
        id: "iptv-12m",
        valueLabel: "12 Months VIP",
        titleAr: "اشتراك IPTV سنة كاملة",
        description: "أفضل توفير للاشتراك السنوي الكامل",
        priceEgp: 790,
        group: "large",
      },
    ],
  },
  {
    id: "spotify",
    nameAr: "سبوتيفاي",
    nameEn: "Spotify Premium",
    titleDisplay: "سبوتيفاي (Spotify Premium)",
    category: "entertainment",
    searchKeywords: "سبوتيفاي spotify music اشتراك اغاني",
    description:
      "اشتراكات سبوتيفاي بريميوم للاستماع بدون إنترنت وبأعلى جودة صوتية بدون إعلانات.",
    startingPriceEgp: 85,
    badgeText: "موسيقى بدون إعلانات 🎵",
    badgeTone: "mint",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuA1eI5rQs8BPxgY_e7XrV634kQLeYGbzp00oY5aQFlsxriv8d5w3e_jZKWqv7L8Zkru2uDebnyDc2aSCq473a7a4QVRC_9vzdUmCaXZeiOOKSfjU50KRX90MMOqy-6qdLCRI0b7z23vB3SgtTJkV5VvhYMR1bhs0jGQ9eJQZfaPyW5UHEW8iIcCMOxwyRBMzUV4Zlc43YVtRnH-Gc5znZkcyoZ_MWTWGGEOrwarqW6I",
    denominations: [
      {
        id: "sp-1m",
        valueLabel: "1 Month",
        titleAr: "سبوتيفاي بريميوم شهر واحد",
        description: "كود تفعيل اشتراك Spotify Individual",
        priceEgp: 85,
        group: "small",
      },
      {
        id: "sp-3m",
        valueLabel: "3 Months",
        titleAr: "سبوتيفاي بريميوم 3 شهور",
        description: "كود تفعيل اشتراك Spotify Individual",
        priceEgp: 240,
        group: "popular",
        isPopular: true,
      },
      {
        id: "sp-6m",
        valueLabel: "6 Months",
        titleAr: "سبوتيفاي بريميوم 6 شهور",
        description: "كود تفعيل اشتراك Spotify Individual",
        priceEgp: 460,
        group: "large",
      },
    ],
  },
  {
    id: "amazon",
    nameAr: "أمازون",
    nameEn: "Amazon Gift Cards",
    titleDisplay: "أمازون (Amazon Gift Cards)",
    category: "store",
    searchKeywords: "امازون amazon gift card تسوق",
    description:
      "قسائم تسوق متجر أمازون بمختلف العملات والمتاجر (أمريكي، إماراتي، سعودي، ألماني).",
    startingPriceEgp: 140,
    badgeText: "تسوق عالمي 📦",
    badgeTone: "gold",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuB0ovLlwndnHXTQLVHXt1wk33OjXnxep6wSRWhtEagCKkLN00aHdXV5c6LdkY1MqXfv9dP6MdNCZNI6mLpX2vA6-DAR_0Rmk97fPeuayr220oclPefWMDRn_MP-nbd8Nrf58fgK3hGh6wFf2lNvv-aMGaatO35gwefi8nrP5Dg5n61EGcoLiXznpwR6Lx8PdLVDwlzNl-bYjEzj3ogATuXuGLSrHojO6ktsKMQ9zLiL",
    denominations: [
      {
        id: "amz-5",
        valueLabel: "5 USD",
        titleAr: "بطاقة أمازون 5 دولار",
        description: "قسيمة تسوق Amazon US الرسمية",
        priceEgp: 140,
        group: "small",
      },
      {
        id: "amz-10",
        valueLabel: "10 USD",
        titleAr: "بطاقة أمازون 10 دولار",
        description: "قسيمة تسوق Amazon US الرسمية",
        priceEgp: 335,
        group: "popular",
        isPopular: true,
      },
      {
        id: "amz-25",
        valueLabel: "25 USD",
        titleAr: "بطاقة أمازون 25 دولار",
        description: "قسيمة تسوق Amazon US الرسمية",
        priceEgp: 835,
        group: "popular",
      },
      {
        id: "amz-50",
        valueLabel: "50 USD",
        titleAr: "بطاقة أمازون 50 دولار",
        description: "قسيمة تسوق Amazon US الرسمية",
        priceEgp: 1660,
        group: "large",
      },
    ],
  },
];

interface PurchaseState {
  product: DigitalCardProduct;
  denomination: CardDenomination;
}

interface SuccessOrderSummary {
  productName: string;
  denominationLabel: string;
  quantity: number;
  totalPriceEgp: number;
  email: string;
}

function mapApiProductToDigitalCard(
  product: PublicStoreProduct
): DigitalCardProduct {
  const packages = Array.isArray(product.packages) ? product.packages : [];
  const basePrice =
    product.singlePrice?.sellPrice ??
    packages[0]?.sellPrice ??
    product.sellPrice ??
    0;
  const resolvedImg =
    resolveStoreAssetUrl(product.banner) || resolveStoreAssetUrl(product.logo);

  return {
    id: product.id,
    nameAr: product.name,
    nameEn: product.nameEn || "",
    titleDisplay: product.nameEn
      ? `${product.name} (${product.nameEn})`
      : product.name,
    category: "store",
    searchKeywords: `${product.name} ${product.nameEn || ""}`,
    description: product.description || "بطاقة رقمية معتمدة بتسليم فوري",
    startingPriceEgp: Number(basePrice),
    badgeText: product.fulfillment === "auto" ? "تسليم فوري" : "معتمد",
    badgeTone: product.fulfillment === "auto" ? "mint" : "gold",
    isFeatured: product.monthlySalesCount > 0,
    imageUrl: resolvedImg,
    denominations:
      packages.length > 0
        ? packages.map((pkg, idx) => ({
            id: pkg.id,
            valueLabel: pkg.amount || pkg.name,
            titleAr: pkg.name,
            description: pkg.bonus ? `مكافأة: ${pkg.bonus}` : product.name,
            priceEgp: Number(pkg.sellPrice ?? basePrice),
            group: idx === 0 ? "small" : idx <= 2 ? "popular" : "large",
            isPopular: idx === 1,
          }))
        : [
            {
              id: `${product.id}-default`,
              valueLabel: `${Number(basePrice)} ${product.currency || "EGP"}`,
              titleAr: product.name,
              description: product.description || "فئة قياسية",
              priceEgp: Number(basePrice),
              group: "popular",
              isPopular: true,
            },
          ],
  };
}

export default function DigitalCardsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] =
    useState<DigitalCardCategory>("all");
  const [catalogTick, setCatalogTick] = useState(0);

  useEffect(() => {
    const sync = () => setCatalogTick((v) => v + 1);
    sync();
    window.addEventListener("rokn-store-catalog-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("rokn-store-catalog-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Selected Card for Multi-Denomination View (staying on the same page)
  const [selectedProduct, setSelectedProduct] =
    useState<DigitalCardProduct | null>(null);
  const [tierFilter, setTierFilter] = useState<TierFilterGroup>("all");
  const [tierSearch, setTierSearch] = useState("");

  // Purchase Modal State (Quantity 1..100)
  const [purchaseModal, setPurchaseModal] = useState<PurchaseState | null>(
    null
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [quantityInput, setQuantityInput] = useState<string>("1");
  const [quantityNotice, setQuantityNotice] = useState<string | null>(null);

  // Success Confirmation Dialog State (No fake codes shown)
  const [successDialog, setSuccessDialog] =
    useState<SuccessOrderSummary | null>(null);

  const { data: sections } = useStorefrontSections();
  const matchedSectionId = useMemo(() => {
    const found = sections?.find(
      (s) =>
        s.name.includes("بطاق") ||
        s.name.toLowerCase().includes("card") ||
        s.name.toLowerCase().includes("gift")
    );
    return found?.id;
  }, [sections]);

  const productsQuery = useInfiniteStoreProducts(matchedSectionId);
  const searchState = useDebouncedProductSearch(searchQuery, matchedSectionId);
  const sentinelRef = useIntersectionLoadMore({
    hasNextPage: Boolean(productsQuery.hasNextPage) && !searchState.isSearchActive,
    isFetchingNextPage: productsQuery.isFetchingNextPage,
    fetchNextPage: productsQuery.fetchNextPage,
  });

  const apiCards = useMemo(() => {
    const rawItems = searchState.isSearchActive
      ? (searchState.data ?? [])
      : (productsQuery.data?.pages.flatMap((p) => p.items) ?? []);
    return rawItems.map(mapApiProductToDigitalCard);
  }, [searchState.isSearchActive, searchState.data, productsQuery.data]);

  const isCatalogLoading = searchState.isSearchActive
    ? searchState.isLoading
    : productsQuery.isLoading;

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return apiCards.filter((card) => {
      const matchesCat =
        activeCategory === "all" || card.category === activeCategory;
      const matchesQuery =
        searchState.isSearchActive ||
        !query ||
        card.titleDisplay.toLowerCase().includes(query) ||
        card.description.toLowerCase().includes(query) ||
        card.searchKeywords.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });
  }, [apiCards, searchQuery, activeCategory, searchState.isSearchActive]);

  const filteredDenominations = useMemo(() => {
    if (!selectedProduct) return [];
    const query = tierSearch.trim().toLowerCase();
    return selectedProduct.denominations.filter((denom) => {
      const matchesGroup = tierFilter === "all" || denom.group === tierFilter;
      const matchesQuery =
        !query ||
        denom.valueLabel.toLowerCase().includes(query) ||
        denom.titleAr.toLowerCase().includes(query);
      return matchesGroup && matchesQuery;
    });
  }, [selectedProduct, tierFilter, tierSearch]);

  const handleOpenProduct = (product: DigitalCardProduct) => {
    if (!isStoreProductAvailable(product.id, "digital-cards")) {
      return;
    }
    setSelectedProduct(product);
    setTierFilter("all");
    setTierSearch("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenPurchaseModal = (
    product: DigitalCardProduct,
    denomination: CardDenomination
  ) => {
    setPurchaseModal({ product, denomination });
    setQuantity(1);
    setQuantityInput("1");
    setQuantityNotice(null);
  };

  const updateClampedQuantity = (nextVal: number) => {
    if (nextVal < 1) {
      setQuantity(1);
      setQuantityInput("1");
      setQuantityNotice("الحد الأدنى للكمية هو 1 بطاقة.");
      return;
    }
    if (nextVal > 100) {
      setQuantity(100);
      setQuantityInput("100");
      setQuantityNotice("الحد الأقصى للكمية في الطلب الواحد هو 100 بطاقة.");
      return;
    }
    setQuantity(nextVal);
    setQuantityInput(String(nextVal));
    setQuantityNotice(null);
  };

  const handleDirectQuantityChange = (raw: string) => {
    const digitsOnly = raw.replace(/[^0-9]/g, "");
    if (digitsOnly === "") {
      setQuantityInput("");
      setQuantity(1);
      setQuantityNotice("الحد الأدنى للكمية هو 1 بطاقة.");
      return;
    }
    const parsed = parseInt(digitsOnly, 10);
    if (parsed < 1) {
      updateClampedQuantity(1);
    } else if (parsed > 100) {
      updateClampedQuantity(100);
    } else {
      setQuantity(parsed);
      setQuantityInput(String(parsed));
      setQuantityNotice(null);
    }
  };

  const handleConfirmOrder = () => {
    if (!purchaseModal) return;
    const finalQty = Math.min(100, Math.max(1, quantity));
    const totalPriceEgp = purchaseModal.denomination.priceEgp * finalQty;

    // TODO(BACKEND): Call `ordersService.createDigitalCardOrder({ productId, denominationId, quantity: finalQty })`
    setSuccessDialog({
      productName: purchaseModal.product.titleDisplay,
      denominationLabel: purchaseModal.denomination.valueLabel,
      quantity: finalQty,
      totalPriceEgp,
      email: DEMO_USER.email,
    });
    setPurchaseModal(null);
  };

  return (
    <UserPageLayout showAnnouncementBar={false}>
      {/* =====================================================================
          VIEW A: SELECTED CARD DENOMINATIONS VIEW (In-Page)
         ===================================================================== */}
      {selectedProduct ? (
        <>
          {/* Breadcrumb & Return Row */}
          <div className="flex flex-wrap items-center justify-between gap-space-sm">
            <nav className="flex items-center gap-space-xs font-label-md text-label-md text-on-surface-variant">
              <Link
                href={USER_ROUTES.homeUser}
                className="hover:text-primary transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[16px]">
                  home
                </span>
                <span>الرئيسية</span>
              </Link>
              <span className="opacity-40">/</span>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="hover:text-primary transition-colors cursor-pointer"
              >
                البطاقات الرقمية
              </button>
              <span className="opacity-40">/</span>
              <span className="text-primary font-bold">
                {selectedProduct.titleDisplay}
              </span>
            </nav>

            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-bright text-primary font-label-lg text-label-lg font-bold transition-colors cursor-pointer"
            >
              <span>العودة إلى قائمة البطاقات الرقمية</span>
              <span className="material-symbols-outlined text-[18px]">
                arrow_back
              </span>
            </button>
          </div>

          {/* Product Hero Banner */}
          <section className="relative w-full rounded-2xl overflow-hidden bg-surface-container-high shadow-2xl border border-secondary-container/30">
            <div
              className="absolute inset-0 bg-cover bg-center mix-blend-luminosity opacity-35"
              style={{ backgroundImage: `url('${selectedProduct.imageUrl}')` }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/85 to-surface/40" />

            <div className="relative z-10 p-space-lg md:p-space-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-space-lg">
              <div className="flex flex-col gap-space-sm max-w-2xl">
                <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-tertiary-container/20 text-tertiary font-label-md text-label-md">
                  <span className="material-symbols-outlined text-[16px] text-tertiary">
                    bolt
                  </span>
                  <span>تسليم رقمي فوري 100% (Instant Digital Code)</span>
                </div>

                <h1 className="font-headline-lg md:font-headline-xl text-2xl md:text-4xl text-on-surface font-extrabold tracking-tight">
                  بطاقات {selectedProduct.nameAr}{" "}
                  <span className="text-primary-container">
                    ({selectedProduct.nameEn})
                  </span>
                </h1>

                <p className="font-body-lg text-body-md md:text-body-lg text-on-surface-variant leading-relaxed">
                  {selectedProduct.description}
                </p>

                <div className="flex flex-wrap gap-2 pt-space-xs">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container font-label-md text-label-md text-on-surface">
                    <span className="text-primary-container font-bold">⚡</span>
                    <span>تسليم فوري في ثوانٍ</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container font-label-md text-label-md text-on-surface">
                    <span className="text-tertiary font-bold">🛡️</span>
                    <span>كود رسمي ومضمون 100%</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container font-label-md text-label-md text-on-surface">
                    <span className="text-primary-fixed-dim font-bold">💎</span>
                    <span>أسعار منافسة وفئات متعددة</span>
                  </div>
                </div>
              </div>

              <div className="hidden lg:flex flex-col items-center gap-2 bg-surface-container-highest/60 backdrop-blur-xl p-5 rounded-2xl shadow-xl min-w-[220px] border border-secondary-container/30">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border border-primary-container/40 bg-surface-container-lowest">
                  <Image
                    src={selectedProduct.imageUrl}
                    alt={selectedProduct.titleDisplay}
                    width={64}
                    height={64}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="text-center">
                  <div className="font-headline-md text-base text-on-surface font-extrabold">
                    المتجر المعتمد
                  </div>
                  <div className="font-label-sm text-label-sm text-on-surface-variant">
                    أكواد رسمية مشحونة فورياً
                  </div>
                </div>
                <div className="w-full flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm pt-2 border-t border-secondary-container/30">
                  <span>متوسط الإرسال:</span>
                  <span className="text-tertiary font-bold">~ 8 ثوانٍ</span>
                </div>
              </div>
            </div>
          </section>

          {/* Filter & Search Bar for Denominations */}
          <section className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-space-md">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              {(
                [
                  {
                    id: "all",
                    label: `جميع الفئات (${selectedProduct.denominations.length})`,
                  },
                  { id: "small", label: "الفئات الصغيرة" },
                  { id: "popular", label: "الفئات الأكثر طلباً 🔥" },
                  { id: "large", label: "الباقات الكبرى" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTierFilter(tab.id)}
                  className={`px-4 py-2 rounded-xl font-label-lg text-label-lg transition-all whitespace-nowrap cursor-pointer ${
                    tierFilter === tab.id
                      ? "bg-primary-container text-on-primary-container font-bold shadow-md"
                      : "bg-surface-container text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-80">
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">
                search
              </span>
              <input
                type="text"
                value={tierSearch}
                onChange={(e) => setTierSearch(e.target.value)}
                placeholder="ابحث عن فئة (مثال: 5 USD, 10, 50)..."
                className="w-full bg-surface-container-high rounded-xl pr-10 pl-4 py-2.5 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary-container transition-all"
              />
            </div>
          </section>

          {/* Denominations Grid */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
            {filteredDenominations.map((denom) => (
              <div
                key={denom.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenPurchaseModal(selectedProduct, denom)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpenPurchaseModal(selectedProduct, denom);
                  }
                }}
                className={`group relative bg-surface-container-low rounded-2xl p-space-md flex flex-col justify-between shadow-xl transition-all duration-300 hover:-translate-y-1.5 cursor-pointer border ${
                  denom.isPopular
                    ? "border-primary-container/60 ring-1 ring-primary-container/40"
                    : "border-secondary-container/30 hover:border-primary-container/40"
                }`}
              >
                <div className="flex flex-col gap-space-sm">
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm font-bold ${
                        denom.isPopular
                          ? "bg-primary-container/20 text-primary-container"
                          : "bg-secondary-container text-on-secondary-container"
                      }`}
                    >
                      {denom.badgeText ?? "فئة معتمدة ⚡"}
                    </span>
                    <span className="material-symbols-outlined text-primary-container/60 group-hover:text-primary-container transition-colors text-[22px]">
                      confirmation_number
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between mt-1">
                    <div
                      dir="ltr"
                      className="font-headline-lg md:font-headline-xl text-2xl md:text-3xl text-primary font-extrabold tracking-tight"
                    >
                      {denom.valueLabel}
                    </div>
                    <div className="w-10 h-10 rounded-xl overflow-hidden border border-secondary-container/40 bg-surface-container shrink-0">
                      <Image
                        src={selectedProduct.imageUrl}
                        alt={denom.titleAr}
                        width={40}
                        height={40}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  <div>
                    <h2 className="font-headline-md text-base md:text-lg text-on-surface font-bold group-hover:text-primary transition-colors">
                      {denom.titleAr}
                    </h2>
                    <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                      {denom.description}
                    </p>
                  </div>
                </div>

                <div className="pt-space-md mt-space-sm flex flex-col gap-space-sm border-t border-secondary-container/25">
                  <div className="flex items-baseline justify-between">
                    <span className="font-label-md text-label-md text-on-surface-variant">
                      السعر النهائي:
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="font-headline-md text-xl font-extrabold text-primary-container">
                        {denom.priceEgp.toLocaleString("en-US")}
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface">
                        ج.م
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`w-full py-2.5 px-4 rounded-xl font-label-lg text-label-lg font-bold transition-all flex items-center justify-center gap-1 shadow-md cursor-pointer ${
                      denom.isPopular
                        ? "bg-primary-container text-on-primary-container shadow-[0_0_20px_rgba(255,196,0,0.3)]"
                        : "bg-surface-container-highest text-on-surface group-hover:bg-primary-container group-hover:text-on-primary-container"
                    }`}
                  >
                    <span>شراء الفئة الآن ⚡</span>
                  </button>
                </div>
              </div>
            ))}
          </section>

          {/* Region Compatibility Warning (if applicable) */}
          {selectedProduct.regionNotice && (
            <div className="rounded-2xl bg-error-container/20 border border-error/30 p-4 flex items-start gap-3">
              <span className="material-symbols-outlined text-error text-[24px] shrink-0 mt-0.5">
                warning
              </span>
              <div>
                <h3 className="font-headline-md text-sm font-bold text-on-surface">
                  تنبيه هام قبل الشراء (توافق الدولة والمنطقة)
                </h3>
                <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                  {selectedProduct.regionNotice}
                </p>
              </div>
            </div>
          )}

          {/* 3-Step Usage Instructions */}
          <section className="bg-surface-container rounded-2xl p-space-lg shadow-xl border border-secondary-container/25">
            <div className="text-center mb-space-md">
              <span className="font-label-md text-label-md text-primary-container font-bold">
                خطوات سريعة وبسيطة
              </span>
              <h3 className="font-headline-md text-headline-md text-on-surface font-extrabold mt-1">
                كيفية الشحن واستلام الكود في 3 خطوات
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
              <div className="bg-surface-container-high p-space-md rounded-xl space-y-1.5">
                <span className="text-xs font-extrabold text-primary-container">
                  01 • اختر الفئة المناسبة
                </span>
                <p className="text-xs text-on-surface-variant">
                  حدد قيمة البطاقة المتوافقة مع حسابك وميزانيتك من شبكة الفئات
                  أعلاه.
                </p>
              </div>
              <div className="bg-surface-container-high p-space-md rounded-xl space-y-1.5">
                <span className="text-xs font-extrabold text-tertiary">
                  02 • حدد الكمية وأكّد الطلب
                </span>
                <p className="text-xs text-on-surface-variant">
                  اختر العدد المطلوب من البطاقات (من 1 حتى 100) وراجع الإجمالي
                  تلقائياً.
                </p>
              </div>
              <div className="bg-surface-container-high p-space-md rounded-xl space-y-1.5">
                <span className="text-xs font-extrabold text-secondary">
                  03 • استلم الكود عبر بريدك الإلكتروني
                </span>
                <p className="text-xs text-on-surface-variant">
                  بمجرد تأكيد الطلب يتم إرسال أكواد التفعيل الأصلية إلى بريدك
                  الإلكتروني المسجل.
                </p>
              </div>
            </div>
          </section>
        </>
      ) : (
        /* =====================================================================
           VIEW B: DIGITAL CARDS CATALOG GRID (14 PRODUCTS)
           ===================================================================== */
        <>
          {/* 1. Top Breadcrumb & Live Stats Ribbon */}
          <div className="flex flex-wrap items-center justify-between gap-space-sm text-on-surface-variant font-label-md text-label-md">
            <nav className="flex items-center gap-2">
              <Link
                href={USER_ROUTES.homeUser}
                className="hover:text-primary-container transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[16px]">
                  home
                </span>
                <span>الرئيسية</span>
              </Link>
              <span className="text-outline-variant">/</span>
              <span className="text-primary font-bold">البطاقات الرقمية</span>
            </nav>

            <div className="flex items-center gap-2 bg-surface-container-high px-3 py-1 rounded-full text-on-surface border border-secondary-container/25">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary-container opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-tertiary" />
              </span>
              <span className="text-tertiary font-bold font-label-sm text-label-sm">
                متوسط وقت التسليم: 8 ثواني
              </span>
              <span className="text-outline-variant">•</span>
              <span className="text-on-surface-variant font-label-sm text-label-sm hidden sm:inline">
                أكواد رقمية معتمدة ورسمية 100%
              </span>
            </div>
          </div>

          {/* 2. Hero Header Visual & Trust Badges Strip */}
          <section className="relative w-full rounded-2xl bg-surface-container-low p-space-md sm:p-space-lg overflow-hidden shadow-xl border border-secondary-container/30">
            <div className="absolute -top-24 -left-20 w-80 h-80 rounded-full bg-secondary-container/20 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-col gap-space-md">
              <div className="flex flex-col gap-space-xs max-w-3xl">
                <div className="inline-flex items-center gap-2 self-start px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm">
                  <span className="material-symbols-outlined text-[15px]">
                    verified
                  </span>
                  <span>الموزع الرقمي المعتمد في الشرق الأوسط</span>
                </div>
                <h1 className="font-headline-lg sm:font-headline-xl text-2xl sm:text-4xl text-on-surface font-extrabold tracking-tight">
                  البطاقات الرقمية وقسائم الهدايا
                </h1>
                <p className="font-body-lg text-body-md sm:text-body-lg text-on-surface-variant leading-relaxed">
                  شحن فوري وتلقائي على مدار 24 ساعة لجميع البطاقات وقسائم
                  الألعاب والمتاجر العالمية بأفضل الأسعار الرسمية وأعلى سرعة
                  تسليم مباشرة في حسابك.
                </p>
              </div>

              {/* 3 Trust Badges */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-sm pt-space-xs">
                <div className="flex items-center gap-space-sm bg-surface-container p-3 rounded-xl shadow-sm border border-secondary-container/20">
                  <div className="w-10 h-10 rounded-lg bg-tertiary-container/20 text-tertiary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">
                      bolt
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-title-md text-title-md text-on-surface font-bold">
                      تسليم فوري وآلي
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      يصل الكود إلى بريدك الإلكتروني فوراً
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-space-sm bg-surface-container p-3 rounded-xl shadow-sm border border-secondary-container/20">
                  <div className="w-10 h-10 rounded-lg bg-primary-container/20 text-primary-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">
                      verified_user
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-title-md text-title-md text-on-surface font-bold">
                      +14 منصة وبطاقة معتمدة
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      شركاء رسميون وموزعون مباشرون
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-space-sm bg-surface-container p-3 rounded-xl shadow-sm border border-secondary-container/20">
                  <div className="w-10 h-10 rounded-lg bg-secondary-fixed/20 text-secondary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">
                      diamond
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-title-md text-title-md text-on-surface font-bold">
                      ضمان 100% كود أصلي
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      أكواد غير مفعلة ومحمية بضمان استرجاع
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Large Search & Category Filters Bar (Matching Games Page) */}
          <section className="w-full flex flex-col gap-space-md bg-surface-container p-4 md:p-5 rounded-2xl shadow-xl border border-secondary-container/25">
            <div className="relative w-full">
              <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-primary-container">
                <span className="material-symbols-outlined text-[24px]">
                  search
                </span>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن البطاقة أو المنصة التي تريد شراءها (مثل: Google Play, iTunes, PlayStation, Netflix...)"
                className="w-full bg-surface-container-high text-on-surface placeholder:text-on-surface-variant/60 font-body-lg text-body-md md:text-body-lg rounded-xl pr-12 pl-12 py-3.5 focus:outline-none focus:bg-surface-container-highest transition-colors shadow-inner"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="مسح البحث"
                  className="absolute inset-y-0 left-0 flex items-center pl-4 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    close
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-space-sm">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "all", label: "الكل" },
                    { id: "store", label: "بطاقات المتاجر (Store Cards)" },
                    { id: "gaming", label: "بطاقات الألعاب (Gaming Cards)" },
                    {
                      id: "entertainment",
                      label: "اشتراكات وترفيه (Subscriptions)",
                    },
                    { id: "payments", label: "بطاقات الدفع والخدمات" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`px-4 py-2 rounded-lg font-label-lg text-label-lg transition-all cursor-pointer ${
                      activeCategory === tab.id
                        ? "bg-primary-container text-on-primary-container font-bold shadow-md"
                        : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-on-surface-variant font-label-md text-label-md">
                <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
                <span>
                  عرض{" "}
                  <strong className="text-on-surface">
                    {filteredProducts.length}
                  </strong>{" "}
                  بطاقة رقمية متاحة
                </span>
              </div>
            </div>
          </section>

          {/* 4. Section Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-2 h-5 rounded-full bg-primary-container" />
              <h2 className="font-headline-md text-headline-md text-on-surface font-bold">
                قائمة البطاقات الرقمية المعتمدة
              </h2>
            </div>
            <span className="font-label-sm text-label-sm text-on-surface-variant bg-surface-container-low px-2.5 py-1 rounded-full">
              أسعار رسمية محدثة لحظياً
            </span>
          </div>

          {/* 5. Digital Cards Matrix (4 Desktop / 3 Tablet / 2 Mobile) */}
          {isCatalogLoading ? (
            <DigitalCardsGridSkeleton count={8} />
          ) : filteredProducts.length > 0 ? (
            <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter">
              {filteredProducts.map((card, index) => {
                const badgeClasses =
                  card.badgeTone === "gold"
                    ? "bg-primary-container text-on-primary-container"
                    : card.badgeTone === "mint"
                      ? "bg-tertiary-container/90 text-on-tertiary-container"
                      : card.badgeTone === "purple"
                        ? "bg-secondary-container text-on-secondary-container"
                        : card.badgeTone === "error"
                          ? "bg-error-container text-on-error-container"
                          : "bg-surface-container-highest text-on-surface";

                const isAvailable =
                  catalogTick > 0
                    ? isStoreProductAvailable(card.id, "digital-cards")
                    : true;

                return (
                  <div
                    key={card.id}
                    className={`group flex flex-col justify-between rounded-xl p-space-md shadow-lg transition-all relative overflow-hidden border ${
                      !isAvailable
                        ? "bg-surface-container-low/70 opacity-70 grayscale-[35%] border-surface-container-highest/40"
                        : card.isFeatured
                          ? "bg-surface-container-high border-primary-container/50 hover:-translate-y-1"
                          : "bg-surface-container border-secondary-container/25 hover:-translate-y-1"
                    }`}
                  >
                    {card.isFeatured && isAvailable && (
                      <div className="absolute top-0 right-0 left-0 h-1 bg-primary-container" />
                    )}

                    <div>
                      <div className="relative w-full h-40 sm:h-44 rounded-lg overflow-hidden mb-space-sm bg-surface-container-lowest flex items-center justify-center">
                        {card.imageUrl ? (
                          <Image
                            src={card.imageUrl}
                            alt={card.titleDisplay}
                            width={360}
                            height={176}
                            priority={index < 4}
                            className={`w-full h-full object-cover transition-transform duration-300 ${
                              isAvailable ? "group-hover:scale-105" : ""
                            }`}
                          />
                        ) : (
                          <span className="material-symbols-outlined text-[44px] text-primary-container">
                            credit_card
                          </span>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-surface-container via-transparent to-transparent" />
                        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 items-end">
                          <span
                            className={`font-label-sm text-label-sm px-2 py-0.5 rounded-full font-bold shadow-md ${badgeClasses}`}
                          >
                            {card.badgeText}
                          </span>
                          {card.secondaryBadgeText && (
                            <span className="bg-tertiary-container/90 text-on-tertiary-container font-label-sm text-label-sm px-2 py-0.5 rounded-full font-bold">
                              {card.secondaryBadgeText}
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="font-title-md text-sm md:text-title-md text-on-surface group-hover:text-primary transition-colors mb-1 font-bold truncate">
                        {card.titleDisplay}
                      </h3>
                      <p className="font-body-md text-body-md text-on-surface-variant line-clamp-2 mb-space-md">
                        {card.description}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 pt-2 bg-surface-container-highest/30 rounded-lg p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-label-sm text-label-sm text-on-surface-variant">
                          الأسعار تبدأ من
                        </span>
                        <span className="font-headline-md text-base md:text-headline-md text-primary-container font-extrabold">
                          {card.startingPriceEgp}{" "}
                          <span className="font-label-sm text-label-sm text-on-surface">
                            ج.م
                          </span>
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => handleOpenProduct(card)}
                        className={`w-full py-2.5 px-3 rounded-lg font-label-lg text-xs md:text-label-lg font-bold flex items-center justify-center gap-1.5 transition-colors shadow-md ${
                          !isAvailable
                            ? "bg-surface-container-highest text-on-surface-variant cursor-not-allowed opacity-80"
                            : "bg-primary-container text-on-primary-container hover:bg-primary cursor-pointer"
                        }`}
                      >
                        <span>
                          {isAvailable ? "عرض الفئات والأسعار" : "غير متاح"}
                        </span>
                        <span className="material-symbols-outlined text-[18px]">
                          {isAvailable ? "arrow_back" : "block"}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {!searchState.isSearchActive && (
              <LoadMoreTrigger
                sentinelRef={sentinelRef}
                hasNextPage={Boolean(productsQuery.hasNextPage)}
                isFetchingNextPage={productsQuery.isFetchingNextPage}
                onLoadMore={() => void productsQuery.fetchNextPage()}
              />
            )}
            </>
          ) : (
            /* Empty Search Result Fallback */
            <div className="flex flex-col items-center justify-center py-space-xl text-center bg-surface-container rounded-xl border border-secondary-container/25">
              <div className="w-16 h-16 rounded-full bg-surface-container-highest flex items-center justify-center text-primary-container mb-space-sm">
                <span className="material-symbols-outlined text-[32px]">
                  search_off
                </span>
              </div>
              <h3 className="font-headline-md text-headline-md text-on-surface mb-1">
                لم يتم العثور على بطاقة مطابقة
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant max-w-md mb-space-md">
                تأكد من كتابة الاسم بصيغة صحيحة أو تصفح الأقسام من الأزرار
                بالأعلى للوصول إلى طلبك فوراً.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setActiveCategory("all");
                }}
                className="px-5 py-2.5 rounded-lg bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold cursor-pointer"
              >
                إعادة ضبط البحث
              </button>
            </div>
          )}

          {/* 6. Bottom Features & Guarantees Section */}
          <section className="w-full mt-space-md">
            <div className="text-center max-w-2xl mx-auto mb-space-lg">
              <span className="font-label-md text-label-md text-primary-container font-bold">
                ضمانات ركن روقان ستور
              </span>
              <h2 className="font-headline-lg text-headline-lg text-on-surface font-extrabold mt-1">
                لماذا يفضل الآلاف شراء بطاقاتهم الرقمية منا؟
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
              <div className="flex flex-col bg-surface-container-low rounded-xl p-space-lg shadow-md border border-secondary-container/20 hover:bg-surface-container transition-colors">
                <div className="w-14 h-14 rounded-2xl bg-tertiary-container/20 text-tertiary flex items-center justify-center mb-space-md">
                  <span className="material-symbols-outlined text-[32px]">
                    bolt
                  </span>
                </div>
                <h3 className="font-headline-md text-headline-md text-on-surface mb-2 font-bold">
                  تسليم آلي فوري خلال ثوانٍ
                </h3>
                <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                  نظام الشحن والربط البرمجي لدينا آلي بالكامل 100%. بمجرد تأكيد
                  الطلب يتم إرسال الكود مباشرة إلى بريدك الإلكتروني المسجل.
                </p>
              </div>

              <div className="flex flex-col bg-surface-container-low rounded-xl p-space-lg shadow-md border border-secondary-container/20 hover:bg-surface-container transition-colors">
                <div className="w-14 h-14 rounded-2xl bg-primary-container/20 text-primary-container flex items-center justify-center mb-space-md">
                  <span className="material-symbols-outlined text-[32px]">
                    verified
                  </span>
                </div>
                <h3 className="font-headline-md text-headline-md text-on-surface mb-2 font-bold">
                  بطاقات رسمية وأكواد معتمدة 100%
                </h3>
                <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                  جميع البطاقات الرقمية صادرة مباشرة من الوكلاء والموزعين
                  الرسميين في مختلف دول العالم، صالحة وغير مستخدمة وتحظى بضمان
                  شامل.
                </p>
              </div>

              <div className="flex flex-col bg-surface-container-low rounded-xl p-space-lg shadow-md border border-secondary-container/20 hover:bg-surface-container transition-colors">
                <div className="w-14 h-14 rounded-2xl bg-secondary-container/40 text-secondary flex items-center justify-center mb-space-md">
                  <span className="material-symbols-outlined text-[32px]">
                    support_agent
                  </span>
                </div>
                <h3 className="font-headline-md text-headline-md text-on-surface mb-2 font-bold">
                  دعم فني متخصص 24/7
                </h3>
                <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                  فريق خدمة العملاء متواجد على مدار الساعة لمساعدتك في تفعيل
                  الأكواد والإجابة عن أي استفسار عبر الواتساب.
                </p>
              </div>
            </div>
          </section>
        </>
      )}

      {/* =====================================================================
          INTERACTIVE PURCHASE MODAL (Responsive Bottom Sheet on Mobile)
          Quantity Selector (1..100) + Live Total Calculation
         ===================================================================== */}
      {purchaseModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`شراء ${purchaseModal.product.titleDisplay}`}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setPurchaseModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full sm:max-w-[460px] rounded-t-3xl sm:rounded-3xl bg-surface-container border border-secondary-container/50 shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-5 md:p-6 flex flex-col gap-4 overflow-hidden max-h-[92vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-secondary-container/30">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl overflow-hidden border border-primary-container/40 bg-surface-container-lowest shrink-0 shadow-md">
                  <Image
                    src={purchaseModal.product.imageUrl}
                    alt={purchaseModal.product.titleDisplay}
                    width={48}
                    height={48}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-headline-md text-sm md:text-base font-extrabold text-on-surface truncate">
                      {purchaseModal.product.titleDisplay}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-secondary-container/60 text-secondary text-[10px] font-bold">
                      معتمد
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-tertiary mt-0.5">
                    الفئة المختارة:{" "}
                    <strong dir="ltr" className="text-primary-container">
                      {purchaseModal.denomination.valueLabel}
                    </strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPurchaseModal(null)}
                aria-label="إغلاق النافذة"
                className="w-9 h-9 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/30 text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[19px]">
                  close
                </span>
              </button>
            </div>

            {/* Selected Denomination Price Box */}
            <div className="rounded-2xl bg-surface-container-low border border-secondary-container/30 px-4 py-3 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-on-surface-variant block">
                  {purchaseModal.denomination.titleAr}
                </span>
                <strong
                  dir="ltr"
                  className="font-headline-md text-sm font-bold text-on-surface"
                >
                  {purchaseModal.denomination.valueLabel}
                </strong>
              </div>
              <div className="text-left">
                <span className="text-[10px] text-on-surface-variant block">
                  سعر البطاقة الواحدة
                </span>
                <strong className="font-headline-md text-base font-extrabold text-primary-container">
                  {purchaseModal.denomination.priceEgp.toLocaleString("en-US")}{" "}
                  ج.م
                </strong>
              </div>
            </div>

            {/* Interactive Quantity Selector (1 to 100) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-bold text-on-surface">
                  اختر الكمية المطلوبة
                </span>
                <span className="text-[11px] text-on-surface-variant">
                  الحد المسموح: 1 إلى 100
                </span>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 p-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => updateClampedQuantity(quantity - 1)}
                  disabled={quantity <= 1}
                  aria-label="إنقاص الكمية"
                  className="w-11 h-11 rounded-xl bg-surface-container-high hover:bg-surface-bright disabled:opacity-40 disabled:cursor-not-allowed text-on-surface font-bold flex items-center justify-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    remove
                  </span>
                </button>

                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="الكمية"
                  value={quantityInput}
                  onChange={(e) => handleDirectQuantityChange(e.target.value)}
                  onBlur={() => {
                    if (!quantityInput) updateClampedQuantity(1);
                  }}
                  className="w-24 text-center bg-transparent font-headline-md text-xl font-extrabold text-primary-container focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => updateClampedQuantity(quantity + 1)}
                  disabled={quantity >= 100}
                  aria-label="زيادة الكمية"
                  className="w-11 h-11 rounded-xl bg-surface-container-high hover:bg-surface-bright disabled:opacity-40 disabled:cursor-not-allowed text-on-surface font-bold flex items-center justify-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    add
                  </span>
                </button>
              </div>

              {quantityNotice && (
                <p className="text-[11px] text-amber-400 font-semibold px-1">
                  {quantityNotice}
                </p>
              )}
            </div>

            {/* Order Summary */}
            <div className="rounded-2xl bg-surface-container-low border border-secondary-container/30 p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 text-primary-container font-bold pb-1.5 border-b border-secondary-container/25">
                <span className="material-symbols-outlined text-[15px]">
                  receipt_long
                </span>
                <span>ملخص إجمالي الطلب</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">البطاقة والفئة:</span>
                <span className="font-bold text-on-surface">
                  {purchaseModal.product.nameAr} —{" "}
                  <span dir="ltr">{purchaseModal.denomination.valueLabel}</span>
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">الكمية:</span>
                <span className="font-bold text-on-surface">
                  {quantity} بطاقة
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-secondary-container/25">
                <span className="font-bold text-on-surface">الإجمالي النهائي:</span>
                <span className="font-headline-md text-base font-extrabold text-primary-container">
                  {(
                    purchaseModal.denomination.priceEgp * quantity
                  ).toLocaleString("en-US")}{" "}
                  ج.م
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="grid grid-cols-12 gap-3 pt-1">
              <button
                type="button"
                onClick={handleConfirmOrder}
                className="col-span-8 py-3.5 rounded-2xl bg-gradient-to-r from-primary-container via-amber-400 to-primary text-surface-container-lowest font-headline-md text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_4px_25px_rgba(255,196,0,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">
                  shopping_cart_checkout
                </span>
                <span>طلب الآن</span>
              </button>

              <button
                type="button"
                onClick={() => setPurchaseModal(null)}
                className="col-span-4 py-3.5 rounded-2xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/40 text-on-surface-variant hover:text-on-surface font-headline-md text-xs md:text-sm font-bold active:scale-95 transition-all cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          ORDER SUCCESS CONFIRMATION DIALOG (No Fake Codes Generated)
         ===================================================================== */}
      {successDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تم استلام طلبك بنجاح"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setSuccessDialog(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-surface-container border border-tertiary-container/40 p-6 text-center space-y-5 shadow-[0_20px_60px_rgba(0,201,120,0.2)]"
          >
            <div className="w-16 h-16 rounded-full bg-tertiary-container/20 border border-tertiary text-tertiary flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(0,201,120,0.3)]">
              <span className="material-symbols-outlined text-[38px]">
                check_circle
              </span>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-headline-lg text-xl font-extrabold text-on-surface">
                تم استلام طلبك بنجاح
              </h3>
              <p className="text-xs md:text-sm text-on-surface-variant leading-relaxed">
                سيتم إرسال أكواد الشحن الخاصة بطلبك إلى البريد الإلكتروني المسجل
                في حسابك.
              </p>
            </div>

            <div className="rounded-2xl bg-surface-container-low border border-secondary-container/30 p-4 space-y-2.5 text-xs text-right">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">اسم المنتج:</span>
                <strong className="text-on-surface">
                  {successDialog.productName}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">الفئة السعرية:</span>
                <strong dir="ltr" className="text-primary-container">
                  {successDialog.denominationLabel}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">
                  الكمية المطلوبة:
                </span>
                <strong className="text-on-surface">
                  {successDialog.quantity}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">إجمالي السعر:</span>
                <strong className="text-tertiary">
                  {successDialog.totalPriceEgp.toLocaleString("en-US")} ج.م
                </strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-secondary-container/25">
                <span className="text-on-surface-variant">
                  البريد الإلكتروني المسجل:
                </span>
                <strong dir="ltr" className="text-secondary">
                  {successDialog.email}
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSuccessDialog(null)}
              className="w-full py-3.5 rounded-2xl bg-primary-container hover:brightness-110 text-surface-container-lowest font-headline-md text-sm font-extrabold shadow-lg cursor-pointer transition-all"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </UserPageLayout>
  );
}
