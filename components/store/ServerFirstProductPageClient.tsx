"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppFooter, InPageFooterNote } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { WhatsAppFloatingButton } from "@/components/layout/WhatsAppFloatingButton";
import { SafeImage } from "@/components/store/SafeImage";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import { customerFetch } from "@/lib/api/customer-client";
import {
  resolveMaterialIconName,
  resolveStoreAssetUrl,
  type PublicStoreProduct,
  type PublicStoreSection,
} from "@/lib/api/storefront";
import type { DemoUser } from "@/types/store";

interface ServerFirstProductPageClientProps {
  section: PublicStoreSection;
  product: PublicStoreProduct;
}

function formatWalletBalance(balance: number, currency: string): string {
  const formatted = Number(balance || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const unit = currency === "EGP" ? "ج.م" : currency || "USD";
  return `${formatted} ${unit}`;
}

function formatPrice(val: number): string {
  return `${Number(val.toFixed(2))} ج.م`;
}

function mapCustomerToSidebarUser(customer: CustomerProfile): DemoUser {
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name:
      customer.displayName ||
      `${customer.firstName} ${customer.lastName}`.trim() ||
      customer.username,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username,
    walletBalance: formatWalletBalance(
      customer.walletBalance ?? 0,
      customer.currency
    ),
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

export function ServerFirstProductPageClient({
  section,
  product,
}: ServerFirstProductPageClientProps) {
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [guestMobileOpen, setGuestMobileOpen] = useState(false);
  const [guestDesktopOpen, setGuestDesktopOpen] = useState(true);

  const servers = useMemo(
    () => (Array.isArray(product.servers) ? product.servers : []),
    [product.servers]
  );
  const [selectedServerId, setSelectedServerId] = useState<string>(
    servers[0]?.id ?? ""
  );
  const activeServer = useMemo(
    () => servers.find((s) => s.id === selectedServerId) ?? servers[0],
    [servers, selectedServerId]
  );

  const activePackages = useMemo(
    () =>
      (activeServer?.packages ?? []).filter((pkg) => pkg.isActive !== false),
    [activeServer]
  );
  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    activePackages[0]?.id ?? ""
  );
  const activePackage = useMemo(
    () =>
      activePackages.find((p) => p.id === selectedPackageId) ??
      activePackages[0],
    [activePackages, selectedPackageId]
  );

  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCustomerMeApi()
      .then((res) => {
        if (active && res?.customer) {
          setCustomer(res.customer);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const productImageUrl =
    resolveStoreAssetUrl(product.banner) || resolveStoreAssetUrl(product.logo);
  const sectionHref = `/store/${encodeURIComponent(section.slug || section.id)}`;

  const handleServerPick = (serverId: string) => {
    setSelectedServerId(serverId);
    const srv = servers.find((s) => s.id === serverId);
    const firstPkg = (srv?.packages ?? []).find((p) => p.isActive !== false);
    setSelectedPackageId(firstPkg?.id ?? "");
    setOrderError(null);
    setOrderSuccess(null);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !activeServer || !activePackage) return;
    setOrderError(null);
    setOrderSuccess(null);

    if (!customer) {
      setOrderError("يرجى تسجيل الدخول أولاً لإتمام الطلب.");
      return;
    }

    const params: Record<string, string | number | boolean> = {};
    for (const f of product.fields ?? []) {
      const val = (fieldValues[f.id] ?? "").trim();
      if (f.required && !val) {
        setOrderError(`يرجى إدخال ${f.label}`);
        return;
      }
      if (val) {
        params[f.id] = val;
      }
    }

    setSubmitting(true);
    try {
      const res = await customerFetch(
        "/orders",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storeProductId: product.id,
            quantity: 1,
            serverId: activeServer.id,
            packageId: activePackage.id,
            params,
          }),
        },
        { skipAuthRedirect: true }
      );
      const json = (await res.json().catch(() => ({}))) as {
        message?: string;
        order?: { orderNumber?: string };
      };
      if (!res.ok) {
        throw new Error(json.message || "تعذر إتمام الطلب، يرجى المحاولة لاحقاً.");
      }
      setOrderSuccess(
        json.message ||
          `تم استلام طلبك بنجاح${json.order?.orderNumber ? ` (${json.order.orderNumber})` : ""}.`
      );
    } catch (err) {
      setOrderError(
        err instanceof Error ? err.message : "تعذر إتمام الطلب، يرجى المحاولة."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const sidebarUser = customer ? mapCustomerToSidebarUser(customer) : null;

  const content = (
    <div className="space-y-6 py-6 px-4 sm:px-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-body-sm text-on-surface-variant">
        <Link href="/" className="hover:text-primary transition-colors">
          الرئيسية
        </Link>
        <span>/</span>
        <Link
          href={sectionHref}
          className="hover:text-primary transition-colors"
        >
          {section.name}
        </Link>
        <span>/</span>
        <span className="text-on-surface font-bold">{product.name}</span>
      </nav>

      {/* Product Header */}
      <div className="p-5 rounded-2xl bg-surface-container border border-secondary-container/25 flex flex-col sm:flex-row items-center gap-5">
        <div className="w-24 h-24 rounded-2xl overflow-hidden bg-surface-container-highest shrink-0 flex items-center justify-center">
          <SafeImage
            src={productImageUrl}
            alt={product.name}
            width={96}
            height={96}
            fallbackIcon={resolveMaterialIconName(product.logo, "inventory_2")}
            iconClassName="material-symbols-outlined text-[40px] text-primary-container"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 text-center sm:text-right space-y-1">
          <h1 className="font-headline-md text-headline-sm font-bold text-on-surface">
            {product.name}
          </h1>
          <p className="text-body-md text-on-surface-variant">
            {product.description}
          </p>
          <p className="text-label-md text-primary-container font-bold">
            {servers.length} سيرفر متاح • اختر السيرفر المناسب ثم الباقة
          </p>
        </div>
      </div>

      {/* Servers Grid (all sharing the uploaded product image) */}
      <section className="space-y-3">
        <h2 className="font-title-md text-title-md font-bold text-on-surface">
          1. اختر السيرفر
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {servers.map((srv) => {
            const isSelected = activeServer?.id === srv.id;
            const pkgs = (srv.packages ?? []).filter(
              (p) => p.isActive !== false
            );
            const minPrice =
              pkgs.length > 0
                ? Math.min(...pkgs.map((p) => p.sellPrice))
                : 0;

            return (
              <button
                key={srv.id}
                type="button"
                onClick={() => handleServerPick(srv.id)}
                className={`p-4 rounded-2xl border text-right transition-all cursor-pointer flex items-center gap-3.5 ${
                  isSelected
                    ? "bg-primary-container/15 border-primary-container shadow-[0_0_20px_rgba(245,158,11,0.18)]"
                    : "bg-surface-container border-surface-container-highest hover:bg-surface-container-high"
                }`}
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-surface-container-highest shrink-0 flex items-center justify-center">
                  <SafeImage
                    src={productImageUrl}
                    alt={srv.name}
                    width={64}
                    height={64}
                    fallbackIcon={resolveMaterialIconName(
                      product.logo,
                      "dns"
                    )}
                    iconClassName="material-symbols-outlined text-[28px] text-primary-container"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-title-sm text-on-surface truncate">
                      {srv.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-tertiary/15 text-tertiary shrink-0">
                      {srv.deliveryType === "auto" ? "فوري تلقائي" : "يدوي"}
                    </span>
                  </div>
                  <p className="text-body-sm text-secondary">
                    {pkgs.length} باقة • تبدأ من{" "}
                    <span className="text-primary-container font-bold">
                      {formatPrice(minPrice)}
                    </span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Packages + Checkout Form for Selected Server */}
      {activeServer && (
        <form
          onSubmit={handlePlaceOrder}
          className="p-5 rounded-2xl bg-surface-container border border-surface-container-highest space-y-5"
        >
          <div className="space-y-3">
            <h2 className="font-title-md text-title-md font-bold text-on-surface">
              2. اختر الباقة ({activeServer.name})
            </h2>
            {activePackages.length === 0 ? (
              <p className="text-body-sm text-secondary">
                لا توجد باقات متاحة في هذا السيرفر حالياً.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activePackages.map((pkg) => {
                  const isSelected = activePackage?.id === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPackageId(pkg.id)}
                      className={`p-3.5 rounded-xl border text-right transition-all cursor-pointer space-y-1 ${
                        isSelected
                          ? "bg-primary-container/15 border-primary-container"
                          : "bg-surface-container-low border-surface-container-highest hover:bg-surface-container-high"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-body-md text-on-surface">
                          {pkg.name}
                        </span>
                        {pkg.bonus && (
                          <span className="px-2 py-0.5 rounded bg-tertiary/15 text-tertiary text-[10px] font-bold">
                            +{pkg.bonus}
                          </span>
                        )}
                      </div>
                      <p className="text-body-sm text-secondary">
                        {pkg.amount}
                      </p>
                      <p className="font-bold text-title-sm text-primary-container">
                        {formatPrice(pkg.sellPrice)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {(product.fields ?? []).length > 0 && (
            <div className="space-y-3">
              <h2 className="font-title-md text-title-md font-bold text-on-surface">
                3. بيانات الشحن
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(product.fields ?? []).map((field) => (
                  <div key={field.id}>
                    <label className="block text-label-md font-bold text-on-surface mb-1.5">
                      {field.label}{" "}
                      {field.required && <span className="text-error">*</span>}
                    </label>
                    <input
                      type={field.kind === "number" ? "number" : "text"}
                      required={field.required}
                      placeholder={field.placeholder}
                      value={fieldValues[field.id] ?? ""}
                      onChange={(e) =>
                        setFieldValues((prev) => ({
                          ...prev,
                          [field.id]: e.target.value,
                        }))
                      }
                      className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-highest focus:outline-none focus:ring-1 focus:ring-primary-container"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {orderError && (
            <div className="p-3 rounded-xl bg-error/15 border border-error/30 text-error text-body-sm font-bold">
              {orderError}
            </div>
          )}
          {orderSuccess && (
            <div className="p-3 rounded-xl bg-tertiary/15 border border-tertiary/30 text-tertiary text-body-sm font-bold">
              {orderSuccess}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-surface-container-highest/50">
            <div>
              <p className="text-body-sm text-secondary">الإجمالي المطلوب</p>
              <p className="font-headline-sm text-headline-sm font-bold text-primary-container">
                {activePackage ? formatPrice(activePackage.sellPrice) : "—"}
              </p>
            </div>
            <button
              type="submit"
              disabled={submitting || !activePackage}
              className="px-6 py-3 rounded-xl bg-primary-container hover:brightness-105 text-on-primary font-bold text-label-lg transition-all cursor-pointer disabled:opacity-50"
            >
              {submitting ? "جاري تنفيذ الطلب..." : "تأكيد الشراء الآن"}
            </button>
          </div>
        </form>
      )}
    </div>
  );

  if (sidebarUser) {
    return (
      <UserPageLayout maxWidthClass="max-w-[1200px]" user={sidebarUser}>
        {content}
      </UserPageLayout>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <AppSidebar
        isOpenMobile={guestMobileOpen}
        onCloseMobile={() => setGuestMobileOpen(false)}
        isOpenDesktop={guestDesktopOpen}
      />
      <div
        className={`min-h-screen flex flex-col justify-between transition-[margin] duration-300 ease-in-out ${
          guestDesktopOpen ? "md:mr-[280px]" : "md:mr-0"
        }`}
      >
        <div>
          <AppHeader
            onOpenMobileSidebar={() => setGuestMobileOpen(true)}
            onToggleDesktopSidebar={() => setGuestDesktopOpen((prev) => !prev)}
            isDesktopSidebarOpen={guestDesktopOpen}
          />
          <main className="max-w-[1200px] mx-auto">{content}</main>
        </div>
        <div className="px-4 sm:px-6 pb-6">
          <InPageFooterNote />
          <AppFooter />
        </div>
      </div>
      <WhatsAppFloatingButton />
    </div>
  );
}
