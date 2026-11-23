"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmArchiveDeleteModal } from "@/components/admin/store/ConfirmArchiveDeleteModal";
import { SectionDrawer } from "@/components/admin/store/SectionDrawer";
import { SectionStatusBadge } from "@/components/admin/store/StoreBadges";
import { SafeImage } from "@/components/store/SafeImage";
import {
  AdminCategoriesApiError,
  createAdminCategoryApi,
  deleteOrArchiveAdminCategoryApi,
  fetchAdminCategoriesApi,
  reorderAdminCategoriesApi,
  updateAdminCategoryApi,
} from "@/lib/api/admin-categories";
import {
  resolveMaterialIconName,
  resolveStoreAssetUrl,
} from "@/lib/api/storefront";
import type { StoreSection, StoreSectionInput } from "@/lib/types/admin-store";

type SectionFilter =
  | "all"
  | "available"
  | "unavailable"
  | "hidden"
  | "archived";
type ViewMode = "grid" | "list";

export default function AdminStoreSectionsPage() {
  const queryClient = useQueryClient();
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SectionFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingSection, setEditingSection] = useState<StoreSection | null>(
    null
  );

  // Archive / Delete modal state
  const [targetSection, setTargetSection] = useState<StoreSection | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  const loadSections = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchAdminCategoriesApi();
      setSections(data);
    } catch (err) {
      setSections([]);
      if (err instanceof AdminCategoriesApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("تعذر الاتصال بالخادم لتحميل أقسام المتجر.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSections();
  }, [loadSections]);

  const filteredSections = useMemo(() => {
    return sections.filter((sec) => {
      const visible = sec.isVisible ?? sec.isActive;
      if (statusFilter === "available" && (sec.isArchived || !visible || !sec.isActive)) {
        return false;
      }
      if (statusFilter === "unavailable" && (sec.isArchived || !visible || sec.isActive)) {
        return false;
      }
      if (statusFilter === "hidden" && (sec.isArchived || visible)) {
        return false;
      }
      if (statusFilter === "archived" && !sec.isArchived) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          sec.name.toLowerCase().includes(q) ||
          sec.description.toLowerCase().includes(q) ||
          sec.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sections, statusFilter, search]);

  const totalProducts = useMemo(
    () => sections.reduce((sum, s) => sum + s.productsCount, 0),
    [sections]
  );
  const activeSectionsCount = useMemo(
    () =>
      sections.filter(
        (s) => !s.isArchived && (s.isVisible ?? s.isActive) && s.isActive
      ).length,
    [sections]
  );
  const unavailableSectionsCount = useMemo(
    () =>
      sections.filter(
        (s) => !s.isArchived && (s.isVisible ?? s.isActive) && !s.isActive
      ).length,
    [sections]
  );
  const hiddenSectionsCount = useMemo(
    () =>
      sections.filter((s) => !s.isArchived && !(s.isVisible ?? s.isActive))
        .length,
    [sections]
  );

  const handleOpenCreate = () => {
    setDrawerMode("create");
    setEditingSection(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (sec: StoreSection) => {
    setDrawerMode("edit");
    setEditingSection(sec);
    setDrawerOpen(true);
  };

  const handleDrawerSubmit = async (input: StoreSectionInput) => {
    setActionError(null);
    if (drawerMode === "create") {
      await createAdminCategoryApi(input);
    } else if (editingSection) {
      await updateAdminCategoryApi(editingSection.id, input);
    }
    await loadSections();
    await queryClient.invalidateQueries({ queryKey: ["storefront"] });
  };

  const handleToggleStatus = async (sec: StoreSection) => {
    setActionError(null);
    try {
      await updateAdminCategoryApi(sec.id, {
        isActive: !sec.isActive,
        isArchived: false,
      });
      await loadSections();
      await queryClient.invalidateQueries({ queryKey: ["storefront"] });
    } catch (err) {
      setActionError(
        err instanceof AdminCategoriesApiError
          ? err.message
          : "تعذر تحديث حالة القسم عبر الخادم."
      );
    }
  };

  const handleToggleVisibility = async (sec: StoreSection) => {
    setActionError(null);
    const currentVisible = sec.isVisible ?? sec.isActive;
    try {
      await updateAdminCategoryApi(sec.id, {
        isVisible: !currentVisible,
        isArchived: false,
      });
      await loadSections();
      await queryClient.invalidateQueries({ queryKey: ["storefront"] });
    } catch (err) {
      setActionError(
        err instanceof AdminCategoriesApiError
          ? err.message
          : "تعذر تحديث ظهور القسم عبر الخادم."
      );
    }
  };

  const handleMoveSection = async (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    setActionError(null);
    const copy = [...sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    try {
      const reordered = await reorderAdminCategoriesApi(
        copy.map((s) => s.id)
      );
      setSections(reordered);
    } catch (err) {
      setActionError(
        err instanceof AdminCategoriesApiError
          ? err.message
          : "تعذر إعادة ترتيب الأقسام عبر الخادم."
      );
    }
  };

  const handleConfirmDeleteOrArchive = async () => {
    if (!targetSection) return;
    setSubmittingAction(true);
    setActionError(null);
    try {
      await deleteOrArchiveAdminCategoryApi(targetSection.id);
      setTargetSection(null);
      await loadSections();
    } catch (err) {
      setTargetSection(null);
      setActionError(
        err instanceof AdminCategoriesApiError
          ? err.message
          : "تعذر حذف أو أرشفة القسم عبر الخادم."
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-bold text-headline-sm text-on-surface">
              المتجر
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[11px] font-bold">
              إدارة الكتالوج والأقسام
            </span>
          </div>
          <p className="text-body-md text-secondary mt-1">
            إدارة أقسام المتجر الرئيسية وترتيب ظهورها الفوري والتحكم الكامل في المنتجات التابعة لها.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg hover:brightness-105 transition-all cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            إضافة قسم جديد
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex items-center justify-between">
          <div>
            <p className="text-label-md text-secondary">إجمالي الأقسام</p>
            <p className="text-headline-sm font-bold text-on-surface mt-1">
              {sections.length}{" "}
              <span className="text-body-sm font-normal text-secondary">
                أقسام رئيسية
              </span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary">
            <span className="material-symbols-outlined">grid_view</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex items-center justify-between">
          <div>
            <p className="text-label-md text-secondary">إجمالي المنتجات</p>
            <p className="text-headline-sm font-bold text-primary-container mt-1">
              {totalProducts}{" "}
              <span className="text-body-sm font-normal text-secondary">
                منتج مسجل
              </span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary-container/15 flex items-center justify-center text-primary-container">
            <span className="material-symbols-outlined">inventory_2</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex items-center justify-between">
          <div>
            <p className="text-label-md text-secondary">أقسام مفعلة ونشطة</p>
            <p className="text-headline-sm font-bold text-tertiary mt-1">
              {activeSectionsCount}{" "}
              <span className="text-body-sm font-normal text-secondary">
                معروضة للزوار
              </span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-tertiary/15 flex items-center justify-center text-tertiary">
            <span className="material-symbols-outlined">check_circle</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex items-center justify-between">
          <div>
            <p className="text-label-md text-secondary">أقسام مخفية / مسودة</p>
            <p className="text-headline-sm font-bold text-on-surface mt-1">
              {hiddenSectionsCount}{" "}
              <span className="text-body-sm font-normal text-secondary">
                غير مرئي للعملاء
              </span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary">
            <span className="material-symbols-outlined">visibility_off</span>
          </div>
        </div>
      </div>

      {/* Toolbar: Search, Filter, View Toggle */}
      <div className="p-3.5 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-secondary text-[20px]">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن قسم أو تصنيف..."
            className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-on-surface text-body-md placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary-container"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: `الكل (${sections.length})` },
                { id: "available", label: `متاح (${activeSectionsCount})` },
                {
                  id: "unavailable",
                  label: `غير متاح (${unavailableSectionsCount})`,
                },
                {
                  id: "hidden",
                  label: `مخفي (${hiddenSectionsCount})`,
                },
                {
                  id: "archived",
                  label: `مؤرشف (${sections.filter((s) => s.isArchived).length})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-label-md font-bold transition-colors cursor-pointer ${
                  statusFilter === f.id
                    ? "bg-primary-container text-on-primary"
                    : "bg-surface-container text-secondary hover:text-on-surface"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-surface-container p-1 rounded-xl border border-surface-container-highest/40">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="عرض شبكي"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === "grid"
                  ? "bg-primary-container text-on-primary"
                  : "text-secondary hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                grid_view
              </span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="عرض قائمة"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === "list"
                  ? "bg-primary-container text-on-primary"
                  : "text-secondary hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                view_list
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {(errorMessage || actionError) && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-error-container/25 border border-error/40 text-error flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="material-symbols-outlined text-[20px] shrink-0">
              error
            </span>
            <span>{errorMessage || actionError}</span>
          </div>
          {errorMessage && (
            <button
              type="button"
              onClick={() => void loadSections()}
              className="px-4 py-2 rounded-xl bg-error text-on-error font-label-sm text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      )}

      {/* Content Area: Loading / Empty / Sections Grid or List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-52 rounded-2xl bg-surface-container-low border border-surface-container-highest/40 animate-pulse p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-surface-container-high" />
                <div className="w-16 h-6 rounded-full bg-surface-container-high" />
              </div>
              <div className="w-1/2 h-5 rounded bg-surface-container-high" />
              <div className="w-full h-4 rounded bg-surface-container-high" />
              <div className="w-full h-10 rounded-xl bg-surface-container-high" />
            </div>
          ))}
        </div>
      ) : filteredSections.length === 0 ? (
        <div className="p-12 rounded-2xl bg-surface-container-low border border-dashed border-surface-container-highest text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-surface-container-high flex items-center justify-center text-secondary">
            <span className="material-symbols-outlined text-[32px]">
              storefront
            </span>
          </div>
          <h3 className="font-bold text-title-md text-on-surface">
            {sections.length === 0
              ? "لا توجد أقسام أو تصنيفات مسجلة بعد"
              : "لا توجد أقسام مطابقة للبحث"}
          </h3>
          <p className="text-body-md text-secondary max-w-md mx-auto">
            يمكنك إنشاء قسم جديد الآن أو تعديل خيارات التصفية لعرض جميع الأقسام.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-bold text-label-lg cursor-pointer"
          >
            + إضافة قسم جديد
          </button>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSections.map((sec) => {
            const globalIndex = sections.findIndex((s) => s.id === sec.id);
            const isVisible = sec.isVisible ?? sec.isActive;

            return (
              <article
                key={sec.id}
                className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-5 flex flex-col justify-between gap-4 hover:border-primary-container/40 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="material-symbols-outlined text-secondary text-[18px] cursor-grab shrink-0"
                        title="إعادة الترتيب"
                      >
                        drag_indicator
                      </span>
                      <div className="w-11 h-11 rounded-xl bg-surface-container-high flex items-center justify-center text-primary-container shrink-0 overflow-hidden">
                        <SafeImage
                          src={resolveStoreAssetUrl(sec.icon)}
                          alt={sec.name}
                          width={44}
                          height={44}
                          fallbackIcon={resolveMaterialIconName(
                            sec.icon,
                            "category"
                          )}
                          iconClassName="material-symbols-outlined text-[24px] text-primary-container"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="font-bold text-title-md text-on-surface truncate">
                            {sec.name}
                          </h2>
                          {sec.nameEn && (
                            <span
                              dir="ltr"
                              className="text-[11px] font-semibold text-secondary truncate"
                            >
                              ({sec.nameEn})
                            </span>
                          )}
                          {sec.badgeText && (
                            <span className="px-2 py-0.5 rounded-full bg-primary-container/15 text-primary-container text-[10px] font-bold shrink-0">
                              {sec.badgeText}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-secondary">
                          ID: {sec.id} • ترتيب #{sec.order}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(sec)}
                        title={
                          isVisible
                            ? "إخفاء عن العملاء"
                            : "إظهار للعملاء"
                        }
                        aria-label={
                          isVisible
                            ? `إخفاء ${sec.name} عن العملاء`
                            : `إظهار ${sec.name} للعملاء`
                        }
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                          isVisible
                            ? "bg-surface-container text-secondary hover:text-on-surface"
                            : "bg-primary-container/20 text-primary-container"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {isVisible ? "visibility" : "visibility_off"}
                        </span>
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={sec.isActive && !sec.isArchived}
                        title="متاح للشراء"
                        aria-label={`متاح للشراء: ${sec.name}`}
                        onClick={() => handleToggleStatus(sec)}
                        className={`w-11 h-6 rounded-full relative transition-colors shrink-0 cursor-pointer ${
                          sec.isActive && !sec.isArchived
                            ? "bg-tertiary"
                            : "bg-surface-container-highest"
                        }`}
                      >
                        <span
                          className={`absolute top-1 w-4 h-4 rounded-full bg-surface-container-lowest transition-all ${
                            sec.isActive && !sec.isArchived ? "left-1" : "right-1"
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <p className="text-body-sm text-secondary line-clamp-2 leading-relaxed">
                    {sec.description}
                  </p>

                  <div className="flex items-center justify-between text-[12px] pt-1">
                    <SectionStatusBadge
                      isActive={sec.isActive}
                      isVisible={isVisible}
                      isArchived={sec.isArchived}
                    />
                    <span className="text-tertiary font-bold">
                      {sec.activeProductsCount} / {sec.productsCount} منتج نشط
                    </span>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-surface-container-highest/40 flex items-center justify-between gap-2">
                  <Link
                    href={`/admin/store/${sec.id}`}
                    className="flex-1 h-10 px-3 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface font-bold text-label-md flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[17px]">
                      inventory_2
                    </span>
                    عرض المنتجات ({sec.productsCount})
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveSection(globalIndex, "up")}
                      disabled={globalIndex <= 0}
                      aria-label="نقل لأعلى"
                      className="w-9 h-9 rounded-xl bg-surface-container text-secondary hover:text-on-surface disabled:opacity-30 cursor-pointer flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        arrow_upward
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSection(globalIndex, "down")}
                      disabled={globalIndex >= sections.length - 1}
                      aria-label="نقل لأسفل"
                      className="w-9 h-9 rounded-xl bg-surface-container text-secondary hover:text-on-surface disabled:opacity-30 cursor-pointer flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        arrow_downward
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(sec)}
                      aria-label="تعديل القسم"
                      className="w-9 h-9 rounded-xl bg-surface-container text-secondary hover:text-primary-container cursor-pointer flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        edit
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetSection(sec)}
                      aria-label={
                        sec.productsCount > 0 ? "أرشفة القسم" : "حذف القسم"
                      }
                      className="w-9 h-9 rounded-xl bg-surface-container text-secondary hover:text-error cursor-pointer flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        delete
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="overflow-x-auto rounded-2xl bg-surface-container-low border border-surface-container-highest/50">
          <table className="w-full text-right text-body-sm min-w-[760px]">
            <thead className="bg-surface-container text-secondary text-[11px] font-bold">
              <tr>
                <th className="py-3 px-4">الترتيب</th>
                <th className="py-3 px-4">القسم</th>
                <th className="py-3 px-4">متاح للشراء</th>
                <th className="py-3 px-4">المنتجات</th>
                <th className="py-3 px-4">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest/40">
              {filteredSections.map((sec) => {
                const globalIndex = sections.findIndex((s) => s.id === sec.id);
                return (
                  <tr key={sec.id} className="hover:bg-surface-container/50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-secondary">
                          #{sec.order}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleMoveSection(globalIndex, "up")}
                          disabled={globalIndex <= 0}
                          className="p-1 rounded bg-surface-container-high text-secondary disabled:opacity-30 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            arrow_upward
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSection(globalIndex, "down")}
                          disabled={globalIndex >= sections.length - 1}
                          className="p-1 rounded bg-surface-container-high text-secondary disabled:opacity-30 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            arrow_downward
                          </span>
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-on-surface">{sec.name}</p>
                      <p className="text-[11px] text-secondary line-clamp-1">
                        {sec.description}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <SectionStatusBadge
                        isActive={sec.isActive}
                        isVisible={sec.isVisible ?? sec.isActive}
                        isArchived={sec.isArchived}
                      />
                    </td>
                    <td className="py-3 px-4 font-bold text-tertiary">
                      {sec.productsCount} منتج
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/store/${sec.id}`}
                          className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary font-bold text-[11px]"
                        >
                          عرض المنتجات
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(sec)}
                          className="p-1.5 rounded-lg bg-surface-container-high text-secondary hover:text-on-surface cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTargetSection(sec)}
                          className="p-1.5 rounded-lg bg-surface-container-high text-secondary hover:text-error cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            delete
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Section Drawer */}
      <SectionDrawer
        open={drawerOpen}
        mode={drawerMode}
        initialSection={editingSection}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleDrawerSubmit}
      />

      {/* Delete / Archive Confirmation Modal */}
      <ConfirmArchiveDeleteModal
        open={Boolean(targetSection)}
        entityType="section"
        entityName={targetSection?.name ?? ""}
        archiveOnly={(targetSection?.productsCount ?? 0) > 0}
        submitting={submittingAction}
        onCancel={() => setTargetSection(null)}
        onConfirm={handleConfirmDeleteOrArchive}
      />
    </div>
  );
}
