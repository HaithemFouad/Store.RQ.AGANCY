"use client";

import type {
  ProductField,
  ProductFulfillmentType,
  ProductOpeningType,
  ProductPackage,
  ProductPricingType,
  ProductServer,
} from "@/lib/types/admin-store";

interface PurchaseModalPreviewProps {
  productName: string;
  logo: string;
  openingType: ProductOpeningType;
  pricingType: ProductPricingType;
  fulfillment: ProductFulfillmentType;
  fields: ProductField[];
  singlePrice?: { sellPrice: number; costPrice: number };
  packages?: ProductPackage[];
  servers?: ProductServer[];
  activeServerId?: string;
}

export function PurchaseModalPreview({
  productName,
  logo,
  openingType,
  pricingType,
  fulfillment,
  fields,
  singlePrice,
  packages,
  servers,
  activeServerId,
}: PurchaseModalPreviewProps) {
  const isImage =
    logo.startsWith("http") || logo.startsWith("blob:") || logo.startsWith("/");

  const selectedServer =
    openingType === "server_first"
      ? servers?.find((s) => s.id === activeServerId) ?? servers?.[0]
      : undefined;

  const samplePackage =
    selectedServer?.packages.find((p) => p.isActive) ??
    selectedServer?.packages[0] ??
    packages?.find((p) => p.isActive) ??
    packages?.[0];

  const displayPrice =
    openingType !== "server_first" && pricingType === "single"
      ? singlePrice?.sellPrice ?? 0
      : samplePackage?.sellPrice ?? 0;

  return (
    <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/70 overflow-hidden shadow-xl">
      <div className="px-4 py-3 bg-surface-container-high/60 border-b border-surface-container-highest/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" />
          <span className="text-label-md font-bold text-on-surface">
            معاينة حية لنافذة شراء العميل
          </span>
        </div>
        <span className="text-[11px] px-2 py-0.5 rounded-md bg-surface-container text-secondary">
          نافذة تفاعلية
        </span>
      </div>

      <div className="p-4 space-y-4">
        {/* Product Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-surface-container-high border border-surface-container-highest flex items-center justify-center shrink-0 overflow-hidden">
              {isImage ? (
                <img
                  src={logo}
                  alt={productName || "شعار المنتج"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="material-symbols-outlined text-primary-container text-[24px]">
                  {logo || "inventory_2"}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-body-md text-on-surface truncate">
                {productName || "اسم المنتج"}
              </h4>
              <p className="text-[11px] text-secondary truncate">
                {openingType === "server_first"
                  ? "اختيار السيرفر ثم الباقة"
                  : openingType === "packages_page"
                    ? "شحن فوري عبر صفحة الباقات"
                    : openingType === "custom"
                      ? "منتج مرن بخانات مخصصة"
                      : "نافذة شراء مباشرة"}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tertiary/15 text-tertiary text-[10px] font-bold shrink-0">
            <span className="material-symbols-outlined text-[13px]">bolt</span>
            {fulfillment === "manual" ? "تسليم يدوي" : "تسليم فوري"}
          </span>
        </div>

        {/* Server Pills Preview if server_first */}
        {openingType === "server_first" && servers && servers.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-secondary">
              السيرفر المختار:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {servers.map((srv) => {
                const isSelected = srv.id === selectedServer?.id;
                return (
                  <span
                    key={srv.id}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      isSelected
                        ? "bg-primary-container text-on-primary border-primary-container"
                        : "bg-surface-container text-secondary border-surface-container-highest"
                    }`}
                  >
                    {srv.name}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Fields List */}
        <div className="space-y-3">
          {fields.length === 0 ? (
            <div className="p-4 rounded-xl bg-surface-container border border-dashed border-surface-container-highest text-center text-body-sm text-secondary">
              لا توجد خانات إدخال مضافة بعد. أضف خانات من القوالب أو خانة مخصصة.
            </div>
          ) : (
            fields
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((field) => (
                <div key={field.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-bold text-on-surface">
                      {field.label || "خانة بدون عنوان"}
                      {field.required && (
                        <span className="text-error mr-1">*</span>
                      )}
                    </span>
                    {(field.min !== undefined || field.max !== undefined) && (
                      <span className="text-[10px] text-secondary">
                        {field.min ?? 0} - {field.max ?? "∞"}
                      </span>
                    )}
                  </div>

                  {field.kind === "select" ? (
                    <select
                      disabled
                      className="w-full h-10 px-3 rounded-xl bg-surface-container text-secondary text-body-sm border border-surface-container-highest"
                    >
                      {(field.options && field.options.length > 0
                        ? field.options
                        : ["خيار افتراضي"]
                      ).map((opt, idx) => (
                        <option key={idx}>{opt}</option>
                      ))}
                    </select>
                  ) : field.kind === "notes" ? (
                    <textarea
                      disabled
                      rows={2}
                      placeholder={field.placeholder || "أدخل ملاحظاتك..."}
                      className="w-full p-2.5 rounded-xl bg-surface-container text-secondary text-body-sm border border-surface-container-highest resize-none"
                    />
                  ) : (
                    <input
                      type={
                        field.kind === "quantity" ||
                        field.kind === "amount" ||
                        field.kind === "number"
                          ? "number"
                          : "text"
                      }
                      disabled
                      placeholder={field.placeholder || "أدخل القيمة..."}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container text-secondary text-body-sm border border-surface-container-highest"
                    />
                  )}
                </div>
              ))
          )}
        </div>

        {/* Price Summary Box */}
        <div className="p-3 rounded-xl bg-surface-container border border-surface-container-highest flex items-center justify-between">
          <div>
            <p className="text-[11px] text-secondary">
              {pricingType === "single" && openingType !== "server_first"
                ? "السعر الثابت للمنتج"
                : samplePackage
                  ? `الباقة المختارة: ${samplePackage.name}`
                  : "السعر الإجمالي"}
            </p>
            {samplePackage?.bonus && (
              <p className="text-[11px] text-tertiary font-bold">
                {samplePackage.bonus}
              </p>
            )}
          </div>
          <p className="font-bold text-title-md text-primary-container">
            {displayPrice.toLocaleString("en-US")} ج.م
          </p>
        </div>

        <button
          type="button"
          disabled
          className="w-full h-11 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg flex items-center justify-center gap-2 opacity-95"
        >
          <span className="material-symbols-outlined text-[18px]">bolt</span>
          تأكيد الشحن الفوري الآن
        </button>
        <p className="text-center text-[11px] text-tertiary">
          دفع آمن ومحمي 100% عبر ركن روقان
        </p>
      </div>
    </div>
  );
}
