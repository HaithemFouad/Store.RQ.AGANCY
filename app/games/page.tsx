"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import {
  GamesGridSkeleton,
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

type GameCategoryFilter =
  | "all"
  | "mobile"
  | "battle-royale"
  | "strategy"
  | "cards";

interface GameItem {
  id: string;
  titleAr: string;
  subtitle: string;
  startingPrice: string;
  categories: Array<Exclude<GameCategoryFilter, "all">>;
  searchKeywords: string;
  imageUrl: string;
  topBadgeText: string;
  topBadgeIcon: string;
  topBadgeTone: "gold" | "purple" | "dark" | "error" | "mint";
  bottomBadgeText?: string;
  isFeatured?: boolean;
  href?: string;
  modalSubtitle: string;
  premiumPrice: string;
}

/**
 * 12 Games Catalog (Matching Stitch reference `code.html`).
 * TODO(BACKEND): Replace `GAMES_CATALOG` with `catalogService.getGames()` API call.
 */
const GAMES_CATALOG: GameItem[] = [
  {
    id: "pubg-mobile-global",
    titleAr: "ببجي العالمية (Global)",
    subtitle: "شحن شدات ببجي UC فوري بجميع الباقات الرسمية عبر ID",
    startingPrice: "19 ج.م",
    categories: ["mobile", "battle-royale"],
    searchKeywords: "ببجي موبايل العالمية pubg mobile global شدات uc",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuBL68Nrgum7D53vOy-jgfj_z7fm__v6q4oAubd2ZsBeKT9VuebOtls6Sg1NYr9PnPs9J3cbVLIeFyJjlfTXVH4u0QHbXtbPlQMjG_uarP4Jo_ozPKMZV5BVhqdmGDp8qnlPSHFHhI2i5vJI3g74J8W1SVJ1yyb-ojq06SpRgMgolquXup1Kb5Jo5fKvC2SjERRiCATM_w2rl0OUfGtpyjo94Y_hn1AI1NLXYIr-uztI",
    topBadgeText: "الأكثر طلباً ومبيعاً",
    topBadgeIcon: "local_fire_department",
    topBadgeTone: "gold",
    bottomBadgeText: "شحن مباشر ID",
    isFeatured: true,
    href: "/games/pubg-mobile-global",
    modalSubtitle: "UC شدات فوري",
    premiumPrice: "95 ج.م",
  },
  {
    id: "jawaker",
    titleAr: "جواكر (Jawaker)",
    subtitle: "شحن توكنز جواكر، باقات الباشا، اشتراكات VIP",
    startingPrice: "25 ج.م",
    categories: ["mobile", "cards"],
    searchKeywords: "جواكر jawaker توكنز باشا vip بطاقات",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAVzK6_pR4dnWAPNyjhjHxOMGRaQMrA6OMt9dgbr2-Ib3zg7f3Knmee9R3b8I7SXS_QduGPj8r318dIOtPe_6LvpbX1tC3nPLv5ytLHNfVoLDHKlTQjnm7BHR8vnEXKS98UqRLodaBVS6WTtCWu5fCHoQfNXkoTrgP3vlm_hymbHV_oFV9ykbBZiWGwKsgq11hYyNpIWbDBB3lYWfACpKQ9h4uA8WmR6rlGCvJe-R_L",
    topBadgeText: "توكنز وطربيزة",
    topBadgeIcon: "style",
    topBadgeTone: "purple",
    bottomBadgeText: "شحن فوري بالرقم التعريفي",
    modalSubtitle: "توكنز واشتراكات باشا VIP",
    premiumPrice: "120 ج.م",
  },
  {
    id: "pubg-kr-vn",
    titleAr: "ببجي (كورية وفيتنام)",
    subtitle: "شحن شدات ببجي النسخة الكورية والفيتنامية بسرعة فائقة",
    startingPrice: "35 ج.م",
    categories: ["mobile", "battle-royale"],
    searchKeywords: "ببجي كورية وفيتنامية pubg mobile korea vietnam kr vn",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAM8_dtv0RXSHQKzPu0VvBn2-zUARBtxifuZTDJmHPKjpfDU7b7zDWgxcXBa0J93mzI4XVSv9SgoFXmgJWxN2wvRfEGa4C3NGt1AFfmNJGjff442Ueq9pbwMgojgJLF_kznTHllIer5ilj6-YzzFX0b6voDmaeyEWSe-wnpFeXzjCnXXwlXo5Qn-cuMpJNVFexKZH-8fh0U3FdMfWUeEkit2Vv-eXnRMgbvaa1oFg4y",
    topBadgeText: "سيرفر كوريا وفيتنام",
    topBadgeIcon: "public",
    topBadgeTone: "dark",
    bottomBadgeText: "شحن شدات UC",
    modalSubtitle: "شحن شدات UC سيرفرات خاصة",
    premiumPrice: "160 ج.م",
  },
  {
    id: "pubg-tr",
    titleAr: "ببجي موبايل (التركية)",
    subtitle: "شحن سيرفر تركيا بأرخص سعر للشدات مع تفعيل فوري",
    startingPrice: "16 ج.م",
    categories: ["mobile", "battle-royale"],
    searchKeywords: "ببجي موبايل التركية pubg mobile tr turkey",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAE1JmnNbDnK1RUc3rVij8geg8qczY0jp_cQe90LxweMXgls3OUx2Qa_c8GpFb1JO_XY53uPAcTBUnDneQJEtMRI5Ed-0IYVPpBiRoTTRTbRIGxV6jn2HMT9QdGCdfCkSK2u46l-tsjvN7e4Qtj15UTofKZoFOLceuSs-qEOOM7kRrtmyqJkFJW1AjlP1tsAAEIrmI0O3XUP41vER9iWk1GwGH6N90KzgAEBOU3mzeQ",
    topBadgeText: "سيرفر تركيا TR",
    topBadgeIcon: "flag",
    topBadgeTone: "error",
    bottomBadgeText: "أسعار اقتصادية مخفضة",
    modalSubtitle: "شحن شدات UC تركيا",
    premiumPrice: "80 ج.م",
  },
  {
    id: "free-fire-global",
    titleAr: "فري فاير (Free Fire Global)",
    subtitle: "شحن جواهر فري فاير الرسمية بالمعرف لجميع الباقات والعضويات",
    startingPrice: "18 ج.م",
    categories: ["mobile", "battle-royale"],
    searchKeywords: "فري فاير العالمية free fire global جواهر diamonds",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDv7Z2fMLaYuJ3NhlraryqQr6cxT1F3ZzSUmSP9FcV-Xauak-aVlPQ1whl6agCOkH5Q0YaabWsFV5CB2yQp7pq_cZwYsCfAnuPE_TNn7WOpisScaZVhtP5t2e2HysX1RifG7zJOkljVO9kEU_d_Rtz59yeDgCAgumACe0V2cA8WUNOwWCDBg9kab55MeYoI2V6DyvxD1wDq8FmVVl71hbHb-wMfR7MgqSO_AMLFlnAC",
    topBadgeText: "جواهر فورية ID",
    topBadgeIcon: "diamond",
    topBadgeTone: "gold",
    bottomBadgeText: "تسليم فوري",
    modalSubtitle: "جواهر وعضويات أسبوعية وشهرية",
    premiumPrice: "90 ج.م",
  },
  {
    id: "free-fire-tr",
    titleAr: "فري فاير (سيرفر تركيا)",
    subtitle: "باقات جواهر فري فاير الحصرية لسيرفر تركيا بتخفيضات خاصة",
    startingPrice: "15 ج.م",
    categories: ["mobile", "battle-royale"],
    searchKeywords: "فري فاير التركية free fire tr turkey سيرفر تركيا",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuA2o48DG2AzUdQ5HIT7XCtbJlPduf4AmEOUsjz6sfs81onNSt3DwDsuSWstir1Wyylq6uOWpwCJ1T38kdiD30cIDZnyrwQ_x5v1KHePF-uxGQ8dsN0jyFC-67ac2_MVDZZ4Izyt9L5dAsmDFoAopOcIdwvCjHk_Jk1IESSnIqiCAL-F9iDX7LW1t_TD0wWCvS4Cp_rG5byIhUSh_qQfJMbwzvf6snPD2WGR3jG0R-s4",
    topBadgeText: "سيرفر تركيا TR",
    topBadgeIcon: "flag",
    topBadgeTone: "error",
    modalSubtitle: "جواهر سيرفر تركيا المخفضة",
    premiumPrice: "75 ج.م",
  },
  {
    id: "codm",
    titleAr: "كول أوف ديوتي (CODM)",
    subtitle: "شحن نقاط CP الرسمية للعبة Call of Duty Mobile بحساب آمن",
    startingPrice: "40 ج.م",
    categories: ["mobile", "battle-royale"],
    searchKeywords: "كول أوف ديوتي موبايل call of duty mobile codm cp كود",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAmnC8ecrfpktBeISzjSqGHVCy4TaptUtH7jpSCuA8oQQcw1u50PqXiDin76qkyUH3btiUjqlh-n1xEafucto36S0fl8iIuTF4_oPfSTMmaYpowvna-jPi1Gy1Qgm2UPge5tYqge7uqiPpIwCpA_2bRxOOI85Xje1yyhqnTNB3HR_SQj7lLglcQBJqSlUO9AcXB32I9mW0OTS6HwY2-i6D-zM5eB4St6qS5wZrcnAjZ",
    topBadgeText: "نقاط CP فوري",
    topBadgeIcon: "shield",
    topBadgeTone: "dark",
    modalSubtitle: "شحن نقاط كود CP",
    premiumPrice: "195 ج.م",
  },
  {
    id: "clash-royale",
    titleAr: "كلاش رويال (Clash Royale)",
    subtitle: "شحن جواهر كلاش رويال وتفعيل Pass Royale فوري بحسابك",
    startingPrice: "30 ج.م",
    categories: ["mobile", "strategy"],
    searchKeywords: "كلاش رويال clash royale رويال باس جواهر",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuC5bXlMSplsJzsnkYJoi4RtDWz9M3W3ebocHoZaL_5uWC1ZtrxfrmHEv4rDCFvRo3WlDpNJHG3zTqwTLHGvnhjiCOlnDjy-1XlKkMmAxcVnPlvlSMESkcUsUWEEpULS-mZdvAM6E1OB434n0U5ngd_F9v24rG54j2WpcYjmdJWoWgWCmtRAr4YbKLU5IpYL1W_PhbheMag-ZyXNnmAoanstn3_szVdoCYMlsjfMcMfr",
    topBadgeText: "جواهر ورويال باس",
    topBadgeIcon: "military_tech",
    topBadgeTone: "purple",
    modalSubtitle: "جواهر وبطاقة Pass Royale",
    premiumPrice: "150 ج.م",
  },
  {
    id: "clash-of-clans",
    titleAr: "كلاش أوف كلانس (CoC)",
    subtitle: "شحن الجواهر وبطاقة التذكرة الذهبية Gold Pass بالمعرف",
    startingPrice: "32 ج.م",
    categories: ["mobile", "strategy"],
    searchKeywords: "كلاش أوف كلانس clash of clans جولد باس جواهر قرية",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAe9ASij0zAnA6bgvdINdTvrJFIzl90As_pklCnYe9A0bUUMxmRI9TARynCcJ74bKHAofnx-y-gHe-WohA5N9HpBDw2En1sY350cfrlGDIGEqMMG3q2Z39mFrjKA_WvRqsqoizhN1lGeHza40M3PHZoyR0EwrSFaUcUCELEdkeCtjotnwf-lgzmtLiYIOw8erZ6Mk1SYxZ4JRl8uUsCiIE_Q3pnD_1aMI4zEK-E_ubr",
    topBadgeText: "جواهر وبطاقات",
    topBadgeIcon: "shield_moon",
    topBadgeTone: "dark",
    modalSubtitle: "جواهر وتذكرة جولد باس",
    premiumPrice: "175 ج.م",
  },
  {
    id: "mlbb",
    titleAr: "موبايل ليجندز (MLBB)",
    subtitle: "شحن ماسات Mobile Legends بالمعرف وسيرفر الحساب مع تسليم تلقائي",
    startingPrice: "22 ج.م",
    categories: ["mobile", "strategy"],
    searchKeywords: "موبايل ليجندز mobile legends bang bang mlbb ماسات diamonds",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuBEHlBkqXapB3heFeAUQGjvXOz_hbKRyHgrYmHqCvabxp50BPu8TgJZHiCdrfrI5AmTP1bQiJcUEsNOIaA49jyyaKxnt_ylVdnn5hN2FYZM0w20oiuKqpOVc6B-K-Xd2dJXCdDEFUbea_RrCIoPzL0AuFNtolSZwJ3dDXI_gMApoVrkOAPC72IbteSLX_B3Wwynur02rQCJWXAl4-hBwStuubJl7Yp2oAbho2y-QLvV",
    topBadgeText: "شحن ماسات فوري",
    topBadgeIcon: "auto_awesome",
    topBadgeTone: "mint",
    modalSubtitle: "ماسات وباقات العضوية الأسبوعية",
    premiumPrice: "110 ج.م",
  },
  {
    id: "whiteout-survival",
    titleAr: "وايت أوت سيرفايفل",
    subtitle: "شحن جواهر وباقات Whiteout Survival لدعم قلعتك والنجاة",
    startingPrice: "45 ج.م",
    categories: ["mobile", "strategy"],
    searchKeywords: "وايت أوت سيرفايفل whiteout survival صقيع باقات جواهر",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDIKfTFv6k2eQ2SVPkc-HHMbGPq2i2EXQCMew3znl6nuAOq6I8iUeQcayRlaKMzN8FNkzhIynPykJYDRQaDSSbQwXd5FIGf05lQFifox61v93omCIPO3J7Myg9Uw4VRigCUmrd99QDXXSLeYoJbDen_aJgWLx140fvPopBP4zOfGziw9OeKCEwxeBODMSoqF2pqfSNbxQkBgBHkR2ga9U87gqTBgAerpBUVqtaRXmhN",
    topBadgeText: "صقيع وباقات",
    topBadgeIcon: "ac_unit",
    topBadgeTone: "dark",
    modalSubtitle: "جواهر وباقات دعم القلعة",
    premiumPrice: "220 ج.م",
  },
  {
    id: "fc-mobile",
    titleAr: "إف سي موبايل (FC Mobile)",
    subtitle: "شحن نقاط FC Points الرسمية وباقات التراخيص وحزم اللاعبين",
    startingPrice: "28 ج.م",
    categories: ["mobile"],
    searchKeywords: "إف سي موبايل فيفا fc mobile fifa كوينز نقاط points",
    imageUrl:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDuKKsdlxpCXqvgfTFvHtKHu2pFNFaTqj_eUkAhjPcULSC0aPct9VXrNHH58jjPbZ3a2xLh7fulC8ChzK0od3PjOEoMmmrhOK6B0MxFejr9dr1Q9PLuGBemvLJIViLbX4mlMCEWu5TVsnBxyl4IeSt1TJbBJD-9Iyv7Myj1Qo8IAKUR5L8-wWu-4g5jm9FcqZgbak9ReGvujEPRVy3hwdhur-C4Cvvm1AATqY2xqJSW",
    topBadgeText: "نقاط FC وكوينز",
    topBadgeIcon: "sports_soccer",
    topBadgeTone: "gold",
    modalSubtitle: "نقاط FC وحزم كوينز",
    premiumPrice: "140 ج.م",
  },
];

function mapApiProductToGameItem(product: PublicStoreProduct): GameItem {
  const priceEgp =
    product.singlePrice?.sellPrice ??
    product.packages?.[0]?.sellPrice ??
    product.sellPrice ??
    0;
  const premiumEgp =
    product.packages?.[1]?.sellPrice ??
    product.packages?.[0]?.sellPrice ??
    priceEgp;
  const unit = product.currency === "EGP" ? "ج.م" : product.currency || "USD";
  const resolvedImg =
    resolveStoreAssetUrl(product.banner) || resolveStoreAssetUrl(product.logo);

  return {
    id: product.id,
    titleAr: product.name,
    subtitle: product.nameEn || product.description || "شحن فوري ومباشر",
    startingPrice: `${Number(priceEgp).toLocaleString("en-US")} ${unit}`,
    categories: ["mobile"],
    searchKeywords: `${product.name} ${product.nameEn || ""}`,
    imageUrl: resolvedImg,
    topBadgeText: product.fulfillment === "auto" ? "تسليم فوري" : "معتمد",
    topBadgeIcon: product.fulfillment === "auto" ? "bolt" : "verified",
    topBadgeTone: product.fulfillment === "auto" ? "mint" : "gold",
    bottomBadgeText: product.isAvailableForPurchase ? "متاح الآن" : "غير متاح",
    isFeatured: product.monthlySalesCount > 0,
    modalSubtitle: product.description || product.nameEn || "باقات الشحن",
    premiumPrice: `${Number(premiumEgp).toLocaleString("en-US")} ${unit}`,
  };
}

export default function GamesCatalogPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<GameCategoryFilter>("all");
  const [selectedGame, setSelectedGame] = useState<GameItem | null>(null);
  const [selectedPackageTier, setSelectedPackageTier] = useState<
    "basic" | "premium"
  >("basic");
  const [playerId, setPlayerId] = useState("");
  const [isPlayerVerified, setIsPlayerVerified] = useState(false);
  const [isLiked, setIsLiked] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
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

  const { data: sections } = useStorefrontSections();
  const matchedSectionId = useMemo(() => {
    const found = sections?.find(
      (s) => s.name.includes("ألعاب") || s.name.toLowerCase().includes("game")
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

  const apiGames = useMemo(() => {
    const rawItems = searchState.isSearchActive
      ? (searchState.data ?? [])
      : (productsQuery.data?.pages.flatMap((p) => p.items) ?? []);
    return rawItems.map(mapApiProductToGameItem);
  }, [searchState.isSearchActive, searchState.data, productsQuery.data]);

  const isCatalogLoading = searchState.isSearchActive
    ? searchState.isLoading
    : productsQuery.isLoading;

  const filteredGames = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return apiGames.filter((game) => {
      const matchesCat =
        activeFilter === "all" || game.categories.includes(activeFilter);
      const matchesQuery =
        searchState.isSearchActive ||
        !query ||
        game.titleAr.toLowerCase().includes(query) ||
        game.subtitle.toLowerCase().includes(query) ||
        game.searchKeywords.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });
  }, [apiGames, searchQuery, activeFilter, searchState.isSearchActive]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const handleCardAction = (game: GameItem) => {
    if (!isStoreProductAvailable(game.id, "games")) {
      showToast("هذا المنتج غير متاح حالياً.");
      return;
    }
    if (game.href) {
      router.push(game.href);
      return;
    }
    setSelectedGame(game);
    setSelectedPackageTier("basic");
    setPlayerId("");
    setIsPlayerVerified(false);
  };

  const handleVerifyPlayer = () => {
    if (playerId.trim().length < 5) {
      showToast("يرجى إدخال معرف لاعب صحيح يتكون من 5 أرقام على الأقل.");
      return;
    }
    setIsPlayerVerified(true);
  };

  const handleConfirmOrder = () => {
    if (!selectedGame) return;
    if (playerId.trim().length < 5) {
      showToast("يرجى إدخال معرّف اللاعب (Player ID) بشكل صحيح قبل إتمام الشحن.");
      return;
    }
    // TODO(BACKEND): Call `ordersService.createGameOrder(...)`
    const gameTitle = selectedGame.titleAr;
    const pid = playerId.trim();
    setSelectedGame(null);
    showToast(
      `جارٍ تنفيذ الشحن الفوري لـ ${gameTitle} لمعرّف: ${pid} بنجاح! ✨`
    );
  };

  return (
    <UserPageLayout showAnnouncementBar={false}>
      {toastMessage && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-5 py-3 rounded-xl bg-tertiary-container text-on-tertiary-container shadow-[0_8px_30px_rgba(0,201,120,0.4)] font-label-lg text-xs md:text-sm font-bold"
        >
          <span className="material-symbols-outlined text-[20px]">
            check_circle
          </span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Announcement & Status Ribbon */}
      <div className="w-full bg-surface-container-high/80 backdrop-blur-md rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-md border border-secondary-container/25">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container text-on-primary-container font-label-md text-label-md font-bold">
            <span className="material-symbols-outlined text-[16px]">bolt</span>
            <span>شحن تلقائي فوري</span>
          </span>
          <span className="font-body-md text-body-md text-on-surface">
            خوادم الشحن تعمل بكفاءة 100% عبر معرّف اللاعب (Player ID) مباشرةً.
          </span>
        </div>
        <div className="flex items-center gap-4 text-on-surface-variant font-label-sm text-label-sm">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-tertiary-container animate-ping" />
            <span>متوسط وقت الشحن: 14 ثانية</span>
          </span>
        </div>
      </div>

      {/* 2. Header & Breadcrumbs */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 font-label-md text-label-md text-on-surface-variant">
          <Link
            href={USER_ROUTES.homeUser}
            className="hover:text-primary transition-colors"
          >
            الرئيسية
          </Link>
          <span className="material-symbols-outlined text-[14px]">
            chevron_left
          </span>
          <span className="text-primary-container font-bold">
            الألعاب والترفيه الرقمي
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container text-secondary font-label-sm text-label-sm mb-2">
              <span className="material-symbols-outlined text-[15px]">
                sports_esports
              </span>
              <span>الكتالوج الرسمي المعتمد</span>
            </div>
            <h1 className="font-headline-xl text-headline-xl-mobile md:text-headline-xl text-on-surface font-extrabold tracking-tight">
              الألعاب والترفيه الرقمي
            </h1>
            <p className="font-body-lg text-body-md md:text-body-lg text-on-surface-variant max-w-2xl mt-2">
              شحن فوري وتلقائي على مدار 24 ساعة لجميع الألعاب العالمية بأفضل
              الأسعار الرسمية وأعلى سرعة تسليم عبر الـ ID.
            </p>
          </div>

          {/* Trust Badges */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container shadow-sm border border-secondary-container/25">
              <span className="material-symbols-outlined text-primary-container text-[20px]">
                electric_bolt
              </span>
              <div className="flex flex-col">
                <span className="font-label-md text-label-md text-on-surface">
                  تسليم فوري وآلي
                </span>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  خلال ثوانٍ معدودة
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container shadow-sm border border-secondary-container/25">
              <span className="material-symbols-outlined text-secondary text-[20px]">
                verified
              </span>
              <div className="flex flex-col">
                <span className="font-label-md text-label-md text-on-surface">
                  +12 لعبة معتمدة
                </span>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  موزع رسمي
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container shadow-sm border border-secondary-container/25">
              <span className="material-symbols-outlined text-tertiary-container text-[20px]">
                security
              </span>
              <div className="flex flex-col">
                <span className="font-label-md text-label-md text-on-surface">
                  ضمان 100%
                </span>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  حسابات آمنة
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Search & Filters Container */}
      <div className="bg-surface-container p-4 md:p-5 rounded-2xl shadow-xl flex flex-col md:flex-row gap-4 items-center justify-between border border-secondary-container/25">
        <div className="relative w-full md:w-96">
          <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن اللعبة التي تريد شحنها..."
            className="w-full h-12 pr-11 pl-10 rounded-xl bg-surface-container-high text-on-surface placeholder:text-on-surface-variant/60 font-body-md text-body-md outline-none focus:bg-surface-container-highest transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                close
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {(
            [
              { id: "all", label: "الكل" },
              { id: "mobile", label: "ألعاب الجوال" },
              { id: "battle-royale", label: "باتل رويال" },
              { id: "strategy", label: "استراتيجية" },
              { id: "cards", label: "بطاقات وتوكنز" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-4 py-2 rounded-xl font-label-md text-label-md transition-all cursor-pointer ${
                activeFilter === tab.id
                  ? "bg-primary-container text-on-primary-container font-bold shadow-md"
                  : "bg-surface-container-high text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Active Count Counter */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="font-headline-md text-headline-md text-on-surface font-bold">
            قائمة الألعاب المتاحة
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-bold">
            {filteredGames.length} لعبة
          </span>
        </div>
        <div className="text-on-surface-variant font-label-md text-label-md flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px] text-tertiary-container">
            sync
          </span>
          <span>تحديث فوري للأسعار والكميات</span>
        </div>
      </div>

      {/* 5. Games Grid (4 cols desktop, 3 tablet, 2 mobile) */}
      {isCatalogLoading ? (
        <GamesGridSkeleton count={8} />
      ) : filteredGames.length > 0 ? (
        <>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {filteredGames.map((game, index) => {
            const topBadgeStyle =
              game.topBadgeTone === "gold"
                ? "bg-primary-container text-on-primary-container"
                : game.topBadgeTone === "purple"
                  ? "bg-secondary-container text-on-secondary-container"
                  : game.topBadgeTone === "error"
                    ? "bg-error-container text-on-error-container"
                    : game.topBadgeTone === "mint"
                      ? "bg-tertiary-container text-on-tertiary-container"
                      : "bg-surface-container-highest text-on-surface";

            const isAvailable =
              catalogTick > 0
                ? isStoreProductAvailable(game.id, "games")
                : true;

            return (
              <div
                key={game.id}
                className={`group relative bg-surface-container rounded-2xl overflow-hidden flex flex-col justify-between shadow-xl transition-all duration-300 border border-secondary-container/25 ${
                  isAvailable
                    ? "hover:-translate-y-1.5"
                    : "opacity-70 grayscale-[35%]"
                }`}
              >
                {game.isFeatured && isAvailable && (
                  <div className="absolute inset-0 bg-primary-container/5 pointer-events-none group-hover:bg-primary-container/10 transition-colors" />
                )}

                <div>
                  {/* Visual Artwork Header */}
                  <div className="relative w-full h-44 overflow-hidden bg-surface-container-highest">
                    {game.imageUrl ? (
                      <Image
                        src={game.imageUrl}
                        alt={game.titleAr}
                        width={400}
                        height={176}
                        priority={index < 4}
                        className={`w-full h-full object-cover transition-transform duration-500 ${
                          isAvailable ? "group-hover:scale-105" : ""
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-primary-container">
                        <span className="material-symbols-outlined text-[48px]">
                          sports_esports
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-surface-container via-surface-container/40 to-transparent" />

                    {/* Top Badge */}
                    <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 items-end">
                      {isAvailable ? (
                        <span
                          className={`px-2.5 py-1 rounded-lg font-label-sm text-label-sm font-bold flex items-center gap-1 shadow-md ${topBadgeStyle}`}
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            {game.topBadgeIcon}
                          </span>
                          <span>{game.topBadgeText}</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg font-label-sm text-label-sm font-bold flex items-center gap-1 shadow-md bg-error-container text-on-error-container">
                          <span className="material-symbols-outlined text-[14px]">
                            block
                          </span>
                          <span>غير متاح</span>
                        </span>
                      )}
                    </div>

                    {/* Bottom Badge */}
                    {game.bottomBadgeText && (
                      <div className="absolute bottom-2.5 right-2.5">
                        <span className="px-2 py-0.5 rounded-md bg-surface-container-lowest/80 backdrop-blur-sm text-tertiary-container font-label-sm text-label-sm flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary-container" />
                          <span>{game.bottomBadgeText}</span>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-4 flex flex-col gap-2">
                    <h2 className="font-headline-md text-base md:text-headline-md font-bold text-on-surface group-hover:text-primary-container transition-colors truncate">
                      {game.titleAr}
                    </h2>
                    <p className="font-body-md text-body-md text-on-surface-variant line-clamp-1">
                      {game.subtitle}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-on-surface font-label-md text-label-md">
                      <span className="material-symbols-outlined text-[18px] text-primary-container">
                        monetization_on
                      </span>
                      <span>
                        تبدأ من:{" "}
                        <strong className="text-primary-container">
                          {game.startingPrice}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <div className="p-4 pt-0">
                  <button
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => handleCardAction(game)}
                    className={`w-full py-2.5 px-4 rounded-xl font-headline-md text-sm md:text-body-lg font-bold flex items-center justify-center gap-2 transition-all ${
                      !isAvailable
                        ? "bg-surface-container-highest text-on-surface-variant cursor-not-allowed opacity-80"
                        : game.isFeatured
                          ? "bg-primary-container text-on-primary-container group-hover:shadow-[0_0_20px_rgba(255,196,0,0.35)] cursor-pointer"
                          : "bg-surface-container-high hover:bg-primary-container text-on-surface hover:text-on-primary-container cursor-pointer"
                    }`}
                  >
                    <span>
                      {isAvailable ? "شحن اللعبة الآن" : "غير متاح حالياً"}
                    </span>
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        isAvailable
                          ? "group-hover:-translate-x-1 transition-transform"
                          : ""
                      }`}
                    >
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
        /* Empty State */
        <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container rounded-2xl border border-secondary-container/25">
          <span className="material-symbols-outlined text-[64px] text-on-surface-variant mb-3">
            search_off
          </span>
          <h3 className="font-headline-md text-headline-md text-on-surface">
            لم نتمكن من العثور على ألعاب مطابقة
          </h3>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1 max-w-sm">
            جرب البحث بكلمة أخرى مثل: ببجي، فري فاير، كلاش، جواكر أو تحقق من
            خيارات الفلتر.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveFilter("all");
            }}
            className="mt-5 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold cursor-pointer"
          >
            عرض جميع الألعاب
          </button>
        </div>
      )}

      {/* 6. Guarantee & Confidence Section */}
      <div className="bg-surface-container rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden border border-secondary-container/25">
        <div className="absolute -bottom-10 -left-10 w-64 h-64 rounded-full bg-tertiary-container/10 blur-[80px] pointer-events-none" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-surface-container-high flex items-center justify-center text-primary-container shadow-md">
              <span className="material-symbols-outlined text-[30px]">bolt</span>
            </div>
            <div>
              <h3 className="font-headline-md text-headline-md text-on-surface mb-1">
                تسليم آلي فوري خلال ثوانٍ
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant">
                ربط برمجي مباشر (API) مع خوادم الألعاب لضمان وصول الرصيد إلى
                حسابك فور إتمام الدفع دون أي انتظار.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-surface-container-high flex items-center justify-center text-secondary shadow-md">
              <span className="material-symbols-outlined text-[30px]">
                verified_user
              </span>
            </div>
            <div>
              <h3 className="font-headline-md text-headline-md text-on-surface mb-1">
                موزعون رسميون معتمدون
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant">
                جميع الشدات والجواهر أصلية 100% ومصدرها القنوات المعتمدة الرسمية
                لحماية حسابك من الحظر أو المشاكل.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-surface-container-high flex items-center justify-center text-tertiary-container shadow-md">
              <span className="material-symbols-outlined text-[30px]">
                support_agent
              </span>
            </div>
            <div>
              <h3 className="font-headline-md text-headline-md text-on-surface mb-1">
                دعم فني متخصص 24/7
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant">
                فريق خدمة عملاء محترف وجاهز للرد على استفساراتكم ومتابعة عمليات
                الشحن على مدار الساعة عبر الدردشة والواتساب.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Recharge Modal for Direct Games (Sleek Store Design — Fixed Quantity, ID & Buy Only) */}
      {selectedGame && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`شحن ${selectedGame.titleAr}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setSelectedGame(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[460px] rounded-3xl bg-surface-container border border-secondary-container/50 shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-5 md:p-6 flex flex-col gap-4 overflow-hidden"
          >
            {/* Subtle Ambient Top Glow */}
            <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-32 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />

            {/* 1. Top Modal Header */}
            <div className="relative z-10 flex items-start justify-between gap-3 pb-3 border-b border-secondary-container/30">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl overflow-hidden border border-primary-container/40 bg-surface-container-lowest shrink-0 shadow-md">
                  <Image
                    src={selectedGame.imageUrl}
                    alt={selectedGame.titleAr}
                    width={48}
                    height={48}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-headline-md text-sm md:text-base font-extrabold text-on-surface truncate">
                      {selectedGame.titleAr}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-secondary-container/60 text-secondary text-[10px] font-bold">
                      معتمد
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-tertiary mt-0.5 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-tertiary-container inline-block" />
                    <span>{selectedGame.modalSubtitle}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsLiked((prev) => !prev)}
                  aria-label="إضافة إلى المفضلة"
                  className={`w-9 h-9 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/30 flex items-center justify-center transition-all cursor-pointer ${
                    isLiked
                      ? "text-rose-500"
                      : "text-on-surface-variant hover:text-rose-400"
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[19px]"
                    style={{
                      fontVariationSettings: isLiked ? "'FILL' 1" : "'FILL' 0",
                    }}
                  >
                    favorite
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedGame(null)}
                  aria-label="إغلاق النافذة"
                  className="w-9 h-9 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/30 text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[19px]">
                    close
                  </span>
                </button>
              </div>
            </div>

            {/* 2. Quick Package Switcher (Basic / Premium) */}
            <div className="relative z-10 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedPackageTier("basic")}
                className={`p-3 rounded-2xl border text-right flex items-center justify-between transition-all cursor-pointer ${
                  selectedPackageTier === "basic"
                    ? "bg-primary-container/15 border-primary-container text-on-surface font-bold shadow"
                    : "bg-surface-container-low border-secondary-container/30 text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <span className="text-xs">باقة أساسية</span>
                <span className="text-xs font-extrabold text-primary-container">
                  {selectedGame.startingPrice}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPackageTier("premium")}
                className={`p-3 rounded-2xl border text-right flex items-center justify-between transition-all cursor-pointer ${
                  selectedPackageTier === "premium"
                    ? "bg-primary-container/15 border-primary-container text-on-surface font-bold shadow"
                    : "bg-surface-container-low border-secondary-container/30 text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <span className="text-xs">باقة مميزة</span>
                <span className="text-xs font-extrabold text-primary-container">
                  {selectedGame.premiumPrice}
                </span>
              </button>
            </div>

            {/* 3. Two Side-by-Side Fixed Boxes: `الكمية` (Read-Only) & `الإجمالي` */}
            <div className="relative z-10 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 px-4 py-3 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-on-surface-variant mb-1 flex items-center justify-between">
                  <span>الكمية</span>
                  <span className="material-symbols-outlined text-[13px] text-outline">
                    lock
                  </span>
                </span>
                <span className="font-headline-md text-sm md:text-base font-extrabold text-on-surface">
                  {selectedPackageTier === "basic"
                    ? "1 باقة أساسية"
                    : "1 باقة مميزة"}
                </span>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 px-4 py-3 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-on-surface-variant mb-1">
                  الإجمالي
                </span>
                <span className="font-headline-md text-base md:text-lg font-extrabold text-primary-container">
                  {selectedPackageTier === "basic"
                    ? selectedGame.startingPrice
                    : selectedGame.premiumPrice}
                </span>
              </div>
            </div>

            {/* 4. Player ID Input with Paste & Verify */}
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <label
                  htmlFor="gamePlayerIdInput"
                  className="font-bold text-on-surface"
                >
                  معرّف اللاعب (Player ID){" "}
                  <span className="text-rose-400">*</span>
                </label>
                <span className="text-[11px] text-on-surface-variant">
                  تأكد من دقة المعرف
                </span>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest/90 border border-secondary-container/40 focus-within:border-primary-container px-3 py-2 flex items-center justify-between gap-2 transition-colors">
                <input
                  id="gamePlayerIdInput"
                  type="text"
                  value={playerId}
                  onChange={(e) => {
                    setPlayerId(e.target.value);
                    setIsPlayerVerified(false);
                  }}
                  placeholder="ادخل ايدي اللاعب (مثال: 5123498124)"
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
                            setPlayerId(text);
                            setIsPlayerVerified(false);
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
                    onClick={handleVerifyPlayer}
                    className="px-3 py-1.5 rounded-xl bg-primary-container/15 hover:bg-primary-container/25 border border-primary-container/40 text-primary-container text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      verified
                    </span>
                    <span>تحقق</span>
                  </button>
                </div>
              </div>

              {isPlayerVerified && (
                <div className="rounded-xl bg-tertiary-container/15 border border-tertiary-container/35 px-3 py-2 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-tertiary font-bold">
                    <span className="material-symbols-outlined text-[16px]">
                      check_circle
                    </span>
                    <span>تم التحقق من الحساب (ID: {playerId})</span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-tertiary-container/20 text-tertiary text-[10px] font-bold">
                    نشط
                  </span>
                </div>
              )}
            </div>

            {/* 5. Compact Order Summary Card */}
            <div className="relative z-10 rounded-2xl bg-surface-container-low border border-secondary-container/30 p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 text-primary-container font-bold pb-1.5 border-b border-secondary-container/25">
                <span className="material-symbols-outlined text-[15px]">
                  receipt_long
                </span>
                <span>تفاصيل ملخص الطلب</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">اللعبة:</span>
                <span className="font-bold text-on-surface">
                  {selectedGame.titleAr}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">الكمية المطلوبة:</span>
                <span className="font-bold text-on-surface">
                  {selectedPackageTier === "basic"
                    ? "1 باقة أساسية"
                    : "1 باقة مميزة"}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-secondary-container/25">
                <span className="font-bold text-on-surface">
                  المجموع النهائي للدفع:
                </span>
                <span className="font-headline-md text-sm font-extrabold text-primary-container">
                  {selectedPackageTier === "basic"
                    ? selectedGame.startingPrice
                    : selectedGame.premiumPrice}
                </span>
              </div>
            </div>

            {/* 6. Action Buttons */}
            <div className="relative z-10 grid grid-cols-12 gap-3 pt-1">
              <button
                type="button"
                onClick={handleConfirmOrder}
                className="col-span-8 py-3.5 rounded-2xl bg-gradient-to-r from-primary-container via-amber-400 to-primary text-surface-container-lowest font-headline-md text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_4px_25px_rgba(255,196,0,0.3)] hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">
                  shopping_cart_checkout
                </span>
                <span>شراء الآن (تأكيد الطلب)</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedGame(null)}
                className="col-span-4 py-3.5 rounded-2xl bg-surface-container-high hover:bg-surface-bright border border-secondary-container/40 text-on-surface-variant hover:text-on-surface font-headline-md text-xs md:text-sm font-bold active:scale-95 transition-all cursor-pointer"
              >
                إلغاء
              </button>
            </div>

            {/* 7. Bottom Execution Status Footer */}
            <div className="relative z-10 pt-2.5 border-t border-secondary-container/30 text-right pr-3 border-r-2 border-primary-container">
              <p className="text-[11px] font-bold text-on-surface flex items-center justify-start gap-1.5 flex-wrap">
                <span>هذا المنتج يعمل بشكل أوتوماتيكي</span>
                <span className="text-primary-container font-extrabold">
                  24 ساعة
                </span>
                <span className="text-tertiary font-extrabold">✔</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </UserPageLayout>
  );
}
