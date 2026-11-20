/**
 * Frontend RBAC Administration Definitions & Types.
 * Keeps the authoritative permission tree (`ADMIN_PAGE_PERMISSION_TREE`) and TypeScript types.
 * Demo admin accounts, fake audit logs, and localStorage persistence have been removed;
 * all admin accounts and sessions are managed exclusively by the NestJS backend.
 */

export type AdminStatus = "active" | "inactive" | "suspended";

export interface AdminSubPagePermission {
  id: string;
  label: string;
  href: string;
  description: string;
}

export interface AdminContentPermission {
  id: string;
  action: string;
  description: string;
  sensitive?: boolean;
}

export interface AdminPageModuleDefinition {
  pageId: string;
  pageLabel: string;
  href: string;
  icon: string;
  description: string;
  subPages: AdminSubPagePermission[];
  contentPermissions: AdminContentPermission[];
}

export interface AdminRole {
  id: string;
  nameAr: string;
  nameEn?: string;
  description: string;
  status: AdminStatus;
  /** IDs of allowed main pages, sub-pages, and content permissions */
  permissionIds: string[];
  createdAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  passwordSet: boolean;
  passwordPreviewMasked?: string;
  roleId: string;
  status: AdminStatus;
  notes?: string;
  lastLoginAt?: string;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  actorName: string;
  module: string;
  action: string;
  entityId: string;
  summary: string;
  result: "success" | "failed";
  createdAt: string;
}

export const statusLabels: Record<AdminStatus, string> = {
  active: "نشط",
  inactive: "معطل",
  suspended: "موقوف",
};

/**
 * Complete Hierarchical Permission Tree for Roken Rawqan Store Admin Panel.
 * Divides every Main Page into its Internal Sub-Pages and Visible Content/Actions.
 */
export const ADMIN_PAGE_PERMISSION_TREE: AdminPageModuleDefinition[] = [
  {
    pageId: "page:overview",
    pageLabel: "الرئيسية (لوحة القيادة)",
    href: "/admin",
    icon: "grid_view",
    description: "الواجهة الرئيسية لمؤشرات الأداء والمبيعات",
    subPages: [
      {
        id: "sub:overview:kpis",
        label: "مؤشرات المبيعات والأرباح",
        href: "/admin",
        description: "عرض بطاقات الإيرادات وصافي الربح",
      },
      {
        id: "sub:overview:charts",
        label: "الرسوم البيانية والإحصائيات",
        href: "/admin",
        description: "عرض مخطط المبيعات والتوزيع",
      },
    ],
    contentPermissions: [
      {
        id: "content:overview:view",
        action: "عرض الصفحة",
        description: "السماح بظهور صفحة الرئيسية في القائمة",
      },
      {
        id: "content:overview:profits",
        action: "رؤية صافي الأرباح",
        description: "إظهار أرقام صافي الربح والهامش المالي",
        sensitive: true,
      },
    ],
  },
  {
    pageId: "page:orders",
    pageLabel: "الطلبات والتنفيذ",
    href: "/admin/orders",
    icon: "shopping_bag",
    description: "إدارة طلبات الشحن والبطاقات وتنفيذ المزودين",
    subPages: [
      {
        id: "sub:orders:all",
        label: "جميع الطلبات",
        href: "/admin/orders",
        description: "الجدول الرئيسي لجميع طلبات المتجر",
      },
      {
        id: "sub:orders:queue",
        label: "طابور التنفيذ (Queue)",
        href: "/admin/orders/queue",
        description: "الطلبات الجاهزة للإرسال إلى المزودين",
      },
      {
        id: "sub:orders:review",
        label: "بانتظار المراجعة",
        href: "/admin/orders/review",
        description: "الطلبات المعلقة للمراجعة اليدوية",
      },
      {
        id: "sub:orders:processing",
        label: "قيد التنفيذ",
        href: "/admin/orders/processing",
        description: "الطلبات الجارية لدى مزودي الخدمة",
      },
      {
        id: "sub:orders:completed",
        label: "الطلبات المكتملة",
        href: "/admin/orders/completed",
        description: "أرشيف الطلبات المنفذة بنجاح",
      },
      {
        id: "sub:orders:failed",
        label: "المرفوضة والفاشلة",
        href: "/admin/orders/failed",
        description: "الطلبات التي تعذر تنفيذها",
      },
      {
        id: "sub:orders:cancelled",
        label: "الملغاة",
        href: "/admin/orders/cancelled",
        description: "الطلبات الملغاة",
      },
      {
        id: "sub:orders:refunded",
        label: "المستردة",
        href: "/admin/orders/refunded",
        description: "الطلبات المسترد قيمتها للمحفظة",
      },
      {
        id: "sub:orders:rules",
        label: "قواعد التنفيذ التلقائي",
        href: "/admin/orders/rules",
        description: "إعدادات التوجيه التلقائي للمزودين",
      },
    ],
    contentPermissions: [
      {
        id: "content:orders:view",
        action: "عرض تفاصيل الطلبات",
        description: "رؤية بيانات العميل والمدخلات داخل الطلب",
      },
      {
        id: "content:orders:dispatch",
        action: "تنفيذ وإرسال للمزود",
        description: "إتمام الطلب يدوياً أو إرساله عبر API المزود",
      },
      {
        id: "content:orders:refund",
        action: "إلغاء واسترداد مالي",
        description: "رفض الطلب واسترجاع المبلغ لمحفظة العميل",
        sensitive: true,
      },
    ],
  },
  {
    pageId: "page:deposits",
    pageLabel: "الإيداعات والمحافظ",
    href: "/admin/deposits",
    icon: "account_balance_wallet",
    description: "مراجعة إيصالات الإيداع والفحص الجنائي وأرصدة المحافظ",
    subPages: [
      {
        id: "sub:deposits:requests",
        label: "طلبات الإيداع والفحص الجنائي",
        href: "/admin/deposits",
        description: "مراجعة إيصالات التحويل وتقارير Forensics",
      },
      {
        id: "sub:deposits:wallets",
        label: "محافظ العملاء",
        href: "/admin/wallets",
        description: "عرض أرصدة المحافظ وحالة التجميد",
      },
      {
        id: "sub:deposits:ledger",
        label: "الدفتر المالي والأكواد",
        href: "/admin/deposits",
        description: "حركات المحافظ وتوليد أكواد الشحن",
      },
    ],
    contentPermissions: [
      {
        id: "content:deposits:view",
        action: "عرض الإيصالات والفحص",
        description: "رؤية صور الإيصالات وتقرير الفحص الجنائي",
      },
      {
        id: "content:deposits:approve",
        action: "اعتماد وإضافة الرصيد",
        description: "اعتماد الإيداعات وشحن رصيد العميل",
        sensitive: true,
      },
      {
        id: "content:deposits:adjust",
        action: "تعديل وتجميد المحافظ",
        description: "إضافة/خصم رصيد إداري أو تجميد محفظة",
        sensitive: true,
      },
    ],
  },
  {
    pageId: "page:store",
    pageLabel: "المتجر والمنتجات",
    href: "/admin/store",
    icon: "storefront",
    description: "إدارة الأقسام، المنتجات، الباقات، والتسعير",
    subPages: [
      {
        id: "sub:store:sections",
        label: "أقسام المتجر",
        href: "/admin/store",
        description: "إدارة وتنظيم أقسام المتجر الرئيسية",
      },
      {
        id: "sub:store:products",
        label: "إدارة جميع المنتجات",
        href: "/admin/store/products",
        description: "استعراض وتعديل المنتجات والأسعار",
      },
      {
        id: "sub:store:new_product",
        label: "إضافة منتج جديد",
        href: "/admin/store/products/new",
        description: "إنشاء منتج جديد وحقول الطلب",
      },
    ],
    contentPermissions: [
      {
        id: "content:store:view",
        action: "عرض المنتجات",
        description: "استعراض الأقسام والباقات",
      },
      {
        id: "content:store:edit",
        action: "إضافة وتعديل الأسعار",
        description: "تعديل المنتجات والباقات والأسعار",
      },
      {
        id: "content:store:delete",
        action: "أرشفة وحذف",
        description: "حذف أو أرشفة الأقسام والمنتجات",
        sensitive: true,
      },
    ],
  },
  {
    pageId: "page:provider",
    pageLabel: "مزودو الخدمات (API)",
    href: "/admin/provider",
    icon: "hub",
    description: "إدارة ربط مزودي الشحن الخارجيين والمفاتيح",
    subPages: [
      {
        id: "sub:provider:list",
        label: "قائمة المزودين والربط",
        href: "/admin/provider",
        description: "عرض حالة الاتصال وأرصدة المزودين",
      },
    ],
    contentPermissions: [
      {
        id: "content:provider:view",
        action: "عرض المزودين",
        description: "رؤية قائمة المزودين وحالة الاتصال",
      },
      {
        id: "content:provider:keys",
        action: "تعديل مفاتيح API",
        description: "إضافة أو تعديل مفاتيح الربط السرية",
        sensitive: true,
      },
    ],
  },
  {
    pageId: "page:customers",
    pageLabel: "العملاء وتجار الجملة",
    href: "/admin/customers",
    icon: "group",
    description: "إدارة حسابات العملاء، شرائح API، وخصومات الجملة",
    subPages: [
      {
        id: "sub:customers:all",
        label: "جميع العملاء",
        href: "/admin/customers",
        description: "استعراض ملفات العملاء والموزعين",
      },
      {
        id: "sub:customers:segments",
        label: "شرائح العملاء (API & تجار الجملة)",
        href: "/admin/customers",
        description: "إدارة الشرائح وتفعيل التوكن وخصومات المنتجات",
      },
      {
        id: "sub:customers:restrictions",
        label: "القيود والحظر",
        href: "/admin/customers",
        description: "فرض ورفع القيود عن الحسابات",
      },
      {
        id: "sub:customers:notes",
        label: "الملاحظات والنشاط",
        href: "/admin/customers",
        description: "الملاحظات الداخلية وسجل نشاط العملاء",
      },
    ],
    contentPermissions: [
      {
        id: "content:customers:view",
        action: "عرض بيانات العملاء",
        description: "رؤية البريد والهاتف والطلبات",
      },
      {
        id: "content:customers:api_wholesale",
        action: "إدارة API وخصم الجملة",
        description: "تفعيل API Token وتحديد خصم المنتجات %",
        sensitive: true,
      },
      {
        id: "content:customers:ban",
        action: "تقييد وحظر الحسابات",
        description: "إيقاف أو حظر حسابات العملاء",
        sensitive: true,
      },
    ],
  },
  {
    pageId: "page:payment-methods",
    pageLabel: "وسائل الدفع (Studio)",
    href: "/admin/payment-methods",
    icon: "payments",
    description: "إدارة بوابات الشحن، أرقام التحويل، والملاحظات",
    subPages: [
      {
        id: "sub:pm:cards",
        label: "لوحة بطاقات وسائل الدفع",
        href: "/admin/payment-methods",
        description: "عرض وتفعيل وإيقاف طرق الدفع",
      },
      {
        id: "sub:pm:builder",
        label: "باني النماذج والملاحظات",
        href: "/admin/payment-methods",
        description: "تعديل حقول الإيداع وملاحظات العميل",
      },
    ],
    contentPermissions: [
      {
        id: "content:pm:view",
        action: "عرض وسائل الدفع",
        description: "استعراض البوابات والحسابات المستلمة",
      },
      {
        id: "content:pm:edit",
        action: "إضافة وتعديل وحذف",
        description: "تعديل أرقام المحافظ المستلمة والرسوم",
        sensitive: true,
      },
    ],
  },
  {
    pageId: "page:administration",
    pageLabel: "الإدارة والصلاحيات",
    href: "/admin/admin-users",
    icon: "admin_panel_settings",
    description: "إدارة حسابات المشرفين والأدوار والصلاحيات",
    subPages: [
      {
        id: "sub:admin:users",
        label: "المستخدمون الإداريون (admin-users)",
        href: "/admin/admin-users",
        description: "إضافة وتعديل حسابات الأدمن وكلمات المرور",
      },
      {
        id: "sub:admin:roles",
        label: "الأدوار والصلاحيات (roles-permissions)",
        href: "/admin/roles-permissions",
        description: "تخصيص الصفحات والمحتويات المتاحة لكل دور",
      },
    ],
    contentPermissions: [
      {
        id: "content:admin:manage_users",
        action: "إضافة وتعديل الأدمن",
        description: "إنشاء حسابات مشرفين وتغيير أدوارهم",
        sensitive: true,
      },
      {
        id: "content:admin:manage_roles",
        action: "تعديل الأدوار والصلاحيات",
        description: "تعديل صلاحيات الصفحات والمحتوى",
        sensitive: true,
      },
    ],
  },
];

export interface FlatPermissionItem {
  id: string;
  module: string;
  pageId: string;
  kind: "subpage" | "content";
  action: string;
  description: string;
  sensitive?: boolean;
}

export function getAllPermissionItems(): FlatPermissionItem[] {
  const items: FlatPermissionItem[] = [];
  for (const mod of ADMIN_PAGE_PERMISSION_TREE) {
    for (const sub of mod.subPages) {
      items.push({
        id: sub.id,
        module: mod.pageLabel,
        pageId: mod.pageId,
        kind: "subpage",
        action: sub.label,
        description: sub.description,
      });
    }
    for (const content of mod.contentPermissions) {
      items.push({
        id: content.id,
        module: mod.pageLabel,
        pageId: mod.pageId,
        kind: "content",
        action: content.action,
        description: content.description,
        sensitive: content.sensitive,
      });
    }
  }
  return items;
}

const ALL_PERMISSION_IDS = getAllPermissionItems().map((p) => p.id);

const INITIAL_ROLES: AdminRole[] = [
  {
    id: "ROLE-001",
    nameAr: "المدير العام (Super Admin)",
    nameEn: "Super Administrator",
    description:
      "صلاحية كاملة وغير مقيدة لجميع صفحات لوحة التحكم، العمليات المالية، وإدارة المشرفين.",
    status: "active",
    permissionIds: ALL_PERMISSION_IDS,
    createdAt: "2026-05-01T10:00:00.000Z",
  },
  {
    id: "ROLE-002",
    nameAr: "مشرف الطلبات والتنفيذ",
    nameEn: "Orders Fulfillment Supervisor",
    description:
      "يظهر له فقط قسم الطلبات وطابور التنفيذ وقسم العملاء (عرض فقط) مع حجب الإعدادات المالية ووسائل الدفع والإدارة.",
    status: "active",
    permissionIds: [
      "sub:overview:kpis",
      "content:overview:view",
      "sub:orders:all",
      "sub:orders:queue",
      "sub:orders:review",
      "sub:orders:processing",
      "sub:orders:completed",
      "sub:orders:failed",
      "content:orders:view",
      "content:orders:dispatch",
      "sub:customers:all",
      "content:customers:view",
    ],
    createdAt: "2026-06-15T12:00:00.000Z",
  },
  {
    pageId: "ROLE-003",
    id: "ROLE-003",
    nameAr: "مراجع الإيداعات والمالية",
    nameEn: "Finance & Deposits Reviewer",
    description:
      "مخصص لمراجعة إيصالات الإيداع والفحص الجنائي وإدارة المحافظ مع حجب تعديل المنتجات ومفاتيح المزودين.",
    status: "active",
    permissionIds: [
      "sub:overview:kpis",
      "sub:overview:charts",
      "content:overview:view",
      "content:overview:profits",
      "sub:deposits:requests",
      "sub:deposits:wallets",
      "sub:deposits:ledger",
      "content:deposits:view",
      "content:deposits:approve",
      "sub:pm:cards",
      "content:pm:view",
    ],
    createdAt: "2026-07-10T09:30:00.000Z",
  } as AdminRole,
];

let rolesState: AdminRole[] = structuredClone(INITIAL_ROLES);
let adminUsersState: AdminUser[] = [];
let auditLogsState: AuditEvent[] = [];

export function hydrateAdministrationFromStorage(): void {
  // No-op: local demo storage has been removed. Administration data comes from the backend.
}

export async function syncAdministrationFromBackend(): Promise<void> {
  // Administration users and audit logs will be synced from backend endpoints in Phase 2.
}

export function getRoles(): AdminRole[] {
  return rolesState;
}

export function getRoleById(roleId: string): AdminRole | undefined {
  return rolesState.find((r) => r.id === roleId);
}

export function getAdminUsers(): AdminUser[] {
  return adminUsersState;
}

export function getAuditLogs(): AuditEvent[] {
  return auditLogsState;
}

export function roleName(roleId: string): string {
  return getRoleById(roleId)?.nameAr || roleId;
}

/**
 * Returns the list of main page modules allowed for a given Role
 * (a main page is considered visible if at least one of its sub-pages or content permissions is selected).
 */
export function getRoleAllowedModules(roleId: string): string[] {
  if (roleId === "ROLE-001") {
    return ADMIN_PAGE_PERMISSION_TREE.map((m) => m.pageLabel);
  }
  const role = getRoleById(roleId);
  if (!role) return [];
  const permSet = new Set(role.permissionIds);

  return ADMIN_PAGE_PERMISSION_TREE.filter(
    (mod) =>
      mod.subPages.some((s) => permSet.has(s.id)) ||
      mod.contentPermissions.some((c) => permSet.has(c.id))
  ).map((mod) => mod.pageLabel);
}

/**
 * Returns the list of hidden/blocked main page modules for a given Role.
 */
export function getRoleBlockedModules(roleId: string): string[] {
  if (roleId === "ROLE-001") return [];
  const allowed = new Set(getRoleAllowedModules(roleId));
  return ADMIN_PAGE_PERMISSION_TREE.map((m) => m.pageLabel).filter(
    (label) => !allowed.has(label)
  );
}

export async function saveAdminUserAccount(
  _input: {
    name: string;
    email: string;
    roleId: string;
    status: AdminStatus;
    notes?: string;
    password?: string;
  },
  _existingId?: string
): Promise<AdminUser> {
  throw new Error(
    "إدارة حسابات المشرفين تتم عبر الخادم (Backend API) فقط ولا يُسمح بإنشاء حسابات محلياً."
  );
}

export function setAdminStatus(_id: string, _status: AdminStatus): boolean {
  throw new Error("تعديل حالة المشرفين يتم عبر الخادم (Backend API) فقط.");
}

export function deleteAdminUser(_id: string): boolean {
  throw new Error("حذف حسابات المشرفين يتم عبر الخادم (Backend API) فقط.");
}

export function saveRole(
  input: {
    nameAr: string;
    nameEn?: string;
    description: string;
    status: AdminStatus;
    permissionIds: string[];
  },
  existingId?: string
): AdminRole {
  const nowIso = new Date().toISOString();

  if (existingId) {
    const existing = rolesState.find((r) => r.id === existingId);
    if (!existing) throw new Error("الدور غير موجود");

    const updated: AdminRole = {
      ...existing,
      nameAr: input.nameAr.trim(),
      nameEn: input.nameEn?.trim() || undefined,
      description: input.description.trim(),
      status: input.status,
      permissionIds: Array.from(new Set(input.permissionIds)),
    };
    rolesState = rolesState.map((r) => (r.id === existingId ? updated : r));
    return updated;
  }

  const created: AdminRole = {
    id: `ROLE-${String(rolesState.length + 1).padStart(3, "0")}-${Date.now().toString().slice(-3)}`,
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn?.trim() || undefined,
    description: input.description.trim(),
    status: input.status,
    permissionIds: Array.from(new Set(input.permissionIds)),
    createdAt: nowIso,
  };

  rolesState = [created, ...rolesState];
  return created;
}

export function setRoleStatus(id: string, status: AdminStatus): boolean {
  if (id === "ROLE-001" && status !== "active") {
    throw new Error("لا يمكن تعطيل دور المدير العام");
  }
  const target = rolesState.find((r) => r.id === id);
  if (!target) return false;
  target.status = status;
  return true;
}

export function deleteRole(id: string): boolean {
  if (id === "ROLE-001") {
    throw new Error("لا يمكن حذف دور المدير العام");
  }
  const hasAssignedUsers = adminUsersState.some((u) => u.roleId === id);
  if (hasAssignedUsers) {
    throw new Error("لا يمكن حذف دور مرتبط بمستخدمين إداريين حاليين");
  }
  rolesState = rolesState.filter((r) => r.id !== id);
  return true;
}
