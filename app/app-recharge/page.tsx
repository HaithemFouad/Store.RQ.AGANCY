"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import {
  AppRechargeGridSkeleton,
  LoadMoreTrigger,
} from "@/components/store/StorefrontProductSkeletons";
import { USER_ROUTES } from "@/data/user-data";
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

type AppCategoryFilter = "all" | "audio" | "streaming" | "featured";

export interface AppServerOption {
  id: string;
  code: string; // e.g. "P-1", "P-2"
  badgeCode: string; // e.g. "P1-Auto", "P2-Manual"
  titleAr: string; // e.g. "سهرة شات - P1"
  regionLabel: string;
  baseQuantity: number;
  basePriceUsd: number;
  executionMode: "auto" | "manual";
  workingHoursText?: string;
  executionDurationText?: string;
}

export interface RechargeAppItem {
  id: string;
  nameAr: string;
  nameEn: string;
  categories: Array<"audio" | "streaming" | "featured">;
  hasMultiServers: boolean;
  topBadgeText?: string;
  topBadgeTone?: "gold" | "mint" | "purple";
  secondaryBadgeText?: string;
  imageUrl: string;
  imageAlt: string;
  leftMetaText: string;
  rightMetaText: string;
  ctaLabel: string;
  // Used when `hasMultiServers === false` (direct single product without servers)
  directConfig?: {
    unitNameAr: string;
    baseQuantity: number;
    basePriceUsd: number;
    executionMode: "auto" | "manual";
    workingHoursText?: string;
    executionDurationText?: string;
  };
  // Used when `hasMultiServers === true` (multi-server product like Sahra Chat)
  servers?: AppServerOption[];
}

const USD_TO_EGP_RATE = 50;

/**
 * 5 Servers for the Multi-Server Flagship Product (`سهرة شات Sahra Chat`)
 * Matching Screenshot 2 (`P1-Auto`, `P2-Manual`, `P3-Auto`, `P4-Auto`, `P5-Auto`)
 * and Screenshots 3 & 4 (each server has its own price, base quantity, and Auto/Manual note).
 * TODO(BACKEND): Replace with `catalogService.getAppServers("sahra-chat")`.
 */
const SAHRA_CHAT_SERVERS: AppServerOption[] = [
  {
    id: "sahra-p1",
    code: "P-1",
    badgeCode: "P1-Auto",
    titleAr: "سهرة شات - P1",
    regionLabel: "خادم 1 (السعودية والخليج)",
    baseQuantity: 1500,
    basePriceUsd: 1.1,
    executionMode: "auto",
  },
  {
    id: "sahra-p2",
    code: "P-2",
    badgeCode: "P2-Manual",
    titleAr: "سهرة شات - P2",
    regionLabel: "خادم 2 (مصر وشمال إفريقيا)",
    baseQuantity: 1400,
    basePriceUsd: 1.03,
    executionMode: "manual",
    workingHoursText: "من الساعة 11 صباحاً حتى 12:30 مساءً",
    executionDurationText: "30 دقيقة",
  },
  {
    id: "sahra-p3",
    code: "P-3",
    badgeCode: "P3-Auto",
    titleAr: "سهرة شات - P3",
    regionLabel: "خادم 3 (العراق والشام)",
    baseQuantity: 1600,
    basePriceUsd: 1.15,
    executionMode: "auto",
  },
  {
    id: "sahra-p4",
    code: "P-4",
    badgeCode: "P4-Auto",
    titleAr: "سهرة شات - P4",
    regionLabel: "خادم 4 (الخادم العالمي)",
    baseQuantity: 1550,
    basePriceUsd: 1.08,
    executionMode: "auto",
  },
  {
    id: "sahra-p5",
    code: "P-5",
    badgeCode: "P5-Auto",
    titleAr: "سهرة شات - P5",
    regionLabel: "خادم 5 (VIP السريع)",
    baseQuantity: 1700,
    basePriceUsd: 1.2,
    executionMode: "auto",
  },
];

/**
 * 18 Audio & Live Streaming Apps Catalog (Matching Stitch HTML & Screenshot 1).
 * - Card 1 (`سهرة شات`): Multi-Server Product (`hasMultiServers: true`)
 * - Card 2 (`لايكي`) & Cards 3–18: Direct Single Products without multiple servers (`hasMultiServers: false`)
 * TODO(BACKEND): Replace `RECHARGE_APPS` with `catalogService.getRechargeApps()` API call.
 */
const RECHARGE_APPS: RechargeAppItem[] = [
  {
    id: "sahra-chat",
    nameAr: "سهرة شات",
    nameEn: "SAHRA CHAT",
    categories: ["audio", "featured"],
    hasMultiServers: true,
    topBadgeText: "الأكثر طلباً ⭐",
    topBadgeTone: "gold",
    secondaryBadgeText: "P1 - P5",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuA41NteH3Dwei5HNuOHMd1fzH2GG_tRn1HRxA5pIIfEtFOPf0v9WXm6LQwQlsRGMTf4AZrlIvLDaZQd1RT6iG0gzNfQsflYGY0ldgvbvhbGUvS-Bey_YlGmQ9GN8F9dTwkVbmSn2WdB0f-1MeJ8WGh2_nnm8obKRaoHw3eS_j_l_aiNKDpoa9kD5AbZTL8B0s2U9fQBPPIZyuPYrdPBLT1uHMVrxbm1htMvuYEuWULV",
    imageAlt: "أيقونة سهرة شات Sahra Chat نيون أرجواني",
    rightMetaText: "تسليم آلي",
    leftMetaText: "5 خوادم نشطة",
    ctaLabel: "اختيار الخادم والشحن",
    servers: SAHRA_CHAT_SERVERS,
  },
  {
    id: "likee-live",
    nameAr: "لايكي",
    nameEn: "LIKEE LIVE",
    categories: ["streaming", "featured"],
    hasMultiServers: false,
    topBadgeText: "مباشر بالـ ID",
    topBadgeTone: "mint",
    secondaryBadgeText: "بدون سيرفرات",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDSB7RfsWSLX9XHBuYL0ZY1-EcFZR4bJQWM3jPYge-VA4CNzH84kdJIqw4Z4gseOCTJdblMrJDx8l3A0VCQreumhPDhnyQ1I3U10VHEkg8HTorm9sSH20JBpxJMzXb7FbYp4r1Mn64U0UMz7vlJvLh3LQbK7C2gPmT9gY60KjgQka158HkKXu6Vopcb3-J1Q-oovrZ0w0eMJRIJGGt5-xOkTZKIKBqVeHIyHppH5kZa",
    imageAlt: "أيقونة تطبيق لايكي Likee Live",
    rightMetaText: "⚡ شحن كوينز وماسات",
    leftMetaText: "فوري خلال دقيقة",
    ctaLabel: "شحن مباشر الآن",
    directConfig: {
      unitNameAr: "ماسة",
      baseQuantity: 1000,
      basePriceUsd: 1.25,
      executionMode: "auto",
    },
  },
  {
    id: "soulchill",
    nameAr: "سول تشيل",
    nameEn: "SOULCHILL",
    categories: ["audio", "featured"],
    hasMultiServers: false,
    topBadgeText: "دردشة صوتية",
    topBadgeTone: "purple",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuBsXRCDDFS3vCArnDrdbJsFGN2kR9ZtRBg54r8blJhnqkfchhuP5EDNLNCRvuILMzurGTI7EiMkN0D1apYtkvbRWquDdKm4wJbjOBp57U8qDlyKT0L5skShXlNzswD8o38Evfnxdu8TCWntKbzET9T2UZKvkbWMPavgGXlMiv-5gSYjaUeQagzkb422JKcny1lKhH2nsL07dJm08RTdXd_DLOODnym2HH_NHlHQt1_l",
    imageAlt: "أيقونة تطبيق سول تشيل SoulChill",
    rightMetaText: "⚡ كرستالات وكوينز",
    leftMetaText: "معتمد 100%",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "كرستالة",
      baseQuantity: 1200,
      basePriceUsd: 1.18,
      executionMode: "auto",
    },
  },
  {
    id: "ahlan-chat",
    nameAr: "أهلاً شات",
    nameEn: "AHLAN CHAT",
    categories: ["audio"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuBEOAYBZUFfeaj2hHL8bbOvyNFV1kgC36MieBH6lzSG0PUqQgAWzedls10rY3cBbqsFrrJjfWj5aMT2LLUmNrPl1qVElEDXDYFeDgY10ufQt0L6pLinKOWfoe5MBlYmrzQEQ18qlyJHm_F9pXyHToKdfKqex__BHndKaBVZNpfHjpGSITDnWU3jUxlnmHSYZVFnIsex-nlIkpXVWIwW427rS7zXVVy5z2pDcZrxQiEb",
    imageAlt: "أيقونة أهلاً شات Ahlan Chat",
    rightMetaText: "⚡ شحن بالـ UID",
    leftMetaText: "متاح الآن",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "ذهب",
      baseQuantity: 2500,
      basePriceUsd: 1.4,
      executionMode: "auto",
    },
  },
  {
    id: "ayome-live",
    nameAr: "أيوومي",
    nameEn: "AYOME LIVE",
    categories: ["audio", "streaming"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuCnLAUtE1z2bcQxgjQSHmoarlJ-LM4H62d7m-lCMPwJQOm1kdOkJgF41y9CEvyyYk5xfWGsPV5jclFJRnaLjzvWo9K2ni0Ky35WhwGV4MWEw2LsStQpZ63aDaUzgcuBimb5qPxDFQ7_tFkf39GEbJi0MHbMkblfrf0Rmt14i5dtqmJfrJSI3Da8HNfxSJ_0MF84HdhAPYKudkK04jmeWIL3DFkvYxjVlryu1kqISydZ",
    imageAlt: "أيقونة أيوومي Ayome Live",
    rightMetaText: "⚡ شحن رسمي",
    leftMetaText: "فوري",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "ماسة",
      baseQuantity: 700,
      basePriceUsd: 1.05,
      executionMode: "auto",
    },
  },
  {
    id: "yo-chat",
    nameAr: "يوو شات",
    nameEn: "YO! CHAT",
    categories: ["audio"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuCEfCWj-oI4OT0GLYPPrHGs0pwiGtpk5Ek7OqW74zAR9Hbv6guSHmiTytDGqI32MhuqaYcpZODcWoHcOr-5qIYo1kz47IDIJcQeKFmGNlQNbhOnDxrVUu715oS9EouFXo-mKQoJTzd3gsP13aepEFDqlhWL9jZPVLCvhe6NDVHNnXjEsjcJZujDJQEY7nMetHxmeLp7xIFbD_D-Geqw3dKnQpao7aEPRHCjlUd4Nkph",
    imageAlt: "أيقونة يوو شات Yo! Chat",
    rightMetaText: "⚡ بدون كلمة مرور",
    leftMetaText: "آمن",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "كوينز",
      baseQuantity: 1000,
      basePriceUsd: 0.95,
      executionMode: "auto",
    },
  },
  {
    id: "melo-live",
    nameAr: "ميلو",
    nameEn: "MELO LIVE",
    categories: ["streaming"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAY5qzpuuPgmg77H8WpYy6oB7LiqaeGbnswcKB3AWbhlyN9Su7AULpPNMU5pbznfcF6gr3jO1ay7oQmE2dnzAg1ggZMUDCD1naCWYmBpj62La5U1h9fVz70sajtDucKlUjZOIxEI_GAjNNrlKDCMzX8rKsVXltaDOXunQqZHsf4x-e3r_2ZvYMtfrAirXTNBfKtaLKu6PJwlTzXlsJJKvSIgB6ZjjmphBULx2VrMqeG",
    imageAlt: "أيقونة ميلو Melo Live",
    rightMetaText: "⚡ شحن فوري",
    leftMetaText: "ID",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "ماسة",
      baseQuantity: 1500,
      basePriceUsd: 1.15,
      executionMode: "auto",
    },
  },
  {
    id: "yoho-waka",
    nameAr: "يوهو واكا",
    nameEn: "YOHO WAKA",
    categories: ["audio", "featured"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuBD1Tf1-YtWbNjr0Hjuptl8w8xQhOVR8Rwcn8fMnp9abvfN_LGjtOJv7AVtOJsIZ6PQ3Gd6-j8YSS9xsia82kYuHNlHSoDlLFKQCmgjUTSj06mdRW9ztYp-2w5j-KRl_FBHXpP9szDu3e_UjZrDVYdWWD8_rLML9Msp0EHaNnchsw38-LDrtsIZVUbEnUdwfsTtxf5nDALfjfd00-3je61sYNIYkpHuSAHBIZqCCF3l",
    imageAlt: "أيقونة يوهو واكا YoHo Waka",
    rightMetaText: "⚡ رصيد ألعاب وصوت",
    leftMetaText: "متاح",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "كوينز",
      baseQuantity: 3000,
      basePriceUsd: 1.3,
      executionMode: "auto",
    },
  },
  {
    id: "honeyjar",
    nameAr: "هوني جار",
    nameEn: "HONEYJAR",
    categories: ["audio"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAYY3GeYCv1n56W6wfUimTmOW0dgc3vwPBDYnd3JkuipHCoZbn_FTGM02VlPnI74tiZxsBmR6CQmF-DOFaIzpkZkhqSQpSs-3vsW_CpvL4_kbHRxf7UU96rhbLJe2-FYatntR2lwHbP4wzeQlDROPvRf8a2gLwOB5IapcueXHguHW6zOCLUGKXUa6R8oN6jeYme4O-nEYQpYJXvdkRw2kHCEwfHNhas8ToSt3SAZCfy",
    imageAlt: "أيقونة هوني جار HoneyJar",
    rightMetaText: "⚡ مباشر",
    leftMetaText: "آلي",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "ماسة",
      baseQuantity: 1000,
      basePriceUsd: 1.1,
      executionMode: "auto",
    },
  },
  {
    id: "oohla-voice",
    nameAr: "أوهلا",
    nameEn: "OOHLA VOICE",
    categories: ["audio"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuB6uh0bHIB3nFkAfKTBxviihcUMKjdrQ_Dz6fHysEryYVLBPXO-gvjNb5iYbzvtS50oqUJUROCgTgypLC3h2zEEyEWkLoJ4tqNnATAZpX_TP4GFqM5KTmsa35oZxU_rw4BcQJyIrMrNZhRt9qPFUyYMjvri4HMwYx1HbFlXugCnBJ5MXIpaFzMfr0olb0INmIhXMvBkF2Vm8AZlw9_beE-MVmeFwbnjaVGUqdrwKOQy",
    imageAlt: "أيقونة أوهلا Oohla Voice",
    rightMetaText: "⚡ شحن بالـ ID",
    leftMetaText: "فوري",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "كوينز",
      baseQuantity: 1500,
      basePriceUsd: 1.05,
      executionMode: "auto",
    },
  },
  {
    id: "xena-live",
    nameAr: "زينا لايف",
    nameEn: "XENA LIVE",
    categories: ["streaming"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuBfwnmMhlNDnQHX_n8mzUDyFA-qMeqKseIyVHh9EP_ALAG0CYegkZoedHhtvrVC1zbe6aEm4RdvGtRaqcbSM6uyNQVPR8v8qENr7f-jc-W_QB766nnBOu9ZMWF1P7rEf6Oo1Lok6uBHaU_KLXxdnzY3DDEZ0divJx83KbJXaW43BoD1Yf75Kk3RvZWMlrXzU1Hk9UfeB1I61gpbnGdJNwcmBy6OMeXYGB_htq1TXhfS",
    imageAlt: "أيقونة زينا لايف Xena Live",
    rightMetaText: "⚡ تسليم سريع",
    leftMetaText: "متاح",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "ماسة",
      baseQuantity: 800,
      basePriceUsd: 1.2,
      executionMode: "auto",
    },
  },
  {
    id: "party-star",
    nameAr: "بارتي ستار",
    nameEn: "PARTY STAR",
    categories: ["audio"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDc4sAUZWAHBKfG39mOVYVso1Js4BddGllLMOXSs6oc8JiXjwVjhA0vAu6y3zkcjjcjZzvFN0xvb1vXqDNVoxU3Kt5ctHUTJm2EfIdy5KHT0nw4xTmr_99RtKQOKWiqrL6Ef2Gu-GG13pHsKDgsSq2bF4Nly18sd4SyPNIabIxnHQTCXfmUhlGa9i0fugYe6ajblFM9gbPH8zwxJiDrIaXImjBx1WJJztK-gI_9eTs_",
    imageAlt: "أيقونة بارتي ستار Party Star",
    rightMetaText: "⚡ آلي 24/7",
    leftMetaText: "متوفر",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "نجمة",
      baseQuantity: 1000,
      basePriceUsd: 1.0,
      executionMode: "auto",
    },
  },
  {
    id: "azal-live",
    nameAr: "أزل لايف",
    nameEn: "AZAL LIVE",
    categories: ["audio", "streaming"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAJoD0sXKCPnHaK_eKLITOTU0YiHfperqeG1VIeHjwu1nsd4ndeqVwhlFu6NR5GalUOLi5BqGwH1BjHvkrehR_axwipjk4GTCgsTo47lYNn-i35by95XoS-kMkBlWm5ju8KjFKwrkEi_RKOhR2jAS1IkpCQYnbVYQ3bN9Q-iW1WdB9_pMFmwVqhU396_sgi6LCK-bIC_NQtSA-0QCBw8zc1zT6W3EuqNbDp5C6dYy_j",
    imageAlt: "أيقونة أزل لايف Azal Live",
    rightMetaText: "⚡ شحن ID",
    leftMetaText: "رسمي",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "جوهرة",
      baseQuantity: 600,
      basePriceUsd: 1.12,
      executionMode: "auto",
    },
  },
  {
    id: "tami-live",
    nameAr: "تامي",
    nameEn: "TAMI LIVE",
    categories: ["streaming"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuC_7NG63_S6iAre1R-eFApOtqPkGw0vKV0-7Yp9XPFY5kX8MyZz2EfrPn55BGKUiSErvXhQ3K4vojA1MnuAg0foN9wjku6xh-gUk_G_pWaZzbW96sPXR9ZZhAN9DY22y5gN8aFHd9k5Zt5NicHI2PACt2FlxLQreXLU2Ud7S0tZMqGCx_Q0Bec0ziQsJ2ClRw9yfxC-JMWF624-8cDI_vc318jjjJP5mB9g9R402SFX",
    imageAlt: "أيقونة تامي Tami Live",
    rightMetaText: "⚡ تسليم فوري",
    leftMetaText: "آمن",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "ماسة",
      baseQuantity: 1000,
      basePriceUsd: 1.08,
      executionMode: "auto",
    },
  },
  {
    id: "hiya-chat",
    nameAr: "هيا شات",
    nameEn: "HIYA CHAT",
    categories: ["audio"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuANmBrvt6z9vpEBFuT-i08U6SeTw7eYHkumZr2SHuPhGzLq-2DMStM4aLuJEnXtdz2dpv-EwjE4_NLbtZeok_f6jsj7ZKPKfrkQV-TP9NggTdyShhGSTCVla0Jl8z640XmCKwGBNn5gHHYzsMhf3pxQRyZL-nP2myKpST0Ck672MVAQRCU7ldJgjnDpRAZ0tJYag6xHcrA4vTEMJJOmNWtbff_DEE8ISaKLSlc-L_zM",
    imageAlt: "أيقونة هيا شات Hiya Chat",
    rightMetaText: "⚡ فوري",
    leftMetaText: "متاح",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "كوينز",
      baseQuantity: 1000,
      basePriceUsd: 0.98,
      executionMode: "auto",
    },
  },
  {
    id: "ligo-live",
    nameAr: "ليجو لايف",
    nameEn: "LIGO LIVE",
    categories: ["streaming"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuA79iZFqjUC9ON3rzxaKmFkmmLqjV_lSMIma0oArsthUjrZoaKYYL53VyUd1Revp3C7RLaTKBYzGVuGpODddbGG8qQFM1qdC-XTJbEixxCuNTWEzKxAfjaM1kBemyIfccHTRk-1GI77TbDpY0xR90gSSwzOnUUFrBJDZKjTkKs_sBKWO-wtpj9ZBe3SDFICLy32Eyv1Ccr3-cr18u6dF-m6kXYCQB1zN0POroSgXIz7",
    imageAlt: "أيقونة ليجو لايف Ligo Live",
    rightMetaText: "⚡ تسليم مباشر",
    leftMetaText: "آمن",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "ماسة",
      baseQuantity: 1000,
      basePriceUsd: 1.15,
      executionMode: "auto",
    },
  },
  {
    id: "waho-chat",
    nameAr: "واهو شات",
    nameEn: "WAHO CHAT",
    categories: ["audio"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuD_b6O4AUwHgegR2RJOwatD9WkFuBgN0eMet1lzTPbm9iTjsNCQsFp2dmJ0Ib6oS_YxT5oqXdOmqDfCISmO_jWUEjUpAyBhKtIaEguFsbLxqciOp-MCjCMC5b4ut4rcH_7eigTKwgzpsja0cLdLD4QX5YIA90RznNJHwc7Z2jqFJraYnBmg_Ji0xAbcWpWIqN2AivFIf-vGFkthsxtJQtiXRG5DP99dMh0bEqvr6uJc",
    imageAlt: "أيقونة واهو شات Waho Chat",
    rightMetaText: "⚡ شحن بالـ ID",
    leftMetaText: "متوفر",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "كوينز",
      baseQuantity: 1200,
      basePriceUsd: 1.02,
      executionMode: "auto",
    },
  },
  {
    id: "timo-club",
    nameAr: "تيمو كلوب",
    nameEn: "TIMO CLUB",
    categories: ["audio", "streaming"],
    hasMultiServers: false,
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDTjAdXCB5CXIps86wB66IUKsgZ5mtfOY-RUxpXfzHPVUp2d_zXVNFRMPzgOVoevGNdiSQFnBnWwwHq3uTEjRf-vlwrWqQzaF-8DKFykwqCXh0sVmjHgJzVsRD0apRSHx0ozyOXgV1lqwReHu8Bl01CgTwc9DqhEt1mP_DiCKMSNCPW6dVzd3VEhnJ2qD30M42C-tROuCGNljDnzygjDL9IDmL96Ozoz-xl1ZFicKhS",
    imageAlt: "أيقونة تيمو كلوب Timo Club",
    rightMetaText: "⚡ تسليم فوري",
    leftMetaText: "آمن 100%",
    ctaLabel: "شحن الباقات",
    directConfig: {
      unitNameAr: "ماسة",
      baseQuantity: 1000,
      basePriceUsd: 1.1,
      executionMode: "auto",
    },
  },
];

interface ActivePurchaseModalState {
  app: RechargeAppItem;
  server?: AppServerOption;
}

function mapApiProductToRechargeApp(
  product: PublicStoreProduct
): RechargeAppItem {
  const hasServers = Array.isArray(product.servers) && product.servers.length > 0;
  const resolvedImage =
    resolveStoreAssetUrl(product.banner) || resolveStoreAssetUrl(product.logo);
  const priceEgp =
    product.singlePrice?.sellPrice ??
    product.packages?.[0]?.sellPrice ??
    product.sellPrice ??
    0;

  return {
    id: product.id,
    nameAr: product.name,
    nameEn: product.nameEn || "",
    categories: ["featured"],
    hasMultiServers: hasServers,
    topBadgeText: product.fulfillment === "auto" ? "تسليم فوري" : undefined,
    topBadgeTone: product.fulfillment === "auto" ? "mint" : "gold",
    imageUrl: resolvedImage,
    imageAlt: product.name,
    rightMetaText:
      product.fulfillment === "auto" ? "⚡ تسليم فوري" : "🛡️ تنفيذ آمن",
    leftMetaText: "آمن 100%",
    ctaLabel: hasServers ? "اختر السيرفر" : "شحن الباقات",
    directConfig: hasServers
      ? undefined
      : {
          unitNameAr: "وحدة",
          baseQuantity: 1,
          basePriceUsd: Number((priceEgp / USD_TO_EGP_RATE).toFixed(4)),
          executionMode: product.fulfillment === "auto" ? "auto" : "manual",
        },
    servers: hasServers
      ? product.servers!.map((srv, idx) => ({
          id: srv.id,
          code: `P-${idx + 1}`,
          badgeCode: `P${idx + 1}-${srv.deliveryType === "auto" ? "Auto" : "Manual"}`,
          titleAr: `${product.name} - ${srv.name}`,
          regionLabel: "متاح الآن",
          baseQuantity: 1,
          basePriceUsd: Number(
            (
              (srv.packages?.[0]?.sellPrice ?? priceEgp) / USD_TO_EGP_RATE
            ).toFixed(4)
          ),
          executionMode: srv.deliveryType === "auto" ? "auto" : "manual",
        }))
      : undefined,
  };
}

export default function AppRechargePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] =
    useState<AppCategoryFilter>("all");
  const [catalogTick, setCatalogTick] = useState(0);

  const { data: sections } = useStorefrontSections();
  const matchedSectionId = useMemo(() => {
    const found = sections?.find(
      (s) => s.name.includes("تطبيق") || s.name.toLowerCase().includes("app")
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

  const apiApps = useMemo(() => {
    const rawItems = searchState.isSearchActive
      ? (searchState.data ?? [])
      : (productsQuery.data?.pages.flatMap((p) => p.items) ?? []);
    return rawItems.map(mapApiProductToRechargeApp);
  }, [searchState.isSearchActive, searchState.data, productsQuery.data]);

  const isCatalogLoading = searchState.isSearchActive
    ? searchState.isLoading
    : productsQuery.isLoading;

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

  // Multi-server sub-view state (like Screenshot 2: showing P1..P5 for Sahra Chat)
  const [multiServerApp, setMultiServerApp] = useState<RechargeAppItem | null>(
    null
  );
  const [serverSearchQuery, setServerSearchQuery] = useState("");

  // Purchase Modal state (like Screenshots 3 & 4: works for BOTH a chosen server OR a direct app)
  const [purchaseModal, setPurchaseModal] =
    useState<ActivePurchaseModalState | null>(null);
  const [quantityInput, setQuantityInput] = useState<string>("1500");
  const [playerUid, setPlayerUid] = useState<string>("");
  const [isUidVerified, setIsUidVerified] = useState<boolean>(false);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({
    "sahra-p1": true,
    "likee-live": true,
  });
  const [uidError, setUidError] = useState<string | null>(null);
  const [orderSuccessToast, setOrderSuccessToast] = useState<string | null>(
    null
  );

  const filteredApps = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return apiApps.filter((app) => {
      const matchesCat =
        activeCategory === "all" || app.categories.includes(activeCategory);
      const matchesQuery =
        searchState.isSearchActive ||
        !query ||
        app.nameAr.toLowerCase().includes(query) ||
        app.nameEn.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });
  }, [apiApps, searchQuery, activeCategory, searchState.isSearchActive]);

  const filteredServers = useMemo(() => {
    if (!multiServerApp?.servers) return [];
    const query = serverSearchQuery.trim().toLowerCase();
    if (!query) return multiServerApp.servers;
    return multiServerApp.servers.filter(
      (srv) =>
        srv.titleAr.toLowerCase().includes(query) ||
        srv.badgeCode.toLowerCase().includes(query) ||
        srv.regionLabel.toLowerCase().includes(query)
    );
  }, [multiServerApp, serverSearchQuery]);

  // Open either the Multi-Server selector (if `hasMultiServers`) or the Purchase Modal directly!
  const handleAppCardClick = (app: RechargeAppItem) => {
    if (!isStoreProductAvailable(app.id, "app-recharge")) {
      return;
    }
    if (app.hasMultiServers && app.servers && app.servers.length > 0) {
      setMultiServerApp(app);
      setServerSearchQuery("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      openPurchaseModalForDirectApp(app);
    }
  };

  const openPurchaseModalForServer = (
    app: RechargeAppItem,
    server: AppServerOption
  ) => {
    setPurchaseModal({ app, server });
    setQuantityInput(String(server.baseQuantity));
    setPlayerUid("");
    setIsUidVerified(false);
    setUidError(null);
  };

  const openPurchaseModalForDirectApp = (app: RechargeAppItem) => {
    const baseQty = app.directConfig?.baseQuantity ?? 1000;
    setPurchaseModal({ app });
    setQuantityInput(String(baseQty));
    setPlayerUid("");
    setIsUidVerified(false);
    setUidError(null);
  };

  const closePurchaseModal = () => {
    setPurchaseModal(null);
    setIsUidVerified(false);
    setUidError(null);
  };

  // Calculate active unit rate & live total price inside the Purchase Modal
  const modalPricing = useMemo(() => {
    if (!purchaseModal) {
      return {
        baseQty: 1500,
        basePriceUsd: 1.1,
        totalUsd: 1.1,
        totalEgp: 55,
        titleText: "",
        bannerBadgeTitle: "",
        bannerSubtitle: "",
        executionMode: "auto" as "auto" | "manual",
        workingHoursText: "",
        executionDurationText: "",
        favoriteKey: "",
      };
    }

    const { app, server } = purchaseModal;
    if (server) {
      const qty = Math.max(0, parseFloat(quantityInput) || 0);
      const rawTotalUsd = (qty / server.baseQuantity) * server.basePriceUsd;
      const totalUsd = Number.isFinite(rawTotalUsd) ? rawTotalUsd : 0;
      return {
        baseQty: server.baseQuantity,
        basePriceUsd: server.basePriceUsd,
        totalUsd,
        totalEgp: totalUsd * USD_TO_EGP_RATE,
        titleText: server.titleAr,
        bannerBadgeTitle: `سيرفر ${server.code}`,
        bannerSubtitle: `${app.nameAr} • ${server.badgeCode}`,
        executionMode: server.executionMode,
        workingHoursText:
          server.workingHoursText ?? "من الساعة 11 صباحاً حتى 12:30 مساءً",
        executionDurationText: server.executionDurationText ?? "30 دقيقة",
        favoriteKey: server.id,
      };
    }

    const cfg = app.directConfig ?? {
      unitNameAr: "كوينز",
      baseQuantity: 1000,
      basePriceUsd: 1.1,
      executionMode: "auto" as const,
    };
    const qty = Math.max(0, parseFloat(quantityInput) || 0);
    const rawTotalUsd = (qty / cfg.baseQuantity) * cfg.basePriceUsd;
    const totalUsd = Number.isFinite(rawTotalUsd) ? rawTotalUsd : 0;

    return {
      baseQty: cfg.baseQuantity,
      basePriceUsd: cfg.basePriceUsd,
      totalUsd,
      totalEgp: totalUsd * USD_TO_EGP_RATE,
      titleText: `${app.nameAr} (${app.nameEn})`,
      bannerBadgeTitle: `شحن ${app.nameAr}`,
      bannerSubtitle: "شحن مباشر فوري بدون سيرفرات",
      executionMode: cfg.executionMode,
      workingHoursText:
        cfg.workingHoursText ?? "من الساعة 11 صباحاً حتى 12:30 مساءً",
      executionDurationText: cfg.executionDurationText ?? "30 دقيقة",
      favoriteKey: app.id,
    };
  }, [purchaseModal, quantityInput]);

  const handleConfirmPurchase = () => {
    if (!playerUid.trim()) {
      setUidError("يرجى إدخال أيدي المستخدم (User ID) لإتمام عملية الشحن.");
      return;
    }
    const numQty = parseFloat(quantityInput);
    if (!numQty || numQty <= 0) {
      setUidError("يرجى إدخال كمية صحيحة للشحن.");
      return;
    }

    // TODO(BACKEND): Call `ordersService.createAppRechargeOrder({ appId, serverId, quantity: numQty, playerUid })`
    const targetName = modalPricing.titleText;
    const formattedUsd = modalPricing.totalUsd.toFixed(2);
    closePurchaseModal();
    setOrderSuccessToast(
      `تم استلام طلب شحن (${targetName}) للمعرف ID: ${playerUid} بقيمة $${formattedUsd} بنجاح ✨`
    );
    setTimeout(() => {
      setOrderSuccessToast(null);
    }, 4500);
  };

  return (
    <UserPageLayout showAnnouncementBar={false}>
      {/* Floating Order Success Toast */}
      {orderSuccessToast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-surface-container-high border border-primary-container text-on-surface text-xs md:text-sm font-headline-md font-bold shadow-[0_10px_35px_rgba(0,0,0,0.75)] flex items-center gap-2.5"
        >
          <span className="material-symbols-outlined text-tertiary text-[22px]">
            check_circle
          </span>
          <span>{orderSuccessToast}</span>
        </div>
      )}

      {/* 1. Announcement Ticker */}
      <div className="relative overflow-hidden bg-surface-container-high text-on-surface rounded-xl p-space-sm flex items-center justify-between shadow-md border border-secondary-container/30">
        <div className="flex items-center gap-space-sm overflow-hidden">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary-container text-on-primary-container text-label-md font-headline-md font-bold shrink-0">
            <span className="material-symbols-outlined text-[16px]">bolt</span>
          </span>
          <span className="font-label-lg text-label-lg text-primary-fixed-dim shrink-0">
            تحديث فوري:
          </span>
          <p className="font-body-md text-body-md text-on-surface-variant truncate">
            تم استئناف شحن خوادم سهرة شات (P1 إلى P5) وسول تشيل ولايكي تلقائياً
            بدون أي تأخير على مدار الساعة!
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 bg-surface-container px-3 py-1 rounded-full text-tertiary shrink-0">
          <span className="w-2 h-2 rounded-full bg-tertiary-container animate-ping" />
          <span className="font-label-sm text-label-sm">
            الخوادم متصلة بنسبة 99.9%
          </span>
        </div>
      </div>

      {/* =====================================================================
          VIEW A: MULTI-SERVER SELECTION SCREEN (Matching Screenshot 2)
          Shown when user clicks a Multi-Server app like `سهرة شات Sahra Chat`
         ===================================================================== */}
      {multiServerApp ? (
        <section className="space-y-6 bg-surface-container-lowest/90 border border-secondary-container/40 rounded-3xl p-6 md:p-8 shadow-2xl">
          {/* Top Bar: Title + Back to All Apps Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-secondary-container/30 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl p-0.5 bg-gradient-to-tr from-secondary-container via-primary-container to-amber-500 shadow-[0_0_20px_rgba(255,196,0,0.3)]">
                <Image
                  src={multiServerApp.imageUrl}
                  alt={multiServerApp.imageAlt}
                  width={56}
                  height={56}
                  className="w-full h-full object-cover rounded-[14px]"
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-headline-lg text-xl md:text-2xl font-extrabold text-on-surface">
                    {multiServerApp.nameAr} {multiServerApp.nameEn}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary-container text-surface-container-lowest">
                    متعدد السيرفرات (P1 - P5)
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant mt-1">
                  اختر السيرفر المناسب لحسابك — كل سيرفر له سعر محدد ونظام تنفيذ
                  (أوتوماتيكي 24 ساعة أو يدوي).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMultiServerApp(null)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface border border-secondary-container/50 font-headline-md text-xs font-bold transition-all cursor-pointer self-start sm:self-auto"
            >
              <span className="material-symbols-outlined text-[18px] text-primary-container">
                arrow_forward
              </span>
              <span>العودة إلى كل التطبيقات</span>
            </button>
          </div>

          {/* Rounded Search Box (Matching Screenshot 2) */}
          <div className="max-w-3xl mx-auto">
            <div className="relative">
              <span className="material-symbols-outlined text-on-surface-variant absolute right-4 top-1/2 -translate-y-1/2 text-[20px]">
                search
              </span>
              <input
                type="text"
                value={serverSearchQuery}
                onChange={(e) => setServerSearchQuery(e.target.value)}
                placeholder="بحث في سيرفرات سهرة شات (P1, P2, P3, P4, P5)..."
                className="w-full bg-surface-container/90 border border-secondary-container/40 focus:border-primary-container rounded-full py-3.5 pr-12 pl-6 text-xs md:text-sm text-on-surface placeholder-on-surface-variant/70 focus:outline-none shadow-inner transition-all"
              />
            </div>
          </div>

          {/* 5 Circular Gaming Server Badges Grid (Matching Screenshot 2) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6 pt-2 justify-items-center">
            {filteredServers.map((srv) => {
              const isManual = srv.executionMode === "manual";
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() =>
                    openPurchaseModalForServer(multiServerApp, srv)
                  }
                  className="group flex flex-col items-center text-center gap-3 p-3 rounded-3xl hover:bg-surface-container/60 transition-all duration-300 hover:-translate-y-1.5 cursor-pointer w-full max-w-[230px]"
                >
                  {/* Circular Emblem Crest with Neon Gold/Crimson Frame */}
                  <div className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-full p-1.5 bg-gradient-to-b from-primary-container via-rose-600 to-secondary-container shadow-[0_0_30px_rgba(255,196,0,0.28)] group-hover:shadow-[0_0_40px_rgba(255,196,0,0.5)] group-hover:scale-105 transition-all">
                    <div className="w-full h-full rounded-full overflow-hidden bg-surface-container-lowest relative flex flex-col items-center justify-between p-3 border-2 border-primary-container/50">
                      {/* Background Artwork */}
                      <Image
                        src={multiServerApp.imageUrl}
                        alt={srv.titleAr}
                        fill
                        className="object-cover opacity-55 group-hover:scale-110 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/30" />

                      {/* Top Brand Tag inside Circle */}
                      <div className="relative z-10 flex items-center justify-between w-full px-1 pt-0.5">
                        <span
                          dir="ltr"
                          className="px-2 py-0.5 rounded-full bg-primary-container text-surface-container-lowest font-headline-md text-[10px] font-extrabold shadow"
                        >
                          $ {srv.basePriceUsd}
                        </span>
                        <span className="font-headline-md text-xs font-extrabold text-white drop-shadow">
                          Sahra
                        </span>
                      </div>

                      {/* Center Golden Title inside Circle */}
                      <div className="relative z-10 my-auto text-center">
                        <span className="text-[11px] font-bold text-primary-container block drop-shadow">
                          حفل العام
                        </span>
                        <span className="inline-block mt-0.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-[10px] font-extrabold tracking-wider border border-primary-container/50 shadow">
                          SAHRA
                        </span>
                      </div>

                      {/* Bottom Server Code Pill inside Circle (`P1-Auto`, `P2-Manual`, etc.) */}
                      <div
                        dir="ltr"
                        className={`relative z-10 w-11/12 py-1 rounded-full text-xs font-extrabold tracking-wide border shadow-md ${
                          isManual
                            ? "bg-black/90 text-amber-300 border-amber-400/60"
                            : "bg-black/90 text-white border-primary-container/60"
                        }`}
                      >
                        {srv.badgeCode}
                      </div>
                    </div>
                  </div>

                  {/* Server Name & Price Subtitle Below Circle */}
                  <div className="space-y-0.5">
                    <h3 className="font-headline-md text-sm md:text-base font-bold text-on-surface group-hover:text-primary-container transition-colors">
                      {srv.titleAr}
                    </h3>
                    <p className="text-[11px] text-on-surface-variant">
                      {srv.baseQuantity} كوينز ={" "}
                      <strong className="text-primary-container" dir="ltr">
                        ${srv.basePriceUsd}
                      </strong>{" "}
                      ({(srv.basePriceUsd * USD_TO_EGP_RATE).toFixed(1)} ج.م)
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        /* =====================================================================
           VIEW B: MAIN APPS CATALOG (18 APPS + QUICK DEMO BAR)
           ===================================================================== */
        <>
          {/* Breadcrumbs & Dynamic Meta Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
            <div className="flex flex-col gap-space-xs">
              <nav className="flex items-center gap-space-xs font-label-md text-label-md text-on-surface-variant mb-1">
                <Link
                  href={USER_ROUTES.homeUser}
                  className="hover:text-primary transition-colors"
                >
                  الرئيسية
                </Link>
                <span className="material-symbols-outlined text-[14px]">
                  arrow_back_ios
                </span>
                <span className="text-on-surface font-title-md">
                  شحن التطبيقات والبث الصوتي
                </span>
              </nav>
              <div className="flex items-center gap-space-sm">
                <div className="w-12 h-12 rounded-2xl bg-secondary-container flex items-center justify-center text-secondary shadow-lg">
                  <span
                    className="material-symbols-outlined text-[28px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    cell_tower
                  </span>
                </div>
                <div>
                  <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
                    شحن التطبيقات
                  </h1>
                  <p className="font-body-md text-body-md text-on-surface-variant">
                    شحن كوينز وماسات غرف الدردشة الصوتية والبث المباشر المعتمد
                    رسمياً
                  </p>
                </div>
              </div>
            </div>

            {/* Live Status Stats */}
            <div className="flex items-center gap-space-sm bg-surface-container-low p-2 rounded-xl border border-secondary-container/25">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-container rounded-lg">
                <span className="material-symbols-outlined text-primary-container text-[20px]">
                  verified
                </span>
                <div className="flex flex-col">
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    الاعتماد الرسمي
                  </span>
                  <span className="font-label-lg text-label-lg text-on-surface">
                    18 تطبيق معتمد
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-container rounded-lg">
                <span className="material-symbols-outlined text-tertiary-container text-[20px]">
                  electric_bolt
                </span>
                <div className="flex flex-col">
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    سرعة المعالجة
                  </span>
                  <span className="font-label-lg text-label-lg text-tertiary">
                    تسليم آلي فوري
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Featured Quick-Test Banner: 1 Multi-Server Product vs 1 Single-Server Product */}
          <div className="rounded-2xl bg-gradient-to-l from-on-secondary-fixed via-surface-container-high to-surface-container p-4 border border-primary-container/35 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">
                  dns
                </span>
              </div>
              <div>
                <h2 className="font-headline-md text-xs md:text-sm font-bold text-on-surface">
                  تجربة أنظمة الشحن المعتمدة (سيرفرات متعددة + شحن مباشر بدون
                  سيرفرات)
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  اضغط على <strong>سهرة شات</strong> لتجربة اختيار السيرفر
                  (P1–P5 بسعر خاص لكل سيرفر)، أو اضغط على <strong>لايكي</strong>{" "}
                  لتجربة نافذة الشحن المباشر بدون سيرفرات.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
              <button
                type="button"
                onClick={() => handleAppCardClick(RECHARGE_APPS[0])}
                className="flex-1 lg:flex-initial px-4 py-2.5 rounded-xl bg-primary-container hover:brightness-110 text-surface-container-lowest font-headline-md text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(255,196,0,0.3)] cursor-pointer transition-all"
              >
                <span className="material-symbols-outlined text-[17px]">
                  dns
                </span>
                <span>معاينة منتج بسيرفرات متعددة (سهرة شات)</span>
              </button>
              <button
                type="button"
                onClick={() => handleAppCardClick(RECHARGE_APPS[1])}
                className="flex-1 lg:flex-initial px-4 py-2.5 rounded-xl bg-surface-container hover:bg-surface-bright text-tertiary border border-tertiary/40 font-headline-md text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                <span className="material-symbols-outlined text-[17px]">
                  flash_on
                </span>
                <span>معاينة منتج بدون سيرفرات (لايكي)</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-col gap-space-md bg-surface-container-low p-space-md rounded-2xl shadow-xl border border-secondary-container/25">
            <div className="relative w-full">
              <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-on-surface-variant">
                <span className="material-symbols-outlined text-[22px]">
                  search
                </span>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن التطبيق (سهرة شات، لايكي، سول تشيل، أهلاً...)"
                className="w-full py-3 pr-12 pl-12 bg-surface-container rounded-xl text-on-surface font-title-md placeholder:text-outline focus:outline-none focus:bg-surface-container-highest transition-all shadow-inner"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="مسح البحث"
                  className="absolute inset-y-0 left-0 flex items-center pl-4 text-on-surface-variant hover:text-on-surface transition-opacity cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    close
                  </span>
                </button>
              )}
            </div>

            {/* Category Tabs Filter */}
            <div className="flex items-center justify-between gap-space-sm overflow-x-auto pb-1">
              <div className="flex items-center gap-space-xs">
                {(
                  [
                    { id: "all", label: `الكل (${apiApps.length})` },
                    { id: "audio", label: "دردشة صوتية (Live Audio)" },
                    { id: "streaming", label: "بث مباشر وفيديو" },
                    { id: "featured", label: "التطبيقات الأكثر طلباً ⭐" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`px-4 py-2 rounded-xl font-label-lg text-label-lg whitespace-nowrap transition-all cursor-pointer ${
                      activeCategory === tab.id
                        ? "bg-primary-container text-on-primary-container font-bold shadow-md"
                        : "bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="hidden lg:flex items-center gap-1 text-on-surface-variant font-label-sm text-label-sm">
                <span className="material-symbols-outlined text-[16px] text-tertiary">
                  tune
                </span>
                <span>مرتب حسب الأكثر نشاطاً</span>
              </div>
            </div>
          </div>

          {/* Apps Grid Matrix (4 Columns Desktop / 2 Mobile) */}
          {isCatalogLoading ? (
            <AppRechargeGridSkeleton count={8} />
          ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-space-md lg:gap-gutter-desktop">
            {filteredApps.map((app, index) => {
              const isFlagship = app.hasMultiServers;
              const isAvailable =
                catalogTick > 0
                  ? isStoreProductAvailable(app.id, "app-recharge")
                  : true;
              return (
                <div
                  key={app.id}
                  role="button"
                  tabIndex={isAvailable ? 0 : -1}
                  aria-disabled={!isAvailable}
                  onClick={() => handleAppCardClick(app)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleAppCardClick(app);
                    }
                  }}
                  className={`group relative flex flex-col justify-between rounded-2xl p-space-md transition-all duration-300 shadow-xl border ${
                    !isAvailable
                      ? "bg-surface-container-low/65 opacity-70 grayscale-[35%] cursor-not-allowed border-surface-container-highest/40"
                      : isFlagship
                        ? "bg-surface-container-low hover:bg-surface-container hover:-translate-y-1.5 cursor-pointer border-primary-container/40 hover:shadow-[0_12px_30px_rgba(255,196,0,0.18)]"
                        : "bg-surface-container-low hover:bg-surface-container hover:-translate-y-1.5 cursor-pointer border-secondary-container/25 hover:shadow-[0_12px_28px_rgba(255,255,255,0.05)]"
                  }`}
                >
                  {/* Top Badges */}
                  {!isAvailable ? (
                    <div className="absolute top-3 left-3 z-10 flex flex-col items-end gap-1">
                      <span className="bg-error-container text-on-error-container font-label-sm text-label-sm font-bold px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px]">
                          block
                        </span>
                        <span>غير متاح</span>
                      </span>
                    </div>
                  ) : (
                    (app.topBadgeText || app.secondaryBadgeText) && (
                      <div className="absolute top-3 left-3 z-10 flex flex-col items-end gap-1">
                        {app.topBadgeText && (
                          <span
                            className={`font-label-sm text-label-sm font-bold px-2 py-0.5 rounded-full shadow-md flex items-center gap-1 ${
                              app.topBadgeTone === "gold"
                                ? "bg-primary-container text-on-primary-container"
                                : app.topBadgeTone === "mint"
                                  ? "bg-surface-container-highest text-tertiary"
                                  : "bg-secondary-container text-on-secondary-container"
                            }`}
                          >
                            {app.topBadgeTone === "mint" && (
                              <span className="material-symbols-outlined text-[12px]">
                                flash_on
                              </span>
                            )}
                            <span>{app.topBadgeText}</span>
                          </span>
                        )}
                        {app.secondaryBadgeText && (
                          <span className="bg-secondary-container text-on-secondary-container font-label-sm text-label-sm px-2 py-0.5 rounded-full">
                            {app.secondaryBadgeText}
                          </span>
                        )}
                      </div>
                    )
                  )}

                  {/* App Icon & Titles */}
                  <div className="flex flex-col items-center text-center mt-2">
                    <div
                      className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl p-1 mb-space-sm group-hover:scale-105 transition-transform overflow-hidden ${
                        isFlagship
                          ? "bg-gradient-to-tr from-secondary-container via-surface-bright to-primary-container shadow-[0_0_24px_rgba(180,100,255,0.4)]"
                          : "bg-surface-container-high shadow-lg"
                      }`}
                    >
                      {app.imageUrl ? (
                        <Image
                          src={app.imageUrl}
                          alt={app.imageAlt}
                          width={112}
                          height={112}
                          priority={index < 4}
                          className="w-full h-full object-cover rounded-[22px]"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-primary-container">
                          <span className="material-symbols-outlined text-[42px]">
                            apps
                          </span>
                        </div>
                      )}
                    </div>
                    <h3 className="font-headline-md text-headline-md text-on-surface group-hover:text-primary transition-colors">
                      {app.nameAr}
                    </h3>
                    <span
                      className={`font-label-md text-label-md tracking-wider font-semibold ${
                        isFlagship
                          ? "text-secondary"
                          : "text-on-surface-variant"
                      }`}
                    >
                      {app.nameEn}
                    </span>
                  </div>

                  {/* Card Footer & CTA */}
                  <div className="mt-space-md pt-space-sm flex flex-col gap-2">
                    <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm">
                      <span className="flex items-center gap-1 text-tertiary">
                        {isFlagship && (
                          <span className="material-symbols-outlined text-[14px]">
                            bolt
                          </span>
                        )}
                        <span>{app.rightMetaText}</span>
                      </span>
                      <span className="text-on-surface font-semibold">
                        {app.leftMetaText}
                      </span>
                    </div>

                    <div
                      className={`w-full py-2.5 rounded-xl font-label-lg text-label-lg font-bold flex items-center justify-center gap-1 transition-colors ${
                        !isAvailable
                          ? "bg-surface-container-highest text-on-surface-variant opacity-80"
                          : isFlagship
                            ? "bg-primary-container text-on-primary-container group-hover:bg-primary shadow-md"
                            : "bg-surface-container-high text-on-surface group-hover:bg-primary-container group-hover:text-on-primary-container"
                      }`}
                    >
                      <span>{isAvailable ? app.ctaLabel : "غير متاح حالياً"}</span>
                      <span className="material-symbols-outlined text-[16px]">
                        {!isAvailable
                          ? "block"
                          : isFlagship
                            ? "arrow_forward"
                            : "chevron_left"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}

          {!searchState.isSearchActive && (
            <LoadMoreTrigger
              sentinelRef={sentinelRef}
              hasNextPage={Boolean(productsQuery.hasNextPage)}
              isFetchingNextPage={productsQuery.isFetchingNextPage}
              onLoadMore={() => void productsQuery.fetchNextPage()}
            />
          )}
        </>
      )}

      {/* Trust & Value Guarantees Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md p-space-lg bg-surface-container-low rounded-2xl shadow-xl border border-secondary-container/25">
        <div className="flex items-start gap-space-md">
          <div className="w-12 h-12 rounded-xl bg-surface-container-high text-primary-container flex items-center justify-center shrink-0 shadow-md">
            <span
              className="material-symbols-outlined text-[28px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              verified_user
            </span>
          </div>
          <div className="flex flex-col">
            <h4 className="font-title-md text-title-md text-on-surface">
              ضمان ذهبي 100%
            </h4>
            <p className="font-body-md text-body-md text-on-surface-variant">
              جميع شحناتنا رسمية ومعتمدة مباشرة من مزودي التطبيقات دون أي خطر
              على حسابك.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-space-md">
          <div className="w-12 h-12 rounded-xl bg-surface-container-high text-tertiary flex items-center justify-center shrink-0 shadow-md">
            <span
              className="material-symbols-outlined text-[28px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              speed
            </span>
          </div>
          <div className="flex flex-col">
            <h4 className="font-title-md text-title-md text-on-surface">
              تسليم آلي وفوري
            </h4>
            <p className="font-body-md text-body-md text-on-surface-variant">
              نظام شحن سحابي ذكي يقوم بتغذية معرفك فور إتمام الدفع خلال 30
              ثانية.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-space-md">
          <div className="w-12 h-12 rounded-xl bg-surface-container-high text-secondary flex items-center justify-center shrink-0 shadow-md">
            <span
              className="material-symbols-outlined text-[28px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              support_agent
            </span>
          </div>
          <div className="flex flex-col">
            <h4 className="font-title-md text-title-md text-on-surface">
              دعم فني مباشر 24/7
            </h4>
            <p className="font-body-md text-body-md text-on-surface-variant">
              فريق ركن روقان المخصص متاح لمساعدتك وحل أي استفسار عبر واتساب على
              مدار اليوم.
            </p>
          </div>
        </div>
      </div>

      {/* =====================================================================
          STORE-THEMED PURCHASE MODAL WINDOW (Refined Store Design)
          Opens when user clicks a Server (P1..P5) OR clicks a Direct App Card
         ===================================================================== */}
      {purchaseModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={modalPricing.titleText}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={closePurchaseModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[460px] rounded-3xl bg-surface-container border border-secondary-container/50 shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-5 md:p-6 flex flex-col gap-4 overflow-hidden"
          >
            {/* Subtle Ambient Top Glow */}
            <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-32 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />

            {/* 1. Sleek Top Modal Header: App Icon, Title, Badges, Heart & Close */}
            <div className="relative z-10 flex items-start justify-between gap-3 pb-3 border-b border-secondary-container/30">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl overflow-hidden border border-primary-container/40 bg-surface-container-lowest shrink-0 shadow-md">
                  <Image
                    src={purchaseModal.app.imageUrl}
                    alt={purchaseModal.app.nameAr}
                    width={48}
                    height={48}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-headline-md text-sm md:text-base font-extrabold text-on-surface truncate">
                      {purchaseModal.app.nameAr} — {purchaseModal.app.nameEn}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-secondary-container/60 text-secondary text-[10px] font-bold">
                      معتمد
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-tertiary mt-0.5 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-tertiary-container inline-block" />
                    <span>
                      {purchaseModal.server
                        ? `الخادم المحدد: ${purchaseModal.server.badgeCode} (${
                            modalPricing.executionMode === "auto"
                              ? "تسليم آلي فوري"
                              : "تسليم يدوي"
                          })`
                        : "شحن مباشر فوري بدون سيرفرات"}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setLikedIds((prev) => ({
                      ...prev,
                      [modalPricing.favoriteKey]:
                        !prev[modalPricing.favoriteKey],
                    }))
                  }
                  aria-label="إضافة إلى المفضلة"
                  className={`w-9 h-9 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/30 flex items-center justify-center transition-all cursor-pointer ${
                    likedIds[modalPricing.favoriteKey]
                      ? "text-rose-500"
                      : "text-on-surface-variant hover:text-rose-400"
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[19px]"
                    style={{
                      fontVariationSettings: likedIds[modalPricing.favoriteKey]
                        ? "'FILL' 1"
                        : "'FILL' 0",
                    }}
                  >
                    favorite
                  </span>
                </button>
                <button
                  type="button"
                  onClick={closePurchaseModal}
                  aria-label="إغلاق النافذة"
                  className="w-9 h-9 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/30 text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[19px]">
                    close
                  </span>
                </button>
              </div>
            </div>

            {/* 2. Optional Server Quick Switcher Pills (Only for Multi-Server Apps) */}
            {purchaseModal.app.hasMultiServers && purchaseModal.app.servers && (
              <div className="relative z-10 flex items-center gap-1.5 flex-wrap">
                {purchaseModal.app.servers.map((srv) => {
                  const isCurrent = purchaseModal.server?.id === srv.id;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() =>
                        openPurchaseModalForServer(purchaseModal.app, srv)
                      }
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                        isCurrent
                          ? "bg-primary-container text-surface-container-lowest shadow-[0_0_12px_rgba(255,196,0,0.3)]"
                          : "bg-surface-container-lowest/80 text-on-surface-variant hover:text-on-surface border border-secondary-container/35"
                      }`}
                    >
                      {srv.code} (${srv.basePriceUsd})
                    </button>
                  );
                })}
              </div>
            )}

            {/* 3. Selected Package / Base Rate Strip */}
            <div className="relative z-10 rounded-2xl bg-surface-container-low border border-secondary-container/30 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shrink-0">
                  <span className="material-symbols-outlined text-[20px]">
                    {purchaseModal.server ? "dns" : "bolt"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-on-surface-variant block">
                    {purchaseModal.server
                      ? modalPricing.titleText
                      : "الفئة الأساسية للشحن"}
                  </span>
                  <span className="font-headline-md text-xs md:text-sm font-bold text-on-surface">
                    {modalPricing.baseQty.toLocaleString("en-US")} وحدة ={" "}
                    <strong className="text-primary-container" dir="ltr">
                      ${modalPricing.basePriceUsd}
                    </strong>
                  </span>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border shrink-0 ${
                  modalPricing.executionMode === "auto"
                    ? "bg-tertiary-container/15 text-tertiary border-tertiary-container/30"
                    : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                }`}
              >
                {modalPricing.executionMode === "auto"
                  ? "تسليم ID فوري"
                  : "تنفيذ يدوي"}
              </span>
            </div>

            {/* 4. Two Side-by-Side Rounded Boxes: `العدد` (Right, manual typing, NO spinner arrows) & `الاجمالي` (Left) */}
            <div className="relative z-10 grid grid-cols-2 gap-3">
              {/* Right Box in RTL: العدد (Manual Numeric Input without spinner arrows) */}
              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 focus-within:border-primary-container px-4 py-3 flex flex-col justify-center transition-colors">
                <label
                  htmlFor="modalQuantityInput"
                  className="text-[11px] font-bold text-on-surface-variant mb-1"
                >
                  العدد
                </label>
                <input
                  id="modalQuantityInput"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={quantityInput}
                  onChange={(e) => {
                    const cleanVal = e.target.value.replace(/[^0-9]/g, "");
                    setQuantityInput(cleanVal);
                  }}
                  placeholder="أدخل العدد"
                  className="w-full bg-transparent text-left font-headline-md text-base md:text-lg font-extrabold text-on-surface placeholder-on-surface-variant/40 focus:outline-none"
                />
              </div>

              {/* Left Box in RTL: الاجمالي (Live Calculated Total) */}
              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 px-4 py-3 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-on-surface-variant mb-1">
                  الإجمالي
                </span>
                <div
                  className="w-full flex items-baseline justify-end gap-1.5"
                  dir="ltr"
                >
                  <span className="font-headline-md text-base md:text-lg font-extrabold text-primary-container">
                    $ {modalPricing.totalUsd.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-on-surface-variant font-semibold">
                    ({modalPricing.totalEgp.toFixed(1)} ج.م)
                  </span>
                </div>
              </div>
            </div>

            {/* 5. User ID Input (`معرف المستخدم`) with Paste & Verify Button */}
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <label
                  htmlFor="modalUserIdInput"
                  className="font-bold text-on-surface"
                >
                  معرف المستخدم (User ID){" "}
                  <span className="text-rose-400">*</span>
                </label>
                <span className="text-[11px] text-on-surface-variant">
                  تأكد من دقة المعرف
                </span>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 focus-within:border-primary-container px-3 py-2 flex items-center justify-between gap-2 transition-colors">
                <input
                  id="modalUserIdInput"
                  type="text"
                  value={playerUid}
                  onChange={(e) => {
                    setPlayerUid(e.target.value);
                    setIsUidVerified(false);
                    if (uidError) setUidError(null);
                  }}
                  placeholder="ادخل ايدي المستخدم"
                  className="w-full bg-transparent text-right font-headline-md text-sm text-on-surface placeholder-on-surface-variant/60 focus:outline-none px-1.5 py-1"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if (navigator.clipboard) {
                          const text = await navigator.clipboard.readText();
                          if (text) {
                            setPlayerUid(text);
                            setIsUidVerified(false);
                            setUidError(null);
                          }
                        }
                      } catch {
                        // Ignore clipboard permission errors
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface-variant hover:text-on-surface text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    لصق
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!playerUid.trim()) {
                        setUidError("أدخل معرف المستخدم أولاً للتحقق منه.");
                        return;
                      }
                      setUidError(null);
                      setIsUidVerified(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-primary-container/15 hover:bg-primary-container/25 border border-primary-container/40 text-primary-container text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      verified
                    </span>
                    <span>تحقق</span>
                  </button>
                </div>
              </div>

              {uidError && (
                <p className="text-xs text-rose-400 font-semibold px-1">
                  {uidError}
                </p>
              )}

              {isUidVerified && playerUid.trim() && (
                <div className="rounded-xl bg-tertiary-container/15 border border-tertiary-container/35 px-3 py-2 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-tertiary font-bold">
                    <span className="material-symbols-outlined text-[16px]">
                      check_circle
                    </span>
                    <span>تم التحقق من الحساب (ID: {playerUid})</span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-tertiary-container/20 text-tertiary text-[10px] font-bold">
                    نشط
                  </span>
                </div>
              )}
            </div>

            {/* 6. Compact Order Summary Card */}
            <div className="relative z-10 rounded-2xl bg-surface-container-low border border-secondary-container/30 p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 text-primary-container font-bold pb-1.5 border-b border-secondary-container/25">
                <span className="material-symbols-outlined text-[15px]">
                  receipt_long
                </span>
                <span>تفاصيل ملخص الطلب</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">التطبيق / الخادم:</span>
                <span className="font-bold text-on-surface">
                  {modalPricing.titleText}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">الكمية المطلوبة:</span>
                <span className="font-bold text-on-surface">
                  {(parseInt(quantityInput, 10) || 0).toLocaleString("en-US")} وحدة
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-secondary-container/25">
                <span className="font-bold text-on-surface">
                  المجموع النهائي للدفع:
                </span>
                <span
                  dir="ltr"
                  className="font-headline-md text-sm font-extrabold text-primary-container"
                >
                  $ {modalPricing.totalUsd.toFixed(2)} ({modalPricing.totalEgp.toFixed(1)} ج.م)
                </span>
              </div>
            </div>

            {/* 7. Action Buttons (`شراء الآن` + `إلغاء`) */}
            <div className="relative z-10 grid grid-cols-12 gap-3 pt-1">
              <button
                type="button"
                onClick={handleConfirmPurchase}
                className="col-span-8 py-3.5 rounded-2xl bg-gradient-to-r from-primary-container via-amber-400 to-primary text-surface-container-lowest font-headline-md text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_4px_25px_rgba(255,196,0,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">
                  shopping_cart_checkout
                </span>
                <span>شراء الآن (تأكيد الطلب)</span>
              </button>

              <button
                type="button"
                onClick={closePurchaseModal}
                className="col-span-4 py-3.5 rounded-2xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/40 text-on-surface-variant hover:text-on-surface font-headline-md text-xs md:text-sm font-bold active:scale-95 transition-all cursor-pointer"
              >
                إلغاء
              </button>
            </div>

            {/* 8. Execution Speed / Working Hours Footer */}
            <div className="relative z-10 pt-2.5 border-t border-secondary-container/30 text-right pr-3 border-r-2 border-primary-container">
              {modalPricing.executionMode === "auto" ? (
                <p className="text-[11px] font-bold text-on-surface flex items-center justify-start gap-1.5 flex-wrap">
                  <span>هذا المنتج يعمل بشكل أوتوماتيكي</span>
                  <span className="text-primary-container font-extrabold">
                    24 ساعة
                  </span>
                  <span className="text-tertiary font-extrabold">✔</span>
                </p>
              ) : (
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-on-surface leading-relaxed">
                    <span>هذا المنتج يعمل بشكل يدوي </span>
                    <span className="text-rose-400 font-extrabold">
                      {modalPricing.workingHoursText}
                    </span>{" "}
                    <span className="text-tertiary font-extrabold">✔</span>
                  </p>
                  <p className="text-[11px] font-bold text-on-surface">
                    <span>يتم تنفيذ الطلب خلال </span>
                    <span className="text-primary-container font-extrabold">
                      {modalPricing.executionDurationText}
                    </span>{" "}
                    <span>✅</span>
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </UserPageLayout>
  );
}
