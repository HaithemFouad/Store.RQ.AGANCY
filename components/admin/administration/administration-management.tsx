"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import {
  ADMIN_PAGE_PERMISSION_TREE,
  deleteAdminUser,
  deleteRole,
  getAdminUsers,
  getAllPermissionItems,
  getAuditLogs,
  getRoleAllowedModules,
  getRoleBlockedModules,
  getRoles,
  roleName,
  saveAdminUserAccount,
  saveRole,
  setAdminStatus,
  setRoleStatus,
  statusLabels,
  syncAdministrationFromBackend,
  type AdminRole,
  type AdminStatus,
  type AdminUser,
  type AuditEvent,
} from "@/lib/data/administration";

type Kind = "users" | "roles" | "audit";

const formatArDate = (v?: string | null) => {
  if (!v) return "—";
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(v));
  } catch {
    return v;
  }
};

function KpiCard({
  label,
  value,
  subtext,
  icon,
  tone = "gold",
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: string;
  tone?: "gold" | "mint" | "purple" | "rose";
}) {
  const styles = {
    gold: {
      iconBg: "bg-primary-container/15 text-primary-container",
      valText: "text-on-surface",
      border: "border-primary-container/25",
    },
    mint: {
      iconBg: "bg-tertiary/15 text-tertiary",
      valText: "text-tertiary",
      border: "border-tertiary/25",
    },
    purple: {
      iconBg: "bg-secondary/15 text-secondary",
      valText: "text-secondary",
      border: "border-secondary/25",
    },
    rose: {
      iconBg: "bg-error/15 text-error",
      valText: "text-error",
      border: "border-error/25",
    },
  }[tone];

  return (
    <div
      className={`rounded-2xl bg-surface-container-low border ${styles.border} p-4 shadow-lg flex flex-col justify-between gap-2`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-label-md text-xs text-on-surface-variant font-bold">
          {label}
        </span>
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}
        >
          <span className="material-symbols-outlined text-[20px]">{icon}</span>
        </div>
      </div>
      <div>
        <strong
          className={`block font-headline-md text-xl md:text-2xl font-black tabular-nums ${styles.valText}`}
        >
          {value}
        </strong>
        {subtext && (
          <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">
            {subtext}
          </p>
        )}
      </div>
    </div>
  );
}

function StatusBadge({
  value,
}: {
  value: AdminStatus | "success" | "failed";
}) {
  const label =
    value === "success"
      ? "نجح"
      : value === "failed"
        ? "فشل"
        : statusLabels[value];

  const cls =
    value === "active" || value === "success"
      ? "bg-tertiary/15 text-tertiary border-tertiary/30"
      : value === "suspended" || value === "failed"
        ? "bg-error/15 text-error border-error/35"
        : "bg-surface-container-highest text-on-surface-variant border-outline-variant/30";

  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${cls}`}
    >
      {label}
    </span>
  );
}

/* ============================================================================
 * ADD / EDIT ADMIN USER MODAL (Name, Email, Password, Role & Permissions)
 * ============================================================================ */
function AdminUserFormModal({
  item,
  onClose,
  onSaved,
  notify,
}: {
  item?: AdminUser;
  onClose: () => void;
  onSaved: () => void;
  notify: (type: "success" | "error", text: string) => void;
}) {
  const roles = getRoles();
  const [name, setName] = useState(item?.name || "");
  const [email, setEmail] = useState(item?.email || "");
  const [roleId, setRoleId] = useState(
    item?.roleId || roles[0]?.id || "ROLE-002"
  );
  const [status, setStatus] = useState<AdminStatus>(item?.status || "active");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [notes, setNotes] = useState(item?.notes || "");
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(item);
  const selectedRoleAllowed = getRoleAllowedModules(roleId);
  const selectedRoleBlocked = getRoleBlockedModules(roleId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!name.trim() || !email.includes("@")) {
        throw new Error("يرجى إدخال الاسم الكامل والبريد الإلكتروني بشكل صحيح");
      }
      await saveAdminUserAccount(
        {
          name: name.trim(),
          email: email.trim(),
          roleId,
          status,
          notes,
          password: password.trim() || undefined,
        },
        item?.id
      );
      notify(
        "success",
        isEditing
          ? "تم تحديث بيانات وصلاحيات الأدمن بنجاح"
          : "تم إنشاء حساب الأدمن وتعيين صلاحياته بنجاح"
      );
      onSaved();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "تعذر الحفظ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="my-auto max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-primary-container/30 bg-surface-container-low p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-surface-container-highest/40 pb-3">
          <div>
            <h2 className="font-headline-md text-lg font-black text-on-surface">
              {isEditing
                ? `تعديل حساب الأدمن (${item?.name})`
                : "إضافة مستخدم إداري (أدمن) جديد"}
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              أدخل الاسم، البريد الإلكتروني، كلمة المرور، وحدد الدور والصلاحيات
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                الاسم الكامل للأدمن *
              </span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: كريم مصطفى"
                className="w-full h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                البريد الإلكتروني للدخول *
              </span>
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@roknrawqan.com"
                className="w-full h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface font-mono"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">
              كلمة المرور{" "}
              {isEditing
                ? "(اختياري — اتركه فارغاً للإبقاء على كلمة المرور الحالية)"
                : "* (6 أحرف على الأقل)"}
            </span>
            <div className="relative">
              <input
                required={!isEditing}
                minLength={6}
                type={showPassword ? "text" : "password"}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isEditing
                    ? "أدخل كلمة مرور جديدة فقط للتغيير..."
                    : "••••••••"
                }
                className="w-full h-10 px-3.5 pl-10 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showPassword ? "visibility_off" : "visibility"}
                </span>
              </button>
            </div>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                الدور الإداري والصلاحيات *
              </span>
              <select
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest font-bold text-primary-container"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nameAr}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                حالة الحساب
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminStatus)}
                className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
              >
                {Object.entries(statusLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Live Scope Preview for Selected Role */}
          <div className="rounded-2xl bg-surface-container border border-surface-container-highest/60 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-on-surface">
                ملخص الصفحات المتاحة والمحجوبة لهذا الدور:
              </span>
              <Link
                href="/admin/roles-permissions"
                className="text-[11px] font-bold text-primary-container hover:underline"
              >
                تعديل صلاحيات الدور ←
              </Link>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedRoleAllowed.map((mod) => (
                <span
                  key={mod}
                  className="px-2 py-0.5 rounded-md bg-tertiary/15 border border-tertiary/30 text-tertiary text-[10px] font-bold"
                >
                  ✓ متاح: {mod}
                </span>
              ))}
              {selectedRoleBlocked.map((mod) => (
                <span
                  key={mod}
                  className="px-2 py-0.5 rounded-md bg-error/10 border border-error/25 text-error text-[10px] font-bold"
                >
                  ✕ محجوب: {mod}
                </span>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">
              ملاحظات إدارية (اختياري)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: مسؤول وردية المساء..."
              className="w-full h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-surface-container-highest/40">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface-variant cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)] cursor-pointer disabled:opacity-50"
            >
              {saving ? "جاري الحفظ..." : "حفظ بيانات الأدمن"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * ADD / EDIT ROLE MODAL WITH HIERARCHICAL PAGE -> SUB-PAGES -> CONTENT TREE
 * ============================================================================ */
function RoleFormModal({
  item,
  onClose,
  onSaved,
  notify,
}: {
  item?: AdminRole;
  onClose: () => void;
  onSaved: () => void;
  notify: (type: "success" | "error", text: string) => void;
}) {
  const [nameAr, setNameAr] = useState(item?.nameAr || "");
  const [nameEn, setNameEn] = useState(item?.nameEn || "");
  const [description, setDescription] = useState(item?.description || "");
  const [status, setStatus] = useState<AdminStatus>(item?.status || "active");
  const [selected, setSelected] = useState<string[]>(item?.permissionIds || []);

  const allFlatPerms = useMemo(() => getAllPermissionItems(), []);

  const toggleSinglePermission = (permId: string) => {
    setSelected((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId]
    );
  };

  const toggleWholePageModule = (pageId: string) => {
    const mod = ADMIN_PAGE_PERMISSION_TREE.find((m) => m.pageId === pageId);
    if (!mod) return;

    const moduleIds = [
      ...mod.subPages.map((s) => s.id),
      ...mod.contentPermissions.map((c) => c.id),
    ];

    const allSelected = moduleIds.every((id) => selected.includes(id));
    if (allSelected) {
      // Hide entire page + all sub-pages + all contents
      setSelected((prev) => prev.filter((id) => !moduleIds.includes(id)));
    } else {
      // Show entire page + all sub-pages + all contents
      setSelected((prev) => Array.from(new Set([...prev, ...moduleIds])));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!nameAr.trim()) throw new Error("اسم الدور الإداري مطلوب");
      await saveRole(
        {
          nameAr: nameAr.trim(),
          nameEn: nameEn.trim() || undefined,
          description: description.trim(),
          status,
          permissionIds: selected,
        },
        item?.id
      );
      notify("success", "تم حفظ الدور وتقسيم صلاحيات الصفحات والمحتوى بنجاح");
      onSaved();
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "تعذر حفظ الدور");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="my-auto max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-primary-container/30 bg-surface-container-lowest p-5 sm:p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-surface-container-highest/50 pb-3">
          <div>
            <h2 className="font-headline-md text-lg font-black text-on-surface">
              {item
                ? `تعديل صلاحيات الدور: ${item.nameAr}`
                : "إنشاء دور وصلاحيات جديد"}
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              حدد بدقة الصفحات الرئيسية، الصفحات الداخلية، والمحتويات المتاحة أو
              المحجوبة عن الأدمن
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                اسم الدور (عربي) *
              </span>
              <input
                type="text"
                required
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="مثال: مشرف الإيداعات والطلبات"
                className="w-full h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">
                الاسم بالإنجليزية (اختياري)
              </span>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Operations Supervisor"
                className="w-full h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface font-mono"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-bold text-on-surface-variant">الحالة</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminStatus)}
                className="w-full h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
              >
                {Object.entries(statusLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="font-bold text-on-surface-variant">
              وصف نطاق عمل هذا الدور
            </span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف مختصر لما يظهر وما يُحجب عن المشرف..."
              className="w-full h-10 px-3.5 rounded-xl bg-surface-container border border-surface-container-highest text-on-surface"
            />
          </label>

          {/* Hierarchical Pages -> Sub-Pages -> Content Matrix */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-headline-sm text-sm font-black text-on-surface">
                  مصفوفة الصفحات الرئيسية والصفحات الداخلية والمحتوى (
                  {selected.length} / {allFlatPerms.length} متاح)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(allFlatPerms.map((p) => p.id))}
                  className="px-3 py-1.5 rounded-xl bg-tertiary/15 border border-tertiary/30 text-tertiary font-bold cursor-pointer"
                >
                  تحديد كل الصفحات والمحتوى
                </button>
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  className="px-3 py-1.5 rounded-xl bg-error/15 border border-error/30 text-error font-bold cursor-pointer"
                >
                  حجب كل الصفحات
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {ADMIN_PAGE_PERMISSION_TREE.map((mod) => {
                const moduleIds = [
                  ...mod.subPages.map((s) => s.id),
                  ...mod.contentPermissions.map((c) => c.id),
                ];
                const selectedCount = moduleIds.filter((id) =>
                  selected.includes(id)
                ).length;
                const isFull = selectedCount === moduleIds.length;
                const isBlocked = selectedCount === 0;

                return (
                  <div
                    key={mod.pageId}
                    className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                      isBlocked
                        ? "bg-surface-container-low/60 border-error/25"
                        : isFull
                          ? "bg-surface-container-low border-tertiary/40"
                          : "bg-surface-container-low border-primary-container/40"
                    }`}
                  >
                    {/* Main Page Header Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-container-highest/40 pb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary-container shrink-0">
                          <span className="material-symbols-outlined text-[20px]">
                            {mod.icon}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <strong className="text-sm font-black text-on-surface">
                              {mod.pageLabel}
                            </strong>
                            <span className="font-mono text-[10px] text-on-surface-variant">
                              {mod.href}
                            </span>
                          </div>
                          <p className="text-[11px] text-on-surface-variant">
                            {mod.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
                            isBlocked
                              ? "bg-error/15 border-error/35 text-error"
                              : isFull
                                ? "bg-tertiary/15 border-tertiary/35 text-tertiary"
                                : "bg-primary-container/15 border-primary-container/35 text-primary-container"
                          }`}
                        >
                          {isBlocked
                            ? "✕ محجوبة عن هذا الأدمن"
                            : isFull
                              ? "✓ متاحة بالكامل"
                              : `⚡ متاحة جزئياً (${selectedCount}/${moduleIds.length})`}
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleWholePageModule(mod.pageId)}
                          className="px-3 py-1.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-[11px] font-bold text-on-surface hover:border-primary-container/50 cursor-pointer"
                        >
                          {isFull ? "حجب الصفحة بالكامل" : "إتاحة الصفحة بالكامل"}
                        </button>
                      </div>
                    </div>

                    {/* Sub-Pages & Visible Content Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* 1. Internal Sub-Pages */}
                      <div className="space-y-2">
                        <span className="text-[11px] font-black text-primary-container flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]">
                            account_tree
                          </span>
                          <span>الصفحات الداخلية التي تظهر للأدمن:</span>
                        </span>
                        <div className="space-y-1.5">
                          {mod.subPages.map((sub) => {
                            const checked = selected.includes(sub.id);
                            return (
                              <label
                                key={sub.id}
                                className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                                  checked
                                    ? "bg-tertiary/10 border-tertiary/30"
                                    : "bg-surface-container border-surface-container-highest/40 opacity-75"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleSinglePermission(sub.id)
                                  }
                                  className="mt-0.5 w-4 h-4 accent-tertiary cursor-pointer shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-on-surface">
                                      {sub.label}
                                    </span>
                                    <span
                                      className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                                        checked
                                          ? "bg-tertiary/20 text-tertiary"
                                          : "bg-error/15 text-error"
                                      }`}
                                    >
                                      {checked ? "متاح" : "محجوب"}
                                    </span>
                                  </div>
                                  <span className="block text-[10px] text-on-surface-variant">
                                    {sub.description}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      {/* 2. Visible Contents & Actions inside the page */}
                      <div className="space-y-2">
                        <span className="text-[11px] font-black text-secondary flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]">
                            visibility
                          </span>
                          <span>المحتويات والإجراءات المتاحة / المحجوبة:</span>
                        </span>
                        <div className="space-y-1.5">
                          {mod.contentPermissions.map((cp) => {
                            const checked = selected.includes(cp.id);
                            return (
                              <label
                                key={cp.id}
                                className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                                  checked
                                    ? "bg-primary-container/10 border-primary-container/35"
                                    : "bg-surface-container border-surface-container-highest/40 opacity-75"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleSinglePermission(cp.id)
                                  }
                                  className="mt-0.5 w-4 h-4 accent-primary-container cursor-pointer shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-on-surface flex items-center gap-1.5">
                                      <span>{cp.action}</span>
                                      {cp.sensitive && (
                                        <span className="px-1.5 py-0.2 rounded bg-error/15 text-error text-[9px] font-bold">
                                          حساس
                                        </span>
                                      )}
                                    </span>
                                    <span
                                      className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                                        checked
                                          ? "bg-primary-container/20 text-primary-container"
                                          : "bg-error/15 text-error"
                                      }`}
                                    >
                                      {checked ? "ظاهر ومتاح" : "محجوب"}
                                    </span>
                                  </div>
                                  <span className="block text-[10px] text-on-surface-variant">
                                    {cp.description}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-surface-container-highest/50">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-surface-container-high text-xs font-bold text-on-surface-variant cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)] cursor-pointer"
            >
              حفظ الدور والصلاحيات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * MAIN ADMINISTRATION PAGE COMPONENT (`admin-users` & `roles-permissions`)
 * ============================================================================ */
export function AdministrationPage({ kind }: { kind: Kind }) {
  const [activeKind, setActiveKind] = useState<Kind>(kind);
  const [tick, setTick] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [query, setQuery] = useState("");
  const [resultFilter, setResultFilter] = useState<"all" | "success" | "failed">(
    "all"
  );
  const [modal, setModal] = useState<{
    type: "user" | "role";
    item?: AdminUser | AdminRole;
  } | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setActiveKind(kind);
  }, [kind]);

  const notify = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const handleSync = useCallback(async () => {
    setSyncing(true);
    try {
      await syncAdministrationFromBackend();
      setTick((v) => v + 1);
    } finally {
      setSyncing(false);
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void handleSync();
  }, [handleSync]);

  const users = useMemo(() => {
    void tick;
    return getAdminUsers();
  }, [tick]);

  const roles = useMemo(() => {
    void tick;
    return getRoles();
  }, [tick]);

  const audit = useMemo(() => {
    void tick;
    return getAuditLogs();
  }, [tick]);

  const totalPermsCount = useMemo(() => getAllPermissionItems().length, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (activeKind === "users") {
      return users.filter((x) =>
        `${x.name} ${x.email} ${x.id} ${roleName(x.roleId)}`
          .toLowerCase()
          .includes(q)
      );
    }
    if (activeKind === "roles") {
      return roles.filter((x) =>
        `${x.nameAr} ${x.nameEn || ""} ${x.description} ${x.id}`
          .toLowerCase()
          .includes(q)
      );
    }
    return audit.filter((x) => {
      const matchesQ =
        `${x.id} ${x.action} ${x.summary} ${x.entityId} ${x.actorName}`
          .toLowerCase()
          .includes(q);
      const matchesRes = resultFilter === "all" || x.result === resultFilter;
      return matchesQ && matchesRes;
    });
  }, [activeKind, query, resultFilter, users, roles, audit]);

  const handleDeleteUser = async (u: AdminUser) => {
    if (!window.confirm(`هل تريد حذف المستخدم الإداري "${u.name}"؟`)) return;
    try {
      await deleteAdminUser(u.id);
      notify("success", "تم حذف المستخدم الإداري");
      setTick((x) => x + 1);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "تعذر الحذف");
    }
  };

  const handleToggleUserStatus = async (u: AdminUser) => {
    try {
      const next: AdminStatus = u.status === "active" ? "suspended" : "active";
      await setAdminStatus(u.id, next);
      notify(
        "success",
        next === "active"
          ? "تم تفعيل حساب الأدمن"
          : "تم إيقاف حساب الأدمن مؤقتاً"
      );
      setTick((x) => x + 1);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "تعذر التحديث");
    }
  };

  const handleToggleRoleStatus = async (r: AdminRole) => {
    try {
      const next: AdminStatus = r.status === "active" ? "inactive" : "active";
      await setRoleStatus(r.id, next);
      notify("success", next === "active" ? "تم تفعيل الدور" : "تم تعطيل الدور");
      setTick((x) => x + 1);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "تعذر التحديث");
    }
  };

  const handleDeleteRole = async (r: AdminRole) => {
    if (!window.confirm(`هل تريد حذف الدور "${r.nameAr}"؟`)) return;
    try {
      await deleteRole(r.id);
      notify("success", "تم حذف الدور بنجاح");
      setTick((x) => x + 1);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "تعذر الحذف");
    }
  };

  if (initialLoading) {
    return <AdminPageSkeleton variant="table" />;
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl text-xs font-bold ${
            toast.type === "success"
              ? "bg-surface-container-high border-tertiary/40 text-tertiary"
              : "bg-surface-container-high border-error/40 text-error"
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {toast.type === "success" ? "check_circle" : "error"}
          </span>
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Navigation Switcher between admin-users, roles-permissions & audit */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href="/admin/admin-users"
            onClick={() => setActiveKind("users")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeKind === "users"
                ? "bg-primary-container text-on-primary-container shadow-[0_0_15px_rgba(255,196,0,0.25)]"
                : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              admin_panel_settings
            </span>
            <span>المستخدمون الإداريون (admin-users)</span>
          </Link>

          <Link
            href="/admin/roles-permissions"
            onClick={() => setActiveKind("roles")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeKind === "roles"
                ? "bg-primary-container text-on-primary-container shadow-[0_0_15px_rgba(255,196,0,0.25)]"
                : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              key
            </span>
            <span>الأدوار والصلاحيات (roles-permissions)</span>
          </Link>

          <button
            type="button"
            onClick={() => setActiveKind("audit")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeKind === "audit"
                ? "bg-primary-container text-on-primary-container shadow-[0_0_15px_rgba(255,196,0,0.25)]"
                : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              history
            </span>
            <span>سجل العمليات الإدارية</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeKind !== "audit" && (
            <button
              type="button"
              onClick={() =>
                setModal({ type: activeKind === "users" ? "user" : "role" })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-black shadow-[0_0_18px_rgba(255,196,0,0.25)] hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>
                {activeKind === "users"
                  ? "إضافة أدمن جديد"
                  : "إضافة دور وصلاحيات جديد"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      {activeKind === "users" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="إجمالي المشرفين والأدمن"
            value={users.length}
            icon="admin_panel_settings"
            tone="gold"
          />
          <KpiCard
            label="الحسابات النشطة"
            value={users.filter((u) => u.status === "active").length}
            icon="verified_user"
            tone="mint"
          />
          <KpiCard
            label="مديرو النظام الأعلى"
            value={users.filter((u) => u.roleId === "ROLE-001").length}
            icon="shield_person"
            tone="purple"
          />
          <KpiCard
            label="الموقوفون / المعطلون"
            value={users.filter((u) => u.status !== "active").length}
            icon="gpp_maybe"
            tone="rose"
          />
        </div>
      )}

      {activeKind === "roles" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="إجمالي الأدوار"
            value={roles.length}
            icon="key"
            tone="gold"
          />
          <KpiCard
            label="الأدوار النشطة"
            value={roles.filter((r) => r.status === "active").length}
            icon="check_circle"
            tone="mint"
          />
          <KpiCard
            label="الصفحات الرئيسية المقسمة"
            value={ADMIN_PAGE_PERMISSION_TREE.length}
            icon="account_tree"
            tone="purple"
          />
          <KpiCard
            label="إجمالي الصلاحيات التفصيلية"
            value={totalPermsCount}
            icon="lock"
            tone="gold"
          />
        </div>
      )}

      {/* Search Toolbar */}
      <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest/50 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-primary-container text-[19px]">
            search
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالاسم، البريد الإلكتروني، المعرف، أو الدور..."
            className="w-full h-10 pr-10 pl-3 rounded-xl bg-surface-container text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary-container"
          />
        </div>

        {activeKind === "audit" && (
          <select
            value={resultFilter}
            onChange={(e) =>
              setResultFilter(e.target.value as "all" | "success" | "failed")
            }
            className="h-10 px-3 rounded-xl bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface"
          >
            <option value="all">جميع النتائج</option>
            <option value="success">نجح</option>
            <option value="failed">فشل</option>
          </select>
        )}

        <span className="text-xs font-bold text-on-surface-variant">
          {filtered.length} سجل
        </span>
      </div>

      {/* USERS TABLE (`admin-users`) */}
      {activeKind === "users" && (
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-right text-xs">
              <thead>
                <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                  <th className="px-4 py-3.5 font-bold">المعرف</th>
                  <th className="px-4 py-3.5 font-bold">اسم الأدمن</th>
                  <th className="px-4 py-3.5 font-bold">
                    البريد الإلكتروني وكلمة المرور
                  </th>
                  <th className="px-4 py-3.5 font-bold">
                    الدور والصفحات المتاحة له
                  </th>
                  <th className="px-4 py-3.5 font-bold">الحالة</th>
                  <th className="px-4 py-3.5 font-bold">الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {(filtered as AdminUser[]).map((row) => {
                  const allowedMods = getRoleAllowedModules(row.roleId);
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-surface-container-highest/25 hover:bg-surface-container/40"
                    >
                      <td className="px-4 py-4 font-mono font-bold text-primary-container">
                        {row.id}
                      </td>
                      <td className="px-4 py-4">
                        <strong className="block text-on-surface">
                          {row.name}
                        </strong>
                        {row.notes && (
                          <span className="text-[11px] text-on-surface-variant">
                            {row.notes}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 font-mono" dir="ltr">
                        <div className="text-on-surface">{row.email}</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary font-sans text-[10px] font-bold">
                          كلمة المرور معيّنة (مفعّل للدخول)
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <strong className="block text-on-surface font-bold">
                          {roleName(row.roleId)}
                        </strong>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {row.roleId === "ROLE-001" ? (
                            <span className="px-2 py-0.5 rounded-md bg-primary-container/15 border border-primary-container/30 text-primary-container text-[10px] font-bold">
                              وصول كامل لكل الصفحات والمحتوى
                            </span>
                          ) : (
                            allowedMods.map((mod) => (
                              <span
                                key={mod}
                                className="px-2 py-0.5 rounded-md bg-surface-container-high border border-surface-container-highest text-[10px] text-on-surface-variant font-bold"
                              >
                                {mod}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge value={row.status} />
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setModal({ type: "user", item: row })}
                            className="px-3 py-1.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-[11px] font-bold text-on-surface hover:border-primary-container/50 cursor-pointer"
                          >
                            تعديل الصلاحيات
                          </button>
                          {row.roleId !== "ROLE-001" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleUserStatus(row)}
                                className="px-2.5 py-1.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-[11px] font-bold text-primary-container cursor-pointer"
                              >
                                {row.status === "active" ? "إيقاف" : "تفعيل"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(row)}
                                className="p-1.5 rounded-xl bg-error/15 text-error hover:bg-error/25 cursor-pointer"
                                aria-label="حذف"
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  delete
                                </span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROLES & PERMISSIONS CARDS (`roles-permissions`) */}
      {activeKind === "roles" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {(filtered as AdminRole[]).map((role) => {
            const allowedMods = getRoleAllowedModules(role.id);
            const blockedMods = getRoleBlockedModules(role.id);
            const assignedCount = users.filter(
              (u) => u.roleId === role.id
            ).length;

            return (
              <div
                key={role.id}
                className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 p-5 space-y-4 shadow-xl flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary-container">
                          {role.id}
                        </span>
                        <StatusBadge value={role.status} />
                      </div>
                      <h3 className="mt-1 font-headline-md text-base font-black text-on-surface">
                        {role.nameAr}
                      </h3>
                      {role.nameEn && (
                        <span className="font-mono text-[11px] text-on-surface-variant">
                          {role.nameEn}
                        </span>
                      )}
                    </div>

                    <span className="px-3 py-1 rounded-full bg-surface-container-high text-xs font-bold text-primary-container">
                      {assignedCount} مشرف · {role.permissionIds.length} صلاحية
                    </span>
                  </div>

                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    {role.description}
                  </p>

                  {/* Visible vs Hidden Pages Breakdown */}
                  <div className="space-y-2 pt-1">
                    <div>
                      <span className="text-[11px] font-bold text-tertiary block mb-1">
                        ✓ الصفحات الظاهرة والمتاحة ({allowedMods.length}):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {allowedMods.map((m) => (
                          <span
                            key={m}
                            className="px-2 py-0.5 rounded-lg bg-tertiary/15 border border-tertiary/30 text-tertiary text-[10px] font-bold"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>

                    {blockedMods.length > 0 && (
                      <div>
                        <span className="text-[11px] font-bold text-error block mb-1">
                          ✕ الصفحات المحجوبة ({blockedMods.length}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {blockedMods.map((m) => (
                            <span
                              key={m}
                              className="px-2 py-0.5 rounded-lg bg-error/10 border border-error/25 text-error text-[10px] font-bold"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-surface-container-highest/40 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setModal({ type: "role", item: role })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary-container text-xs font-black cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      tune
                    </span>
                    <span>تخصيص الصفحات والمحتوى</span>
                  </button>

                  {role.code !== "SUPER_ADMIN" && !role.isSystem && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleRoleStatus(role)}
                        className="px-3 py-1.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-xs font-bold text-on-surface cursor-pointer"
                      >
                        {role.status === "active" ? "تعطيل" : "تفعيل"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRole(role)}
                        className="px-3 py-1.5 rounded-xl bg-error/15 text-error text-xs font-bold cursor-pointer"
                      >
                        حذف
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AUDIT LOG TABLE */}
      {activeKind === "audit" && (
        <div className="rounded-3xl bg-surface-container-low border border-surface-container-highest/50 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-right text-xs">
              <thead>
                <tr className="border-b border-surface-container-highest/40 bg-surface-container/60 text-on-surface-variant">
                  <th className="px-4 py-3.5 font-bold">المعرف</th>
                  <th className="px-4 py-3.5 font-bold">المنفذ</th>
                  <th className="px-4 py-3.5 font-bold">القسم</th>
                  <th className="px-4 py-3.5 font-bold">العملية</th>
                  <th className="px-4 py-3.5 font-bold">الملخص</th>
                  <th className="px-4 py-3.5 font-bold">النتيجة</th>
                  <th className="px-4 py-3.5 font-bold">التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {(filtered as AuditEvent[]).map((ev) => (
                  <tr
                    key={ev.id}
                    className="border-b border-surface-container-highest/25 hover:bg-surface-container/40"
                  >
                    <td className="px-4 py-3.5 font-mono text-primary-container font-bold">
                      {ev.id}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-on-surface">
                      {ev.actorName}
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant">
                      {ev.module}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-on-surface">
                      {ev.action}
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant">
                      {ev.summary}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge value={ev.result} />
                    </td>
                    <td className="px-4 py-3.5 text-on-surface-variant">
                      {formatArDate(ev.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      {modal?.type === "user" && (
        <AdminUserFormModal
          item={modal.item as AdminUser | undefined}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setTick((t) => t + 1);
          }}
          notify={notify}
        />
      )}

      {modal?.type === "role" && (
        <RoleFormModal
          item={modal.item as AdminRole | undefined}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setTick((t) => t + 1);
          }}
          notify={notify}
        />
      )}
    </div>
  );
}
