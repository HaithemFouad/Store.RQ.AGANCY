"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { SafeImage } from "@/components/store/SafeImage";
import { USER_ROUTES } from "@/data/user-data";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  clearCustomerFavoritesApi,
  fetchCustomerFavoritesApi,
  removeCustomerFavoriteApi,
  type CustomerFavoriteItem,
} from "@/lib/api/customer-favorites";
import {
  DEFAULT_PRODUCT_ICON,
  resolveMaterialIconName,
  resolveStoreAssetUrl,
} from "@/lib/api/storefront";
import type { DemoUser } from "@/types/store";

type FulfillmentFilter = "all" | "automatic" | "manual";
type SortOption = "recent" | "popular" | "alpha";

function mapCustomerToUser(customer: CustomerProfile): DemoUser {
  const formatted = Number(customer.walletBalance || 0).toLocaleString(
    "en-US",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  );
  const unit = customer.currency === "EGP" ? "ج.م" : customer.currency || "USD";
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name: customer.displayName,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username || customer.customerCode,
    walletBalance: `${formatted} ${unit}`,
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

export default function FavoritesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [favorites, setFavorites] = useState<CustomerFavoriteItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FulfillmentFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "info" | "remove";
  } | null>(null);

  const triggerToast = (text: string, type: "info" | "remove" = "info") => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const me = await getCustomerMeApi();
      if (!me) {
        router.replace("/login");
        return;
      }
      setSidebarUser(mapCustomerToUser(me.customer));
      const items = await fetchCustomerFavoritesApi();
      setFavorites(items);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "تعذر تحميل قائمة المفضلة."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const automaticCount = useMemo(
    () => favorites.filter((item) => item.fulfillment === "automatic").length,
    [favorites]
  );

  const manualCount = useMemo(
    () => favorites.filter((item) => item.fulfillment === "manual").length,
    [favorites]
  );

  const filteredAndSortedFavorites = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = favorites.filter((item) => {
      const matchesCat =
        activeFilter === "all" || item.fulfillment === activeFilter;
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.nameEn.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.sectionName.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "popular") {
        return b.monthlySalesCount - a.monthlySalesCount;
      }
      if (sortBy === "alpha") {
        return a.name.localeCompare(b.name, "ar");
      }
      return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
    });
  }, [favorites, activeFilter, searchQuery, sortBy]);

  const handleRemoveFavorite = async (product: CustomerFavoriteItem) => {
    if (busyId) return;
    setBusyId(product.id);
    try {
      await removeCustomerFavoriteApi(product.id);
      setFavorites((prev) => prev.filter((item) => item.id !== product.id));
      triggerToast(`تمت إزالة "${product.name}" من المفضلة بنجاح`, "remove");
    } catch (err) {
      triggerToast(
        err instanceof Error ? err.message : "تعذر إزالة المنتج.",
        "remove"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    if (favorites.length === 0 || busyId) return;
    setBusyId("ALL");
    try {
      await clearCustomerFavoritesApi();
      setFavorites([]);
      triggerToast("تم تفريغ قائمة المفضلة بالكامل", "remove");
    } catch (err) {
      triggerToast(
        err instanceof Error ? err.message : "تعذر تفريغ المفضلة.",
        "remove"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleShareList = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        triggerToast("تم نسخ رابط المفضلة إلى الحافظة بنجاح ✨", "info");
      } else {
        triggerToast("رابط القائمة جاهز للمشاركة!", "info");
      }
    } catch {
      triggerToast("رابط القائمة جاهز للمشاركة!", "info");
    }
  };

  return (
    <UserPageLayout user={sidebarUser}>
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none"
        >
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-headline-md flex items-center gap-2 shadow-2xl backdrop-blur-md pointer-events-auto transition-all ${
              toastMessage.type === "remove"
                ? "bg-error-container text-on-error-container shadow-[0_4px_20px_rgba(255,180,171,0.25)]"
                : "bg-surface-container-high text-on-surface border border-primary-container/30 shadow-xl"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {toastMessage.type === "remove"
                ? "delete_outline"
                : "check_circle"}
            </span>
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md bg-surface-container/60 p-space-md rounded-2xl border border-surface-container-highest/30">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-on-surface-variant">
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
              منتجاتي المفضلة
            </span>
          </div>
          <h1 className="font-headline-lg text-xl md:text-2xl font-black text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-error text-[26px]">
              favorite
            </span>
            <span>منتجاتي المفضلة</span>
          </h1>
          <p className="text-xs text-on-surface-variant">
            وصول سريع للمنتجات والخدمات التي قمت بحفظها في حسابك
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleShareList()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs font-bold hover:bg-surface-bright transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">share</span>
            <span>مشاركة القائمة</span>
          </button>
          {favorites.length > 0 && (
            <button
              type="button"
              disabled={busyId === "ALL"}
              onClick={() => void handleClearAll()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-error-container/30 text-error text-xs font-bold hover:bg-error-container/50 transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">
                delete_sweep
              </span>
              <span>تفريغ الكل</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Search */}
      {!loading && !loadError && favorites.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", `الكل (${favorites.length})`],
                ["automatic", `شحن تلقائي (${automaticCount})`],
                ["manual", `تنفيذ يدوي (${manualCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveFilter(key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeFilter === key
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في المفضلة..."
              className="h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="ترتيب المفضلة"
              className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs text-on-surface focus:outline-none cursor-pointer"
            >
              <option value="recent">الأحدث إضافة</option>
              <option value="popular">الأكثر طلباً</option>
              <option value="alpha">ترتيب أبجدي</option>
            </select>
          </div>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-52 rounded-2xl bg-surface-container-low border border-surface-container-highest/40"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-3xl border border-error/30 bg-surface-container-low p-10 text-center space-y-4">
          <span className="material-symbols-outlined text-[40px] text-error">
            error
          </span>
          <p className="font-bold text-sm text-on-surface">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              refresh
            </span>
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : favorites.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary-container/30 bg-surface-container-low p-12 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-error/10 border border-error/25 flex items-center justify-center text-error">
            <span className="material-symbols-outlined text-[34px]">
              heart_broken
            </span>
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-headline-md text-base font-black text-on-surface">
              لا توجد منتجات في المفضلة بعد
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              تصفح أقسام المتجر وأضف المنتجات التي تستخدمها باستمرار للوصول
              إليها بضغطة واحدة.
            </p>
          </div>
          <Link
            href={USER_ROUTES.homeUser}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black"
          >
            <span className="material-symbols-outlined text-[18px]">
              storefront
            </span>
            <span>تصفح المتجر</span>
          </Link>
        </div>
      ) : filteredAndSortedFavorites.length === 0 ? (
        <div className="rounded-2xl bg-surface-container p-10 text-center space-y-2">
          <p className="font-bold text-sm text-on-surface">
            لا توجد نتائج مطابقة لبحثك
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveFilter("all");
            }}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-bold cursor-pointer"
          >
            إعادة ضبط البحث
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAndSortedFavorites.map((item) => (
            <div
              key={item.id}
              className="group rounded-2xl bg-surface-container-low border border-surface-container-highest/50 hover:border-primary-container/40 p-5 flex flex-col justify-between gap-4 shadow-xl transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container shrink-0 overflow-hidden">
                      <SafeImage
                        src={resolveStoreAssetUrl(item.logo)}
                        alt={item.name}
                        width={48}
                        height={48}
                        fallbackIcon={resolveMaterialIconName(
                          item.logo,
                          DEFAULT_PRODUCT_ICON
                        )}
                        iconClassName="material-symbols-outlined text-[24px] text-primary-container"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-headline-sm text-sm font-black text-on-surface truncate">
                        {item.name}
                      </h3>
                      <span className="text-[11px] text-secondary font-bold">
                        {item.sectionName}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleRemoveFavorite(item)}
                    aria-label={`إزالة ${item.name} من المفضلة`}
                    className="w-8 h-8 rounded-xl bg-surface-container-high text-error hover:bg-error-container/40 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      delete
                    </span>
                  </button>
                </div>

                {item.description && (
                  <p className="text-xs text-on-surface-variant line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-surface-container-highest/40 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[10px] text-on-surface-variant">
                    يبدأ من
                  </span>
                  <strong className="font-mono text-sm font-black text-primary-container">
                    {item.sellPrice.toLocaleString("en-US")} {item.currency}
                  </strong>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    item.fulfillment === "automatic"
                      ? "bg-tertiary/15 text-tertiary"
                      : "bg-secondary/15 text-secondary"
                  }`}
                >
                  {item.fulfillment === "automatic" ? "شحن آلي" : "تنفيذ يدوي"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </UserPageLayout>
  );
}
