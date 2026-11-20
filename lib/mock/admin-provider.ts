import type {
  ProviderApiPreset,
  ProviderExternalProduct,
  ProviderProductMapping,
  ProviderStatus,
  ServiceProvider,
  ServiceProviderInput,
} from "@/lib/types/admin-provider";

/**
 * SAMPLE DATA ONLY — Mock service providers and mappings for Admin UI.
 * TODO(BACKEND): Replace with authenticated Admin API calls and encrypted token storage.
 */

export const PROVIDER_STATUS_LABELS: Record<ProviderStatus, string> = {
  active: "نشط ومتصل",
  configuration_required: "يتطلب إعداد",
  inactive: "معطل",
  error: "خطأ في الاتصال",
};

export const PROVIDER_TYPE_LABELS: Record<"api" | "manual", string> = {
  api: "تكامل API تلقائي",
  manual: "تنفيذ يدوي",
};

const INITIAL_PROVIDERS: ServiceProvider[] = [
  {
    id: "provider-top1store",
    name: "Top1Store",
    code: "TOP1STORE",
    baseUrl: "https://api.top1store.example",
    integrationType: "api",
    apiPreset: "top1store",
    authType: "api-token",
    authParamName: "api-token",
    profileEndpoint: "/client/api/profile",
    productsEndpoint: "/client/api/products",
    orderEndpoint: "/client/api/newOrder/{productId}/params",
    orderMethod: "GET",
    statusEndpoint: "/client/api/check",
    status: "active",
    description: "مزود شحن الألعاب والتطبيقات الصوتية الفوري عبر Top1Store API.",
    tokenConfigured: true,
    maskedToken: "t1s_••••_9f2a",
    lastBalance: "$1,420.50",
    lastConnectionCheck: "منذ 4 دقائق",
  },
  {
    id: "provider-midasbuy",
    name: "Midasbuy Direct",
    code: "MIDASBUY",
    baseUrl: "https://partner.midasbuy.example",
    integrationType: "api",
    apiPreset: "custom",
    authType: "bearer",
    authParamName: "Authorization",
    profileEndpoint: "/api/profile",
    productsEndpoint: "/api/products",
    orderEndpoint: "/api/orders",
    orderMethod: "POST",
    statusEndpoint: "/api/orders/{orderId}",
    status: "active",
    description: "ربط مباشر لشدات ببجي موبايل جلوبال ونسخ المناطق.",
    tokenConfigured: true,
    maskedToken: "mdb_••••_41c8",
    lastBalance: "42,500 ج.م",
    lastConnectionCheck: "منذ 12 دقيقة",
  },
  {
    id: "provider-razergold",
    name: "RazerGold Global",
    code: "RAZERGOLD",
    baseUrl: "https://gateway.razer.example",
    integrationType: "api",
    apiPreset: "custom",
    authType: "bearer",
    authParamName: "X-API-Key",
    profileEndpoint: "/v2/balance",
    productsEndpoint: "/v2/catalog",
    orderEndpoint: "/v2/orders",
    orderMethod: "POST",
    statusEndpoint: "/v2/orders/{orderId}",
    status: "configuration_required",
    description: "بوابة بطاقات Razer Gold وشحن النسخة التركية.",
    tokenConfigured: false,
    lastError: "لم يتم إدخال مفتاح API Token الخاص بالمزود بعد.",
  },
  {
    id: "provider-manual",
    name: "التنفيذ اليدوي الداخلي",
    code: "MANUAL_TEAM",
    baseUrl: "",
    integrationType: "manual",
    apiPreset: "custom",
    authType: "bearer",
    authParamName: "Authorization",
    profileEndpoint: "",
    productsEndpoint: "",
    orderEndpoint: "",
    orderMethod: "POST",
    statusEndpoint: "",
    status: "active",
    description: "تنفيذ داخلي بواسطة فريق الإدارة والمشرفين المناوبين.",
    tokenConfigured: true,
  },
];

const INITIAL_MAPPINGS: ProviderProductMapping[] = [
  {
    productId: "pubg-global",
    productName: "ببجي موبايل جلوبال (PUBG Mobile Global)",
    sectionId: "games",
    providerId: "provider-midasbuy",
    externalProductId: "PUBG_UC_GLB",
    mappingStatus: "mapped",
  },
  {
    productId: "sahra-chat",
    productName: "سهرة شات (Sahra Chat)",
    sectionId: "voice-apps",
    providerId: "provider-top1store",
    externalProductId: "SAHRA_1500",
    mappingStatus: "mapped",
  },
  {
    productId: "pubg-tr",
    productName: "ببجي موبايل (النسخة التركية)",
    sectionId: "games",
    providerId: "provider-razergold",
    externalProductId: "",
    mappingStatus: "unmapped",
  },
];

let providersStore: ServiceProvider[] = structuredClone(INITIAL_PROVIDERS);
let mappingsStore: ProviderProductMapping[] = structuredClone(INITIAL_MAPPINGS);

export async function fetchAdminProviders(): Promise<ServiceProvider[]> {
  // TODO(BACKEND): GET /api/admin/providers
  return structuredClone(providersStore);
}

export async function saveAdminProvider(
  input: ServiceProviderInput
): Promise<ServiceProvider> {
  // TODO(BACKEND): POST/PUT /api/admin/providers (never log or return raw apiToken)
  const hasNewToken = Boolean(input.apiToken?.trim());
  if (input.id) {
    let updated: ServiceProvider | null = null;
    providersStore = providersStore.map((p) => {
      if (p.id !== input.id) return p;
      const tokenConfigured =
        input.integrationType === "manual"
          ? true
          : hasNewToken || p.tokenConfigured;
      updated = {
        ...p,
        name: input.name.trim(),
        code: input.code.trim().toUpperCase(),
        baseUrl: input.baseUrl.trim(),
        integrationType: input.integrationType,
        apiPreset: input.apiPreset,
        authType: input.authType,
        authParamName: input.authParamName.trim(),
        profileEndpoint: input.profileEndpoint.trim(),
        productsEndpoint: input.productsEndpoint.trim(),
        orderEndpoint: input.orderEndpoint.trim(),
        orderMethod: input.orderMethod,
        statusEndpoint: input.statusEndpoint.trim(),
        status: input.status,
        description: input.description.trim(),
        notes: input.notes?.trim(),
        tokenConfigured,
        maskedToken: hasNewToken
          ? `tok_••••_${input.apiToken!.trim().slice(-4)}`
          : p.maskedToken,
        lastError: tokenConfigured ? undefined : p.lastError,
      };
      return updated;
    });
    if (updated) return structuredClone(updated);
  }

  const tokenConfigured =
    input.integrationType === "manual" ? true : hasNewToken;
  const created: ServiceProvider = {
    id: `provider-${Date.now().toString(36)}`,
    name: input.name.trim(),
    code: input.code.trim().toUpperCase(),
    baseUrl: input.baseUrl.trim(),
    integrationType: input.integrationType,
    apiPreset: input.apiPreset,
    authType: input.authType,
    authParamName: input.authParamName.trim(),
    profileEndpoint: input.profileEndpoint.trim(),
    productsEndpoint: input.productsEndpoint.trim(),
    orderEndpoint: input.orderEndpoint.trim(),
    orderMethod: input.orderMethod,
    statusEndpoint: input.statusEndpoint.trim(),
    status: tokenConfigured ? "active" : "configuration_required",
    description: input.description.trim(),
    notes: input.notes?.trim(),
    tokenConfigured,
    maskedToken: hasNewToken
      ? `tok_••••_${input.apiToken!.trim().slice(-4)}`
      : undefined,
  };
  providersStore = [...providersStore, created];
  return structuredClone(created);
}

export async function toggleAdminProviderStatus(
  providerId: string
): Promise<ServiceProvider | null> {
  // TODO(BACKEND): PATCH /api/admin/providers/:id/status
  let updated: ServiceProvider | null = null;
  providersStore = providersStore.map((p) => {
    if (p.id !== providerId) return p;
    updated = {
      ...p,
      status: p.status === "active" ? "inactive" : "active",
    };
    return updated;
  });
  return updated ? structuredClone(updated) : null;
}

export async function checkAdminProviderConnection(
  providerId: string
): Promise<{ ok: boolean; message: string }> {
  // TODO(BACKEND): POST /api/admin/providers/:id/check-connection
  const target = providersStore.find((p) => p.id === providerId);
  if (!target) {
    return { ok: false, message: "المزود غير موجود." };
  }
  if (target.integrationType === "manual") {
    return { ok: true, message: "التنفيذ اليدوي جاهز ويعمل بشكل طبيعي." };
  }
  if (!target.baseUrl.trim() || !target.tokenConfigured) {
    providersStore = providersStore.map((p) =>
      p.id === providerId
        ? {
            ...p,
            status: "configuration_required",
            lastError: "يرجى ضبط Base URL و API Token قبل فحص الاتصال.",
          }
        : p
    );
    return {
      ok: false,
      message: "فشل الفحص: يرجى ضبط رابط الموقع و API Token أولاً.",
    };
  }
  providersStore = providersStore.map((p) =>
    p.id === providerId
      ? {
          ...p,
          status: "active",
          lastConnectionCheck: "الآن",
          lastBalance: p.lastBalance ?? "$500.00",
          lastError: undefined,
        }
      : p
  );
  return {
    ok: true,
    message: `تم التحقق من الاتصال بالمزود "${target.name}" بنجاح.`,
  };
}

export async function deleteAdminProvider(providerId: string): Promise<void> {
  // TODO(BACKEND): DELETE /api/admin/providers/:id
  if (providerId === "provider-manual") return;
  providersStore = providersStore.filter((p) => p.id !== providerId);
  mappingsStore = mappingsStore.filter((m) => m.providerId !== providerId);
}

export async function fetchAdminProviderMappings(
  providerId?: string
): Promise<ProviderProductMapping[]> {
  // TODO(BACKEND): GET /api/admin/providers/mappings
  const list = providerId
    ? mappingsStore.filter((m) => m.providerId === providerId)
    : mappingsStore;
  return structuredClone(list);
}

export async function saveAdminProviderMapping(
  mapping: ProviderProductMapping
): Promise<ProviderProductMapping> {
  // TODO(BACKEND): PUT /api/admin/providers/mappings
  const exists = mappingsStore.some(
    (m) =>
      m.productId === mapping.productId && m.providerId === mapping.providerId
  );
  if (exists) {
    mappingsStore = mappingsStore.map((m) =>
      m.productId === mapping.productId && m.providerId === mapping.providerId
        ? mapping
        : m
    );
  } else {
    mappingsStore = [...mappingsStore, mapping];
  }
  return structuredClone(mapping);
}

export async function fetchProviderExternalCatalog(input: {
  baseUrl: string;
  apiToken: string;
  apiPreset: ProviderApiPreset;
  tokenAlreadyConfigured?: boolean;
}): Promise<ProviderExternalProduct[]> {
  // TODO(BACKEND): Call real provider products endpoint (e.g. GET {baseUrl}{productsEndpoint}) with apiToken
  if (!input.baseUrl.trim()) {
    throw new Error("يرجى إدخال رابط الموقع (Base URL) قبل جلب البيانات.");
  }
  if (!input.apiToken.trim() && !input.tokenAlreadyConfigured) {
    throw new Error("يرجى إدخال مفتاح الربط (API Token) أولاً لجلب المنتجات.");
  }

  // SAMPLE DATA ONLY — Mock catalog grouped by Games, Voice Chat Apps, Digital Cards, Telecom
  return [
    {
      externalId: "EXT-SAHRA-CHAT",
      name: "سهرة شات (Sahra Chat)",
      categoryLabel: "تطبيقات الدردشة الصوتية",
      suggestedSectionId: "voice-apps",
      costPrice: 46,
      isMultiServer: true,
      packages: [
        { name: "1,500 كوينز", amount: "1500 Coins", costPrice: 46 },
        { name: "7,500 كوينز", amount: "7500 Coins", costPrice: 230 },
        { name: "15,000 كوينز", amount: "15000 Coins", costPrice: 455 },
      ],
    },
    {
      externalId: "EXT-LIKEE-LIVE",
      name: "لايكي لايف (Likee Live)",
      categoryLabel: "تطبيقات الدردشة الصوتية",
      suggestedSectionId: "voice-apps",
      costPrice: 54,
      isMultiServer: false,
      packages: [
        { name: "1,000 ماسة", amount: "1000 Diamonds", costPrice: 54 },
        { name: "5,000 ماسة", amount: "5000 Diamonds", costPrice: 270 },
      ],
    },
    {
      externalId: "EXT-SOULCHILL",
      name: "سول تشيل (SoulChill)",
      categoryLabel: "تطبيقات الدردشة الصوتية",
      suggestedSectionId: "voice-apps",
      costPrice: 41,
      isMultiServer: false,
      packages: [
        { name: "1,000 كريستالة", amount: "1000 Crystals", costPrice: 41 },
        { name: "5,000 كريستالة", amount: "5000 Crystals", costPrice: 205 },
      ],
    },
    {
      externalId: "EXT-PUBG-GLB",
      name: "ببجي موبايل جلوبال (PUBG UC)",
      categoryLabel: "شحن الألعاب",
      suggestedSectionId: "games",
      costPrice: 41,
      isMultiServer: false,
      packages: [
        { name: "60 UC", amount: "60 شدة", costPrice: 41 },
        { name: "325 UC", amount: "325 شدة", costPrice: 210 },
        { name: "660 UC", amount: "660 شدة", costPrice: 420 },
      ],
    },
    {
      externalId: "EXT-FREE-FIRE",
      name: "فري فاير (Free Fire Diamonds)",
      categoryLabel: "شحن الألعاب",
      suggestedSectionId: "games",
      costPrice: 44,
      isMultiServer: false,
      packages: [
        { name: "100 جوهرة", amount: "100 Diamonds", costPrice: 44 },
        { name: "530 جوهرة", amount: "530 Diamonds", costPrice: 222 },
      ],
    },
    {
      externalId: "EXT-GPLAY-US",
      name: "بطاقة جوجل بلاي أمريكي (Google Play US)",
      categoryLabel: "البطاقات الرقمية",
      suggestedSectionId: "digital-cards",
      costPrice: 242,
      isMultiServer: false,
      packages: [
        { name: "بطاقة $5", amount: "5 USD", costPrice: 242 },
        { name: "بطاقة $10", amount: "10 USD", costPrice: 485 },
      ],
    },
  ];
}
