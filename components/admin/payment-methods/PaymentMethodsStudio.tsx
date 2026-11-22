"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminShell } from "@/components/admin/AdminShellProvider";
import {
  AdminEmptyState,
  AdminPageSkeleton,
} from "@/components/admin/AdminStateFeedback";
import { PaymentMethodImageField } from "@/components/admin/payment-methods/PaymentMethodImageField";
import {
  AdminPaymentMethodsApiError,
  archiveAdminPaymentMethodApi,
  createAdminPaymentMethodApi,
  deletePaymentMethodImageApi,
  fetchAdminPaymentMethodsApi,
  toggleAdminPaymentMethodStatusApi,
  updateAdminPaymentMethodApi,
  uploadPaymentMethodImageApi,
} from "@/lib/api/admin-payment-methods";
import {
  FIELD_LIBRARY_TEMPLATES,
  PAYMENT_CATEGORY_LABELS,
} from "@/lib/mock/admin-payment-methods";
import type {
  PaymentBuilderField,
  PaymentFieldWidth,
  PaymentMethodCategory,
  PaymentMethodConfig,
  PaymentMethodNoteItem,
  ReceiverIdentifierType,
} from "@/lib/types/admin-payment-methods";
import type { LibraryFieldTemplate } from "@/lib/mock/admin-payment-methods";
import type { SupportedCurrencyCode } from "@/lib/types/payment-deposit";

type StudioMainTab = "overview" | "builder";
type BuilderSubTab = "basic" | "transfer" | "form" | "financial";

export function PaymentMethodsStudio() {
  const { searchQuery: globalSearchQuery } = useAdminShell();
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [methods, setMethods] = useState<PaymentMethodConfig[]>([]);
  const [studioTab, setStudioTab] = useState<StudioMainTab>("overview");
  const [builderSubTab, setBuilderSubTab] = useState<BuilderSubTab>("form");

  // Overview filters & Multi-selection
  const [localSearch, setLocalSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | PaymentMethodCategory
  >("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");
  const [checkedMethodIds, setCheckedMethodIds] = useState<string[]>([]);

  // Active method in Builder
  const [selectedMethodId, setSelectedMethodId] =
    useState<string>("pm-vodafone-cash");
  const [selectedFieldId, setSelectedFieldId] = useState<string>("fld-receipt");
  const [libraryQuery, setLibraryQuery] = useState("");

  // Modals & Dropdowns (NO Live Preview Modal)
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [deleteTargetMethods, setDeleteTargetMethods] = useState<
    PaymentMethodConfig[] | null
  >(null);

  // Add Receiver Wallet Modal
  const [addWalletModalOpen, setAddWalletModalOpen] = useState(false);
  const [newWalletTitle, setNewWalletTitle] = useState("");
  const [newWalletValue, setNewWalletValue] = useState("");
  const [newWalletIdentifierType, setNewWalletIdentifierType] =
    useState<ReceiverIdentifierType>("phone");

  // Add/Edit Note Modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteStyle, setNoteStyle] =
    useState<PaymentMethodNoteItem["style"]>("important");
  const [notePosition, setNotePosition] =
    useState<PaymentMethodNoteItem["position"]>("top");

  // Add New Payment Method Modal (with Note field inside!)
  const [createMethodModalOpen, setCreateMethodModalOpen] = useState(false);
  const [newMethodNameAr, setNewMethodNameAr] = useState("");
  const [newMethodNameEn, setNewMethodNameEn] = useState("");
  const [newMethodCode, setNewMethodCode] = useState("");
  const [newMethodCategory, setNewMethodCategory] =
    useState<PaymentMethodCategory>("local_wallet");
  const [newMethodCurrency, setNewMethodCurrency] =
    useState<SupportedCurrencyCode>("EGP");
  const [newMethodConversionRate, setNewMethodConversionRate] =
    useState<string>("1");
  const [newMethodMinAmount, setNewMethodMinAmount] = useState<string>("50");
  const [newMethodMaxAmount, setNewMethodMaxAmount] = useState<string>("10000");
  const [newMethodFeeText, setNewMethodFeeText] = useState<string>("0% مجاني");
  const [newMethodAccountLabel, setNewMethodAccountLabel] = useState<string>(
    "رقم الحساب / المحفظة المستلمة"
  );
  const [newMethodAccountValue, setNewMethodAccountValue] =
    useState<string>("");
  const [newMethodNoteTitle, setNewMethodNoteTitle] = useState<string>(
    "تعليمات مهمة قبل التحويل"
  );
  const [newMethodNoteContent, setNewMethodNoteContent] = useState<string>("");
  const [newMethodNoteStyle, setNewMethodNoteStyle] =
    useState<PaymentMethodNoteItem["style"]>("important");
  const [newMethodImageFile, setNewMethodImageFile] = useState<File | null>(
    null
  );
  const [creatingMethod, setCreatingMethod] = useState(false);

  // Edit Image state for activeMethod in Builder
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImageRemoved, setEditImageRemoved] = useState(false);
  const [savingImage, setSavingImage] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const loadMethodsFromBackend = useCallback(async () => {
    setInitialLoading(true);
    setLoadError(null);
    try {
      const loaded = await fetchAdminPaymentMethodsApi();
      setMethods(loaded);
      setSelectedMethodId((prev) =>
        loaded.some((m) => m.id === prev) ? prev : (loaded[0]?.id ?? "")
      );
    } catch (err) {
      setLoadError(
        err instanceof AdminPaymentMethodsApiError
          ? `تعذر تحميل وسائل الدفع (${err.statusCode}): ${err.message}`
          : "تعذر تحميل وسائل الدفع من الخادم."
      );
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMethodsFromBackend();
  }, [loadMethodsFromBackend]);

  // Persist method update to Backend API (never fake success before backend confirms)
  const persistMethods = (nextMethods: PaymentMethodConfig[]) => {
    const previous = methods;
    const changed = nextMethods.find((nextItem) => {
      const prevItem = previous.find((p) => p.id === nextItem.id);
      return prevItem && JSON.stringify(prevItem) !== JSON.stringify(nextItem);
    });
    setMethods(nextMethods);
    if (!changed) return;

    void updateAdminPaymentMethodApi(changed.id, changed)
      .then((saved) => {
        setMethods((curr) =>
          curr.map((m) => (m.id === saved.id ? saved : m))
        );
      })
      .catch((err) => {
        setMethods(previous);
        showToast(
          err instanceof AdminPaymentMethodsApiError
            ? err.message
            : "تعذر حفظ التعديلات على الخادم."
        );
      });
  };

  const activeMethod = useMemo(
    () => methods.find((m) => m.id === selectedMethodId) ?? methods[0],
    [methods, selectedMethodId]
  );

  const selectedField = useMemo(
    () =>
      activeMethod?.fields.find((f) => f.id === selectedFieldId) ??
      activeMethod?.fields[0],
    [activeMethod, selectedFieldId]
  );

  const filteredMethods = useMemo(() => {
    const q = (localSearch || globalSearchQuery).trim().toLowerCase();
    return methods.filter((m) => {
      if (categoryFilter !== "all" && m.category !== categoryFilter) {
        return false;
      }
      if (statusFilter === "active" && !m.isActive) return false;
      if (statusFilter === "inactive" && m.isActive) return false;
      if (q) {
        const hay = `${m.nameAr} ${m.nameEn} ${m.code} ${m.feeText} ${m.minLimitText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [methods, localSearch, globalSearchQuery, categoryFilter, statusFilter]);

  const filteredLibrary = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    if (!q) return FIELD_LIBRARY_TEMPLATES;
    return FIELD_LIBRARY_TEMPLATES.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.defaultTitle.toLowerCase().includes(q)
    );
  }, [libraryQuery]);

  const activeCount = useMemo(
    () => methods.filter((m) => m.isActive).length,
    [methods]
  );
  const inactiveCount = useMemo(
    () => methods.filter((m) => !m.isActive).length,
    [methods]
  );

  const handleToggleCheckMethod = (id: string) => {
    setCheckedMethodIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    if (checkedMethodIds.length === filteredMethods.length) {
      setCheckedMethodIds([]);
    } else {
      setCheckedMethodIds(filteredMethods.map((m) => m.id));
    }
  };

  const handleOpenMethodInBuilder = (methodId: string) => {
    setSelectedMethodId(methodId);
    setEditImageFile(null);
    setEditImageRemoved(false);
    const target = methods.find((m) => m.id === methodId);
    if (target && target.fields.length > 0) {
      const receiptField = target.fields.find((f) => f.id === "fld-receipt");
      setSelectedFieldId(receiptField ? receiptField.id : target.fields[0].id);
    }
    setStudioTab("builder");
  };

  const handleToggleMethodActive = async (methodId: string) => {
    const target = methods.find((m) => m.id === methodId);
    if (!target) return;
    try {
      const updated = await toggleAdminPaymentMethodStatusApi(
        methodId,
        !target.isActive
      );
      setMethods((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
      showToast(
        updated.isActive
          ? `تم تفعيل وسيلة الدفع "${updated.nameAr}" وظهورها في صفحة الشحن`
          : `تم تعطيل وسيلة الدفع "${updated.nameAr}" مؤقتاً`
      );
    } catch (err) {
      showToast(
        err instanceof AdminPaymentMethodsApiError
          ? err.message
          : "تعذر تغيير حالة وسيلة الدفع."
      );
    }
  };

  const handleDuplicateMethod = async (method: PaymentMethodConfig) => {
    try {
      const created = await createAdminPaymentMethodApi({
        ...structuredClone(method),
        code: `${method.code}_copy_${Date.now().toString(36).slice(-3)}`,
        nameAr: `${method.nameAr} (نسخة)`,
        featuredGradient: false,
        isActive: false,
      });
      setMethods((prev) => [created, ...prev]);
      showToast(`تم استنساخ وسيلة الدفع "${method.nameAr}" بنجاح`);
    } catch (err) {
      showToast(
        err instanceof AdminPaymentMethodsApiError
          ? err.message
          : "تعذر استنساخ وسيلة الدفع."
      );
    }
  };

  const handleCreateNewMethod = async () => {
    if (creatingMethod) return;
    if (!newMethodNameAr.trim()) {
      showToast("يرجى إدخال اسم طريقة الدفع بالعربية");
      return;
    }

    setCreatingMethod(true);
    let uploadedImageUrl: string | null = null;
    let uploadedImageKey: string | null = null;

    if (newMethodImageFile) {
      try {
        const uploaded = await uploadPaymentMethodImageApi(newMethodImageFile);
        uploadedImageUrl = uploaded.imageUrl;
        uploadedImageKey = uploaded.imageKey;
      } catch (err) {
        setCreatingMethod(false);
        showToast(
          err instanceof AdminPaymentMethodsApiError
            ? err.message
            : "تعذر رفع صورة طريقة الدفع إلى الخادم"
        );
        return;
      }
    }

    const generatedSlug =
      newMethodCode
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "_") ||
      `method_${Date.now().toString(36)}`;

    const minNum = Number(newMethodMinAmount) || 50;
    const maxNum = Number(newMethodMaxAmount) || 10000;
    const convRate =
      Number(newMethodConversionRate) ||
      (newMethodCurrency === "USD" ? 50 : 1);

    const initialNotes: PaymentMethodNoteItem[] = newMethodNoteContent.trim()
      ? [
          {
            id: `note-${Date.now().toString(36)}`,
            title: newMethodNoteTitle.trim() || "تعليمات مهمة قبل التحويل",
            content: newMethodNoteContent.trim(),
            style: newMethodNoteStyle,
            position: "top",
            visible: true,
          },
        ]
      : [];

    const initialWallets = newMethodAccountValue.trim()
      ? [
          {
            id: `w-${Date.now().toString(36)}`,
            title:
              newMethodAccountLabel.trim() || "رقم الحساب / المحفظة المستلمة",
            accountValue: newMethodAccountValue.trim(),
            status: "active" as const,
          },
        ]
      : [];

    const created: PaymentMethodConfig = {
      id: `pm-${Date.now().toString(36)}`,
      code: generatedSlug,
      nameAr: newMethodNameAr.trim(),
      nameEn: newMethodNameEn.trim() || newMethodNameAr.trim(),
      description: `إيداع وشحن الرصيد عبر ${newMethodNameAr.trim()}`,
      category: newMethodCategory,
      currency: newMethodCurrency,
      conversionRate: convRate,
      minAmount: minNum,
      maxAmount: maxNum,
      feePercentage: 0,
      badgeText: "جديد",
      badgeTone: "gold",
      icon:
        newMethodCategory === "crypto"
          ? "currency_bitcoin"
          : newMethodCategory === "bank_instapay"
            ? "account_balance"
            : "payments",
      imageUrl: uploadedImageUrl,
      imageKey: uploadedImageKey,
      iconWrapperClass: "bg-primary-container/15 text-primary-container",
      isActive: true,
      versionLabel: "النسخة v1.0 منشورة",
      lastModifiedText: "الآن",
      statsGrid: [
        {
          label: "الحدود المالية",
          value: `${minNum} - ${maxNum.toLocaleString("en-US")} ${newMethodCurrency}`,
          valueTone: "default",
        },
        {
          label: "الرسوم الإضافية",
          value: newMethodFeeText.trim() || "0% مجاني",
          valueTone: "mint",
        },
        {
          label: "سرعة المعالجة",
          value: "فوري (1 - 5 دقائق)",
          valueTone: "gold",
        },
        {
          label: "الملاحظات",
          value: `${initialNotes.length} ملاحظة مخصصة`,
          valueTone: "purple",
        },
      ],
      minLimitText: `${minNum} ${newMethodCurrency}`,
      maxLimitText: `${maxNum.toLocaleString("en-US")} ${newMethodCurrency}`,
      feeText: newMethodFeeText.trim() || "0% مجاني",
      alertNotice:
        initialNotes[0]?.content ||
        "يرجى التأكد من تحويل نفس القيمة المدخلة وإرفاق صورة الإيصال.",
      notes: initialNotes,
      smartRotationLimitText: "مفعلة تلقائياً",
      receiverWallets: initialWallets,
      fields: [
        {
          id: `fld-phone-${Date.now()}`,
          sectionId: "section_1",
          type: "phone",
          variableKey: "sender_account",
          label: "رقم الحساب أو المحفظة المحول منها",
          helperText: "أدخل رقم الحساب أو الهاتف الذي قمت بالتحويل منه",
          required: true,
          width: "50%",
        },
        {
          id: `fld-ref-${Date.now() + 1}`,
          sectionId: "section_1",
          type: "reference_code",
          variableKey: "reference_code",
          label: "رقم العملية المرجعي / كود الإشعار",
          helperText: "يساعد على سرعة التأكيد الفوري",
          required: false,
          width: "50%",
        },
        {
          id: "fld-receipt",
          sectionId: "section_2",
          type: "receipt_image",
          variableKey: "receipt_screenshot",
          label: "صورة إيصال التحويل (Screenshot)",
          helperText: "يرجى إرفاق لقطة شاشة واضحة لرسالة نجاح التحويل",
          required: true,
          width: "100%",
          allowedExtensions: ["JPG", "PNG", "WEBP"],
          maxFileSizeMb: 5,
        },
      ],
    };

    try {
      const saved = await createAdminPaymentMethodApi(created);
      setMethods((prev) => [saved, ...prev]);
      setSelectedMethodId(saved.id);
      setCreateMethodModalOpen(false);
      // Reset form
      setNewMethodNameAr("");
      setNewMethodNameEn("");
      setNewMethodCode("");
      setNewMethodAccountValue("");
      setNewMethodNoteContent("");
      setNewMethodImageFile(null);
      showToast(
        `تمت إضافة طريقة الدفع "${saved.nameAr}" وحفظها في قاعدة البيانات!`
      );
    } catch (err) {
      showToast(
        err instanceof AdminPaymentMethodsApiError
          ? err.message
          : "تعذر إنشاء وسيلة الدفع."
      );
    } finally {
      setCreatingMethod(false);
    }
  };

  const handleSaveActiveMethodImage = async () => {
    if (!activeMethod || savingImage) return;
    if (!editImageFile && !editImageRemoved) return;

    setSavingImage(true);
    try {
      let nextImageUrl: string | null = activeMethod.imageUrl ?? null;
      let nextImageKey: string | null = activeMethod.imageKey ?? null;

      if (editImageFile) {
        const uploaded = await uploadPaymentMethodImageApi(editImageFile, {
          previousImageKey: activeMethod.imageKey,
        });
        nextImageUrl = uploaded.imageUrl;
        nextImageKey = uploaded.imageKey;
      } else if (editImageRemoved) {
        if (activeMethod.imageKey) {
          await deletePaymentMethodImageApi(activeMethod.imageKey);
        }
        nextImageUrl = null;
        nextImageKey = null;
      }

      const next = methods.map((m) =>
        m.id === activeMethod.id
          ? {
              ...m,
              imageUrl: nextImageUrl,
              imageKey: nextImageKey,
              lastModifiedText: "الآن",
            }
          : m
      );
      persistMethods(next);
      setEditImageFile(null);
      setEditImageRemoved(false);
      showToast(
        nextImageUrl
          ? "تم تحديث صورة طريقة الدفع بنجاح"
          : "تم حذف صورة طريقة الدفع بنجاح"
      );
    } catch (err) {
      showToast(
        err instanceof AdminPaymentMethodsApiError
          ? err.message
          : "تعذر تحديث صورة طريقة الدفع عبر الخادم"
      );
    } finally {
      setSavingImage(false);
    }
  };

  const handleImportPreset = async (
    presetType: "vodafone" | "instapay" | "usdt"
  ) => {
    setTemplateMenuOpen(false);
    const suffix = Date.now().toString(36).slice(-4);
    const presetTemplates: Record<
      "vodafone" | "instapay" | "usdt",
      {
        code: string;
        nameAr: string;
        nameEn: string;
        category: PaymentMethodCategory;
        currency: SupportedCurrencyCode;
        conversionRate: number;
        minAmount: number;
        maxAmount: number;
        feeText: string;
        icon: string;
        iconWrapperClass: string;
      }
    > = {
      vodafone: {
        code: `vdf_cash_${suffix}`,
        nameAr: "فودافون كاش",
        nameEn: "Vodafone Cash EG",
        category: "local_wallet",
        currency: "EGP",
        conversionRate: 1,
        minAmount: 50,
        maxAmount: 10000,
        feeText: "0% مجاني بالكامل",
        icon: "contactless",
        iconWrapperClass: "bg-[#E60000]/15 text-[#ff3333] border-[#E60000]/35",
      },
      instapay: {
        code: `instapay_${suffix}`,
        nameAr: "إنستاباي مصر",
        nameEn: "InstaPay Egypt",
        category: "bank_instapay",
        currency: "EGP",
        conversionRate: 1,
        minAmount: 100,
        maxAmount: 50000,
        feeText: "0% مجاني",
        icon: "account_balance",
        iconWrapperClass: "bg-purple-500/15 text-purple-300 border-purple-500/35",
      },
      usdt: {
        code: `binance_pay_${suffix}`,
        nameAr: "Binance Pay (USDT)",
        nameEn: "Binance Pay",
        category: "crypto",
        currency: "USD",
        conversionRate: 50,
        minAmount: 5,
        maxAmount: 5000,
        feeText: "0% بدون رسوم",
        icon: "currency_bitcoin",
        iconWrapperClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
      },
    };

    const tpl = presetTemplates[presetType];

    try {
      const imported = await createAdminPaymentMethodApi({
        ...tpl,
        isActive: false,
        receiverWallets: [],
        fields: [
          {
            id: "fld-reference",
            sectionId: "section_1",
            type: "reference_code",
            variableKey: "reference_code",
            label:
              presetType === "usdt"
                ? "معرّف الطلب (Order ID)"
                : "رقم العملية / المرجع",
            helperText: "أدخل الرقم المرجعي الظاهر في الإيصال",
            required: true,
            width: "100%",
          },
          {
            id: "fld-receipt",
            sectionId: "section_2",
            type: "receipt_image",
            variableKey: "receipt_image",
            label: "صورة إيصال التحويل",
            helperText: "ارفق لقطة شاشة واضحة للإيصال (PNG / JPG / WEBP)",
            required: true,
            width: "100%",
            allowedExtensions: ["JPG", "PNG", "WEBP"],
            maxFileSizeMb: 5,
          },
        ],
      });
      setMethods((prev) => [imported, ...prev]);
      setSelectedMethodId(imported.id);
      setStudioTab("builder");
      showToast(`تم استيراد قالب "${imported.nameAr}" (غير نشط — أضف محفظة الاستلام ثم فعّله)`);
    } catch (err) {
      showToast(
        err instanceof AdminPaymentMethodsApiError
          ? err.message
          : "تعذر استيراد القالب."
      );
    }
  };

  const handleAddFieldFromLibrary = (tpl: LibraryFieldTemplate) => {
    if (!activeMethod) return;
    const newField: PaymentBuilderField = {
      id: `fld-${Date.now().toString(36)}`,
      sectionId: tpl.defaultSection,
      type: tpl.type,
      variableKey: `${tpl.defaultKey}_${activeMethod.fields.length + 1}`,
      label: tpl.defaultTitle,
      helperText: tpl.defaultHelper,
      required: tpl.defaultRequired,
      width: tpl.defaultWidth,
      allowedExtensions:
        tpl.type === "receipt_image"
          ? ["JPG", "PNG", "WEBP"]
          : tpl.type === "pdf_document"
            ? ["PDF"]
            : undefined,
      maxFileSizeMb:
        tpl.type === "receipt_image" || tpl.type === "pdf_document"
          ? 5
          : undefined,
      conditionalRule: `الحالة: إظهار هذا الحقل دائماً لجميع عمليات ${activeMethod.nameAr}.`,
    };

    const next = methods.map((m) =>
      m.id === activeMethod.id
        ? {
            ...m,
            lastModifiedText: "الآن",
            fields: [...m.fields, newField],
          }
        : m
    );
    persistMethods(next);
    setSelectedFieldId(newField.id);
    showToast(`تمت إضافة الحقل "${newField.label}" إلى نموذج العميل`);
  };

  const handleUpdateSelectedField = (patch: Partial<PaymentBuilderField>) => {
    if (!activeMethod || !selectedField) return;
    const next = methods.map((m) =>
      m.id === activeMethod.id
        ? {
            ...m,
            lastModifiedText: "الآن",
            fields: m.fields.map((f) =>
              f.id === selectedField.id ? { ...f, ...patch } : f
            ),
          }
        : m
    );
    persistMethods(next);
  };

  const handleDeleteField = (fieldId: string) => {
    if (!activeMethod) return;
    if (activeMethod.fields.length <= 1) {
      showToast("يجب أن يحتوي النموذج على حقل واحد على الأقل");
      return;
    }
    const remaining = activeMethod.fields.filter((f) => f.id !== fieldId);
    const next = methods.map((m) =>
      m.id === activeMethod.id
        ? { ...m, lastModifiedText: "الآن", fields: remaining }
        : m
    );
    persistMethods(next);
    if (selectedFieldId === fieldId && remaining[0]) {
      setSelectedFieldId(remaining[0].id);
    }
    showToast("تم حذف الحقل من نموذج الإيداع");
  };

  const handleAddReceiverWallet = () => {
    if (!activeMethod) return;
    if (!newWalletTitle.trim() || !newWalletValue.trim()) {
      showToast("يرجى إدخال اسم المحفظة ورقم الحساب");
      return;
    }
    const next = methods.map((m) =>
      m.id === activeMethod.id
        ? {
            ...m,
            receiverWallets: [
              ...m.receiverWallets,
              {
                id: `w-${Date.now().toString(36)}`,
                title: newWalletTitle.trim(),
                accountValue: newWalletValue.trim(),
                identifierType: newWalletIdentifierType,
                status: "active" as const,
              },
            ],
          }
        : m
    );
    persistMethods(next);
    setNewWalletTitle("");
    setNewWalletValue("");
    setNewWalletIdentifierType("phone");
    setAddWalletModalOpen(false);
    showToast("تمت إضافة حساب الاستلام الجديد بنجاح");
  };

  const handleDeleteWallet = (walletId: string) => {
    if (!activeMethod) return;
    const next = methods.map((m) =>
      m.id === activeMethod.id
        ? {
            ...m,
            receiverWallets: m.receiverWallets.filter((w) => w.id !== walletId),
          }
        : m
    );
    persistMethods(next);
    showToast("تم حذف حساب الاستلام");
  };

  const handleOpenAddNoteModal = (note?: PaymentMethodNoteItem) => {
    if (note) {
      setEditingNoteId(note.id);
      setNoteTitle(note.title);
      setNoteContent(note.content);
      setNoteStyle(note.style);
      setNotePosition(note.position);
    } else {
      setEditingNoteId(null);
      setNoteTitle("تعليمات مهمة قبل التحويل");
      setNoteContent("");
      setNoteStyle("important");
      setNotePosition("top");
    }
    setNoteModalOpen(true);
  };

  const handleSaveNote = () => {
    if (!activeMethod) return;
    if (!noteTitle.trim() || !noteContent.trim()) {
      showToast("يرجى إدخال عنوان ونص الملاحظة");
      return;
    }

    const currentNotes = activeMethod.notes ?? [];
    let updatedNotes: PaymentMethodNoteItem[];

    if (editingNoteId) {
      updatedNotes = currentNotes.map((n) =>
        n.id === editingNoteId
          ? {
              ...n,
              title: noteTitle.trim(),
              content: noteContent.trim(),
              style: noteStyle,
              position: notePosition,
            }
          : n
      );
    } else {
      updatedNotes = [
        ...currentNotes,
        {
          id: `note-${Date.now().toString(36)}`,
          title: noteTitle.trim(),
          content: noteContent.trim(),
          style: noteStyle,
          position: notePosition,
          visible: true,
        },
      ];
    }

    const next = methods.map((m) =>
      m.id === activeMethod.id
        ? {
            ...m,
            notes: updatedNotes,
            alertNotice: updatedNotes[0]?.content || m.alertNotice,
          }
        : m
    );
    persistMethods(next);
    setNoteModalOpen(false);
    showToast(
      editingNoteId
        ? "تم تحديث الملاحظة وحفظها لصفحة العميل"
        : "تمت إضافة الملاحظة الجديدة لطريقة الدفع"
    );
  };

  const handleDeleteNote = (noteId: string) => {
    if (!activeMethod) return;
    const updatedNotes = (activeMethod.notes ?? []).filter(
      (n) => n.id !== noteId
    );
    const next = methods.map((m) =>
      m.id === activeMethod.id
        ? {
            ...m,
            notes: updatedNotes,
            alertNotice: updatedNotes[0]?.content || "",
          }
        : m
    );
    persistMethods(next);
    showToast("تم حذف الملاحظة من طريقة الدفع");
  };

  const handleConfirmDeleteMethods = async () => {
    if (!deleteTargetMethods || deleteTargetMethods.length === 0) return;
    const idsToDelete = new Set(deleteTargetMethods.map((m) => m.id));
    if (idsToDelete.size >= methods.length) {
      showToast("يجب الإبقاء على وسيلة دفع واحدة على الأقل في النظام");
      setDeleteTargetMethods(null);
      return;
    }

    try {
      await Promise.all(
        deleteTargetMethods.map((m) => archiveAdminPaymentMethodApi(m.id))
      );
      const nextList = methods.filter((m) => !idsToDelete.has(m.id));
      setMethods(nextList);
      setCheckedMethodIds((prev) => prev.filter((id) => !idsToDelete.has(id)));
      if (idsToDelete.has(selectedMethodId) && nextList[0]) {
        setSelectedMethodId(nextList[0].id);
      }
      showToast(
        deleteTargetMethods.length === 1
          ? `تمت أرشفة وسيلة الدفع "${deleteTargetMethods[0].nameAr}" بنجاح`
          : `تمت أرشفة (${deleteTargetMethods.length}) وسائل دفع محددة بنجاح`
      );
    } catch (err) {
      showToast(
        err instanceof AdminPaymentMethodsApiError
          ? err.message
          : "تعذر أرشفة وسيلة الدفع."
      );
    } finally {
      setDeleteTargetMethods(null);
    }
  };

  if (initialLoading) {
    return <AdminPageSkeleton variant="detail" />;
  }

  if (loadError) {
    return (
      <div className="p-6 rounded-2xl bg-error-container/20 border border-error/40 text-error space-y-3">
        <div className="flex items-center gap-2 font-bold">
          <span className="material-symbols-outlined text-[22px]">error</span>
          <span>{loadError}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadMethodsFromBackend()}
          className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container font-bold text-label-md cursor-pointer"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  const section1Fields = (activeMethod?.fields ?? []).filter(
    (f) => f.sectionId === "section_1"
  );
  const section2Fields = (activeMethod?.fields ?? []).filter(
    (f) => f.sectionId === "section_2"
  );
  const activeNotes = activeMethod?.notes ?? [];

  return (
    <div className="flex flex-col w-full space-y-space-xl text-on-surface">
      {/* Floating Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-surface-container-high/95 text-on-surface font-label-md text-body-md shadow-2xl backdrop-blur-md border border-primary-container/40"
        >
          <span className="material-symbols-outlined text-[20px] text-primary-container">
            check_circle
          </span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP STUDIO HEADER & BREADCRUMB */}
      <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-space-md pb-space-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-on-surface-variant font-label-md text-label-md">
            <span>الرئيسية</span>
            <span className="text-outline-variant">/</span>
            <span>الإعدادات المالية</span>
            <span className="text-outline-variant">/</span>
            <span className="text-primary font-bold">
              استوديو إدارة وسائل الدفع
            </span>
          </div>
          <div className="flex items-center gap-space-sm pt-1 flex-wrap">
            <h1 className="font-headline-lg text-headline-lg text-on-surface font-extrabold tracking-tight">
              إدارة وسائل الدفع
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-secondary font-label-sm text-label-sm border border-secondary/20 font-bold">
              Studio v2.4 Pro
            </span>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">
            أنشئ وخصص بوابات وطرق الدفع والملاحظات ونماذج إيداع الرصيد لعملاء
            ركن روقان بمرونة تامة ودون الحاجة لأي كود برمجي.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-space-sm w-full xl:w-auto">
          <button
            type="button"
            onClick={() => setCreateMethodModalOpen(true)}
            className="flex items-center justify-center gap-2 px-space-md py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold shadow-[0_0_20px_rgba(255,196,0,0.3)] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">
              add_circle
            </span>
            <span>إضافة طريقة دفع جديدة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              persistMethods([...methods].reverse());
              showToast("تم تحديث ترتيب ظهور وسائل الدفع للعملاء");
            }}
            className="flex items-center justify-center gap-2 px-space-md py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-lg text-label-lg font-semibold hover:bg-surface-bright active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-secondary">
              reorder
            </span>
            <span>ترتيب الظهور</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((prev) => !prev)}
              className="flex items-center justify-center gap-2 px-space-md py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-lg text-label-lg font-semibold hover:bg-surface-bright active:scale-95 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px] text-tertiary">
                dataset
              </span>
              <span>استيراد قالب جاهز</span>
              <span className="material-symbols-outlined text-[16px]">
                expand_more
              </span>
            </button>

            {templateMenuOpen && (
              <div className="absolute left-0 top-full mt-2 w-60 p-1.5 rounded-xl bg-surface-container-highest shadow-[0_12px_32px_rgba(0,0,0,0.5)] border border-surface-bright z-50">
                <div className="px-3 py-1.5 text-on-surface-variant font-label-sm text-label-sm">
                  قوالب مسبقة التجهيز
                </div>
                <button
                  type="button"
                  onClick={() => handleImportPreset("vodafone")}
                  className="w-full text-right px-3 py-2 rounded-lg text-on-surface hover:bg-surface-bright font-body-md text-body-md flex items-center justify-between cursor-pointer"
                >
                  <span>محفظة ذكية (فودافون كاش)</span>
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    bolt
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleImportPreset("instapay")}
                  className="w-full text-right px-3 py-2 rounded-lg text-on-surface hover:bg-surface-bright font-body-md text-body-md flex items-center justify-between cursor-pointer"
                >
                  <span>تحويل بنكي / InstaPay</span>
                  <span className="material-symbols-outlined text-[16px] text-secondary">
                    account_balance
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleImportPreset("usdt")}
                  className="w-full text-right px-3 py-2 rounded-lg text-on-surface hover:bg-surface-bright font-body-md text-body-md flex items-center justify-between cursor-pointer"
                >
                  <span>كريبتو (USDT TRC-20)</span>
                  <span className="material-symbols-outlined text-[16px] text-tertiary">
                    currency_bitcoin
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {!activeMethod ? (
        <div className="rounded-2xl bg-surface-container border border-surface-container-highest/60 p-8 text-center space-y-5">
          <AdminEmptyState
            icon="payments"
            title="لا توجد وسائل دفع مضافة"
            description="ابدأ بإضافة وسيلة دفع جديدة أو استيراد أحد القوالب الجاهزة ثم أضف حسابات الاستلام الحقيقية وفعّلها."
          />
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setCreateMethodModalOpen(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold shadow-[0_0_20px_rgba(255,196,0,0.25)] hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                add_circle
              </span>
              <span>إضافة وسيلة دفع</span>
            </button>
            <button
              type="button"
              onClick={() => void handleImportPreset("vodafone")}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-bright cursor-pointer"
            >
              استيراد قالب فودافون كاش
            </button>
            <button
              type="button"
              onClick={() => void handleImportPreset("instapay")}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-bright cursor-pointer"
            >
              استيراد قالب InstaPay
            </button>
            <button
              type="button"
              onClick={() => void handleImportPreset("usdt")}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-bright cursor-pointer"
            >
              استيراد قالب Binance Pay (USDT)
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 4 KPI STATS OVERVIEW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        <div className="p-space-lg rounded-2xl bg-surface-container flex flex-col justify-between shadow-md relative overflow-hidden group hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-label-md text-on-surface-variant font-medium">
              إجمالي وسائل الدفع المعتمدة
            </span>
            <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[22px]">
                account_balance_wallet
              </span>
            </div>
          </div>
          <div className="mt-space-md flex items-baseline justify-between">
            <span className="font-headline-lg text-headline-lg font-extrabold text-on-surface">
              {methods.length}{" "}
              <span className="font-body-md text-body-md text-on-surface-variant font-normal">
                وسائل
              </span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-primary-container/20 text-primary-fixed-dim font-label-sm text-label-sm font-bold">
              مربوطة بصفحة الشحن
            </span>
          </div>
          <div className="w-full bg-surface-container-high h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-primary-container h-full rounded-full"
              style={{ width: "100%" }}
            />
          </div>
        </div>

        <div className="p-space-lg rounded-2xl bg-surface-container flex flex-col justify-between shadow-md relative overflow-hidden group hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-label-md text-on-surface-variant font-medium">
              وسائل نشطة لاستقبال الطلبات
            </span>
            <div className="w-10 h-10 rounded-xl bg-tertiary-container/20 flex items-center justify-center text-tertiary">
              <span className="material-symbols-outlined text-[22px]">
                check_circle
              </span>
            </div>
          </div>
          <div className="mt-space-md flex items-baseline justify-between">
            <div className="flex items-center gap-2">
              <span className="font-headline-lg text-headline-lg font-extrabold text-tertiary">
                {activeCount}
              </span>
              <span className="w-2.5 h-2.5 rounded-full bg-tertiary animate-ping" />
            </div>
            <span className="font-label-md text-label-md text-tertiary font-bold">
              جاهزة ومتاحة للعملاء
            </span>
          </div>
          <div className="w-full bg-surface-container-high h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-tertiary h-full rounded-full"
              style={{
                width: `${methods.length ? (activeCount / methods.length) * 100 : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="p-space-lg rounded-2xl bg-surface-container flex flex-col justify-between shadow-md relative overflow-hidden group hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-label-md text-on-surface-variant font-medium">
              معطلة أو تحت الصيانة
            </span>
            <div className="w-10 h-10 rounded-xl bg-error-container/30 flex items-center justify-center text-error">
              <span className="material-symbols-outlined text-[22px]">
                pause_circle
              </span>
            </div>
          </div>
          <div className="mt-space-md flex items-baseline justify-between">
            <span className="font-headline-lg text-headline-lg font-extrabold text-on-surface">
              {inactiveCount}{" "}
              <span className="font-body-md text-body-md text-on-surface-variant font-normal">
                بوابات
              </span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-error-container/20 text-error font-label-sm text-label-sm font-bold">
              صيانة / متوقفة
            </span>
          </div>
          <div className="w-full bg-surface-container-high h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-error h-full rounded-full"
              style={{
                width: `${methods.length ? (inactiveCount / methods.length) * 100 : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="p-space-lg rounded-2xl bg-surface-container flex flex-col justify-between shadow-md relative overflow-hidden group hover:-translate-y-0.5 transition-all">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-label-md text-on-surface-variant font-medium">
              عمليات الإيداع الناجحة (30 يوم)
            </span>
            <div className="w-10 h-10 rounded-xl bg-secondary-container flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-[22px]">
                payments
              </span>
            </div>
          </div>
          <div className="mt-space-md flex items-baseline justify-between">
            <div>
              <span className="font-headline-lg text-headline-lg font-extrabold text-on-surface">
                1,842
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant block mt-0.5">
                482,900 EGP
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-tertiary-container/20 text-tertiary font-label-sm text-label-sm font-bold flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">
                trending_up
              </span>{" "}
              18.4%
            </span>
          </div>
          <div className="w-full bg-surface-container-high h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-secondary h-full rounded-full"
              style={{ width: "92%" }}
            />
          </div>
        </div>
      </div>

      {/* STUDIO MODE SWITCHER TABS + SELECTION & DELETE ACTIONS (Preview Removed!) */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-space-sm p-1.5 rounded-2xl bg-surface-container">
        <div className="flex items-center gap-1 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setStudioTab("overview")}
            className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-space-lg py-2.5 rounded-xl font-title-md text-title-md font-bold transition-all cursor-pointer ${
              studioTab === "overview"
                ? "bg-primary-container text-on-primary-container shadow-md"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              dashboard_customize
            </span>
            <span>لوحة بطاقات وسائل الدفع</span>
            <span
              className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm font-bold ${
                studioTab === "overview"
                  ? "bg-on-primary-container/20 text-on-primary-container"
                  : "bg-surface-container-high text-on-surface-variant"
              }`}
            >
              {methods.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end px-2">
          <button
            type="button"
            onClick={handleSelectAllFiltered}
            className="px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface font-label-md text-label-md flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">
              {checkedMethodIds.length > 0 &&
              checkedMethodIds.length === filteredMethods.length
                ? "check_box"
                : "check_box_outline_blank"}
            </span>
            <span>
              {checkedMethodIds.length > 0 &&
              checkedMethodIds.length === filteredMethods.length
                ? "إلغاء تحديد الكل"
                : `تحديد الكل (${checkedMethodIds.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (checkedMethodIds.length > 0) {
                const selectedObjs = methods.filter((m) =>
                  checkedMethodIds.includes(m.id)
                );
                setDeleteTargetMethods(selectedObjs);
              } else {
                setDeleteTargetMethods([activeMethod]);
              }
            }}
            className="px-3.5 py-1.5 rounded-lg bg-error-container/30 text-error hover:bg-error-container/50 border border-error/30 font-label-md text-label-md font-bold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">
              delete_sweep
            </span>
            <span>
              {checkedMethodIds.length > 0
                ? `حذف المحدد (${checkedMethodIds.length})`
                : `حذف (${activeMethod.nameAr})`}
            </span>
          </button>
        </div>
      </div>

      {/* SECTION A: PAYMENT METHODS CARDS OVERVIEW */}
      <div className="flex flex-col space-y-space-md">
        {/* Filter Toolbar */}
        <div className="p-space-md rounded-2xl bg-surface-container flex flex-col lg:flex-row items-center justify-between gap-space-md">
          <div className="flex flex-1 flex-col sm:flex-row items-center gap-space-sm w-full lg:w-auto">
            <div className="relative w-full sm:w-72">
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                search
              </span>
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="ابحث بالاسم، المعرف، أو الرسوم..."
                className="w-full bg-surface-container-high py-2 pr-10 pl-4 rounded-xl text-on-surface placeholder:text-on-surface-variant font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </div>

            <select
              aria-label="تصفية حسب التصنيف"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(
                  e.target.value as "all" | PaymentMethodCategory
                )
              }
              className="w-full sm:w-52 bg-surface-container-high text-on-surface py-2 px-3 rounded-xl font-body-md text-body-md focus:outline-none cursor-pointer"
            >
              <option value="all">كل التصنيفات ({methods.length})</option>
              {Object.entries(PAYMENT_CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب الحالة"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "inactive")
              }
              className="w-full sm:w-40 bg-surface-container-high text-on-surface py-2 px-3 rounded-xl font-body-md text-body-md focus:outline-none cursor-pointer"
            >
              <option value="all">كل الحالات</option>
              <option value="active">نشط ومفعل</option>
              <option value="inactive">معطل ومسودة</option>
            </select>
          </div>

          <div className="flex items-center gap-space-sm w-full lg:w-auto justify-end">
            <span className="font-label-md text-label-md text-on-surface-variant hidden sm:inline">
              الترتيب:
            </span>
            <button
              type="button"
              onClick={() => {
                persistMethods([...methods].reverse());
                showToast("تم عكس ترتيب أولوية العرض");
              }}
              className="px-3 py-2 rounded-xl bg-surface-container-high text-on-surface font-label-md text-label-md flex items-center gap-1.5 hover:bg-surface-bright cursor-pointer"
            >
              <span>أولوية العرض</span>
              <span className="material-symbols-outlined text-[16px]">
                swap_vert
              </span>
            </button>
            <div className="h-6 w-px bg-surface-container-high" />
            <div className="flex items-center bg-surface-container-high rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setViewLayout("grid")}
                aria-label="عرض شبكي"
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewLayout === "grid"
                    ? "bg-surface-container text-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  grid_view
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewLayout("list")}
                aria-label="عرض قائمة"
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewLayout === "list"
                    ? "bg-surface-container text-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  format_list_bulleted
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Cards Grid with Selection Checkbox & Delete Action */}
        <div
          className={
            viewLayout === "grid"
              ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-lg"
              : "flex flex-col gap-space-md"
          }
        >
          {filteredMethods.map((method) => {
            const isSelected = method.id === activeMethod.id;
            const isChecked = checkedMethodIds.includes(method.id);
            const badgeClass =
              method.badgeTone === "gold"
                ? "bg-primary-container/20 text-primary-container"
                : method.badgeTone === "mint"
                  ? "bg-tertiary-container/20 text-tertiary"
                  : method.badgeTone === "purple"
                    ? "bg-secondary-container text-secondary"
                    : "bg-surface-container-high text-on-surface-variant";

            return (
              <div
                key={method.id}
                onClick={() => setSelectedMethodId(method.id)}
                className={`rounded-2xl p-space-lg shadow-lg relative flex flex-col justify-between overflow-hidden group hover:-translate-y-0.5 transition-all cursor-pointer border-2 ${
                  method.isActive
                    ? "bg-surface-container"
                    : "bg-surface-container/70 opacity-85 hover:opacity-100"
                } ${
                  isChecked
                    ? "border-primary-container shadow-[0_0_25px_rgba(255,196,0,0.22)]"
                    : isSelected
                      ? "border-primary-container/50"
                      : "border-transparent"
                }`}
              >
                {method.featuredGradient && (
                  <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-primary-container via-error to-secondary" />
                )}

                <div>
                  <div className="flex items-start justify-between gap-space-sm">
                    <div className="flex items-center gap-3">
                      {/* Selection Checkbox */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleCheckMethod(method.id);
                        }}
                        title="تحديد طريقة الدفع"
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                          isChecked
                            ? "bg-primary-container border-primary-container text-on-primary-container"
                            : "bg-surface-container-high border-surface-container-highest text-transparent hover:border-primary-container/60"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px] font-bold">
                          check
                        </span>
                      </button>

                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner shrink-0 overflow-hidden ${
                          method.imageUrl ? "bg-surface-container-high" : `p-2.5 ${method.iconWrapperClass}`
                        }`}
                      >
                        {method.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={method.imageUrl}
                            alt={method.nameAr}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="material-symbols-outlined text-[26px]">
                            {method.icon}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-title-md text-title-md text-on-surface font-bold">
                            {method.nameAr}
                          </h3>
                          {method.badgeText && (
                            <span
                              className={`px-2 py-0.5 rounded font-label-sm text-label-sm font-bold ${badgeClass}`}
                            >
                              {method.badgeText}
                            </span>
                          )}
                        </div>
                        <div className="font-label-sm text-label-sm text-on-surface-variant mt-0.5">
                          {method.nameEn} ({method.code})
                        </div>
                      </div>
                    </div>

                    {method.isActive ? (
                      <span className="px-2.5 py-1 rounded-full bg-tertiary-container/20 text-tertiary font-label-sm text-label-sm font-bold flex items-center gap-1 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />{" "}
                        نشط
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-error-container/20 text-error font-label-sm text-label-sm font-bold flex items-center gap-1 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-error" />{" "}
                        معطل
                      </span>
                    )}
                  </div>

                  {/* Stats Box */}
                  <div
                    className={`grid grid-cols-2 gap-2 mt-space-md p-space-md rounded-xl ${
                      method.isActive
                        ? "bg-surface-container-high/60"
                        : "bg-surface-container-high/40"
                    }`}
                  >
                    {method.statsGrid.map((st, idx) => {
                      const valColor =
                        st.valueTone === "mint"
                          ? "text-tertiary"
                          : st.valueTone === "gold"
                            ? "text-primary"
                            : st.valueTone === "purple"
                              ? "text-secondary"
                              : st.valueTone === "error"
                                ? "text-error"
                                : "text-on-surface";

                      return (
                        <div key={`${method.id}-st-${idx}`}>
                          <span className="font-label-sm text-label-sm text-on-surface-variant block">
                            {st.label}
                          </span>
                          <span
                            className={`font-label-md text-label-md font-bold ${valColor}`}
                          >
                            {st.value}
                          </span>
                        </div>
                      );
                    })}

                    {method.warningText && (
                      <div className="col-span-2 pt-1">
                        <span className="font-label-sm text-label-sm text-error flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">
                            warning
                          </span>{" "}
                          {method.warningText}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer Actions (Preview button removed, Note & Delete buttons included) */}
                <div
                  className="pt-space-md mt-space-sm flex items-center justify-between"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenMethodInBuilder(method.id)}
                      className={`px-3.5 py-2 rounded-xl font-label-md text-label-md font-bold flex items-center gap-1 transition-all cursor-pointer ${
                        isSelected
                          ? "bg-primary-container text-on-primary-container hover:brightness-105"
                          : "bg-surface-container-high text-on-surface hover:bg-surface-bright"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        edit_note
                      </span>
                      <span>تعديل النموذج</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMethodId(method.id);
                        handleOpenAddNoteModal();
                      }}
                      title="إضافة ملاحظة لطريقة الدفع"
                      className="p-2 rounded-xl bg-surface-container-high text-primary hover:bg-surface-bright transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        note_add
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDuplicateMethod(method)}
                      title="تكرار طريقة الدفع"
                      className="p-2 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        content_copy
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTargetMethods([method])}
                      title="حذف طريقة الدفع"
                      className="p-2 rounded-xl bg-error-container/20 text-error hover:bg-error-container/40 transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        delete
                      </span>
                    </button>
                  </div>

                  {/* Toggle Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={method.isActive}
                    aria-label={`تبديل حالة ${method.nameAr}`}
                    onClick={() => handleToggleMethodActive(method.id)}
                    className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                      method.isActive
                        ? "bg-tertiary-container"
                        : "bg-surface-container-highest"
                    }`}
                  >
                    <span
                      className={`absolute top-[2px] w-5 h-5 rounded-full bg-white transition-all ${
                        method.isActive ? "left-[2px]" : "right-[2px]"
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION B: THE ULTIMATE VISUAL PAYMENT METHOD BUILDER */}
      <div className="flex flex-col space-y-space-md" id="section-builder">
        {/* Builder Top Sticky Action Bar (Preview button removed, Add Note & Delete & Publish included) */}
        <div className="p-space-md rounded-2xl bg-surface-container flex flex-col lg:flex-row items-center justify-between gap-space-md shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-container/20 flex items-center justify-center text-primary-container font-bold">
              <span className="material-symbols-outlined text-[24px]">
                tune
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-title-md text-title-md font-bold text-on-surface">
                  محرر طريقة الدفع: {activeMethod.nameAr} ({activeMethod.nameEn}
                  )
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-tertiary-container/20 text-tertiary font-label-sm text-label-sm font-bold">
                  {activeMethod.versionLabel}
                </span>
              </div>
              <div className="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-2 mt-0.5">
                <span>
                  المعرف البرمجي:{" "}
                  <code className="text-primary font-mono">
                    {activeMethod.code}
                  </code>
                </span>
                <span>•</span>
                <span>آخر تعديل: {activeMethod.lastModifiedText}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-space-sm flex-wrap">
            <button
              type="button"
              onClick={() => handleOpenAddNoteModal()}
              className="px-3.5 py-2 rounded-xl bg-surface-container-high text-primary hover:bg-surface-bright font-label-lg text-label-lg flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                note_add
              </span>
              <span>إضافة ملاحظة</span>
            </button>

            <button
              type="button"
              onClick={() => setDeleteTargetMethods([activeMethod])}
              className="px-3.5 py-2 rounded-xl bg-error-container/25 text-error hover:bg-error-container/40 font-label-lg text-label-lg flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                delete
              </span>
              <span>حذف هذه الطريقة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                persistMethods([...methods]);
                showToast(
                  `تم حفظ ونشر إعدادات (${activeMethod.nameAr}) فوراً في صفحة إضافة الرصيد للعميل`
                );
              }}
              className="px-space-md py-2 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold shadow-[0_0_15px_rgba(255,196,0,0.3)] hover:brightness-105 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                rocket_launch
              </span>
              <span>نشر التغييرات فورا</span>
            </button>
          </div>
        </div>

        {/* Payment Method Image Editor Card */}
        <div className="rounded-2xl bg-surface-container p-space-md border border-surface-container-highest/50 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex-1">
            <PaymentMethodImageField
              currentImageUrl={activeMethod.imageUrl}
              selectedFile={editImageFile}
              removedCurrent={editImageRemoved}
              fallbackIcon={activeMethod.icon}
              disabled={savingImage}
              onSelectFile={(file) => {
                setEditImageFile(file);
                setEditImageRemoved(false);
              }}
              onRemoveImage={() => {
                setEditImageFile(null);
                setEditImageRemoved(true);
              }}
            />
          </div>
          {(editImageFile || editImageRemoved) && (
            <button
              type="button"
              disabled={savingImage}
              onClick={() => void handleSaveActiveMethodImage()}
              className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-md text-xs font-bold hover:brightness-105 disabled:opacity-50 cursor-pointer shrink-0"
            >
              {savingImage ? "جاري الحفظ..." : "حفظ تغيير الصورة"}
            </button>
          )}
        </div>

        {/* TAB 3 DEDICATED WORKSPACE (THREE-COLUMN EXPANSIVE BUILDER) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-start">
          {/* COLUMN 1 (RIGHT in RTL): FIELD COMPONENTS LIBRARY (3 Cols) */}
          <div className="lg:col-span-3 rounded-2xl bg-surface-container p-space-md space-y-space-md shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  category
                </span>
                <h3 className="font-title-md text-title-md text-on-surface font-bold">
                  مكتبة الحقول
                </h3>
              </div>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                {FIELD_LIBRARY_TEMPLATES.length} عنصر
              </span>
            </div>

            <div className="relative">
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[16px]">
                search
              </span>
              <input
                type="text"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="ابحث عن نوع حقل..."
                className="w-full bg-surface-container-high py-1.5 pr-8 pl-3 rounded-lg text-on-surface placeholder:text-on-surface-variant font-label-md text-label-md focus:outline-none"
              />
            </div>

            {/* Component Groups */}
            <div className="space-y-space-sm overflow-y-auto max-h-[620px] pr-0.5">
              {(
                [
                  {
                    group: "text",
                    title: "حقول النصوص والمعلومات",
                    titleTone: "text-on-surface-variant",
                  },
                  {
                    group: "financial",
                    title: "حقول العمليات المالية",
                    titleTone: "text-primary",
                  },
                  {
                    group: "files",
                    title: "الإثباتات والمستندات",
                    titleTone: "text-tertiary",
                  },
                  {
                    group: "choices",
                    title: "الاختيارات والقوائم",
                    titleTone: "text-on-surface-variant",
                  },
                ] as const
              ).map((grp) => {
                const items = filteredLibrary.filter(
                  (i) => i.group === grp.group
                );
                if (items.length === 0) return null;
                return (
                  <div key={grp.group} className="pt-1">
                    <span
                      className={`font-label-sm text-label-sm font-bold block mb-1.5 px-1 ${grp.titleTone}`}
                    >
                      {grp.title}
                    </span>
                    <div className="space-y-1.5">
                      {items.map((item) => (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => handleAddFieldFromLibrary(item)}
                          className="w-full p-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright flex items-center justify-between cursor-pointer transition-all group text-right"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`material-symbols-outlined text-[18px] ${item.iconToneClass}`}
                            >
                              {item.icon}
                            </span>
                            <span className="font-label-md text-label-md text-on-surface font-medium">
                              {item.label}
                            </span>
                          </div>
                          <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary text-[18px]">
                            add_circle
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-space-sm rounded-xl bg-surface-container-highest/60 text-on-surface-variant font-label-sm text-label-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[16px]">
                touch_app
              </span>
              <span>اضغط على أي عنصر لإضافته لنموذج العميل الأوسط.</span>
            </div>
          </div>

          {/* COLUMN 2 (CENTER): FORM CANVAS & LAYOUT (5 Cols) */}
          <div className="lg:col-span-5 rounded-2xl bg-surface-container p-space-md space-y-space-md shadow-md">
            <div className="flex items-center justify-between pb-2 border-b border-surface-container-high">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  layers
                </span>
                <div>
                  <h3 className="font-title-md text-title-md text-on-surface font-bold">
                    هيكل نموذج الإيداع للعميل
                  </h3>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">
                    رتب الحقول وتحكم بإلزاميتها ومحاذاتها
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    handleAddFieldFromLibrary(FIELD_LIBRARY_TEMPLATES[0])
                  }
                  className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface font-label-sm text-label-sm flex items-center gap-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    add
                  </span>
                  <span>حقل جديد</span>
                </button>
              </div>
            </div>

            {/* Canvas Active Field List */}
            <div className="space-y-space-sm">
              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-surface-container-lowest/80 text-primary font-label-md text-label-md font-bold">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">
                    folder_open
                  </span>
                  <span>القسم الأول: تفاصيل المعاملة المالية</span>
                </div>
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant">
                  drag_indicator
                </span>
              </div>

              {section1Fields.map((field) => {
                const isSelected = selectedField?.id === field.id;
                return (
                  <div
                    key={field.id}
                    onClick={() => setSelectedFieldId(field.id)}
                    className={`p-3.5 rounded-xl transition-all group flex flex-col gap-2 relative cursor-pointer ${
                      isSelected
                        ? "bg-surface-container-highest shadow-[0_0_20px_rgba(255,196,0,0.15)]"
                        : "bg-surface-container-high hover:bg-surface-bright"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`material-symbols-outlined text-[16px] ${
                            isSelected
                              ? "text-primary"
                              : "text-on-surface-variant"
                          }`}
                        >
                          {isSelected ? "verified" : "drag_indicator"}
                        </span>
                        <span
                          className={`font-title-md text-title-md ${
                            isSelected
                              ? "text-primary font-bold"
                              : "text-on-surface font-semibold"
                          }`}
                        >
                          {field.label}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-label-sm text-label-sm font-bold ${
                            field.required
                              ? "bg-error-container/20 text-error"
                              : "bg-surface-container text-on-surface-variant"
                          }`}
                        >
                          {field.required ? "إجباري" : "اختياري"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {isSelected ? (
                          <span className="px-2 py-0.5 rounded bg-primary-container/20 text-primary-fixed font-label-sm text-label-sm font-bold">
                            الحقل النشط بالمحرر
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                            {field.width === "50%"
                              ? "50% نصف العرض"
                              : field.width === "33%"
                                ? "33% ثلث العرض"
                                : "100% كامل"}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteField(field.id);
                          }}
                          className="p-1 text-on-surface-variant hover:text-error cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm px-6">
                      <span>
                        المتغير:{" "}
                        <code
                          className={`font-mono ${
                            isSelected ? "text-tertiary" : "text-primary"
                          }`}
                        >
                          {field.variableKey}
                        </code>
                      </span>
                      <span>{field.helperText}</span>
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-surface-container-lowest/80 text-secondary font-label-md text-label-md font-bold mt-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">
                    attachment
                  </span>
                  <span>القسم الثاني: إثبات الدفع والمرفقات</span>
                </div>
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant">
                  drag_indicator
                </span>
              </div>

              {section2Fields.map((field) => {
                const isSelected = selectedField?.id === field.id;
                return (
                  <div
                    key={field.id}
                    onClick={() => setSelectedFieldId(field.id)}
                    className={`p-4 rounded-xl transition-all group flex flex-col gap-2 relative cursor-pointer ${
                      isSelected
                        ? "bg-surface-container-highest shadow-[0_0_20px_rgba(255,196,0,0.15)]"
                        : "bg-surface-container-high hover:bg-surface-bright"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`material-symbols-outlined text-[18px] ${
                            isSelected
                              ? "text-primary"
                              : "text-on-surface-variant"
                          }`}
                        >
                          {isSelected ? "verified" : "drag_indicator"}
                        </span>
                        <span
                          className={`font-title-md text-title-md ${
                            isSelected
                              ? "text-primary font-bold"
                              : "text-on-surface font-semibold"
                          }`}
                        >
                          {field.label}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-label-sm text-label-sm font-bold ${
                            field.required
                              ? "bg-error-container/30 text-error"
                              : "bg-surface-container text-on-surface-variant"
                          }`}
                        >
                          {field.required ? "إجباري" : "اختياري"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isSelected && (
                          <span className="px-2 py-0.5 rounded bg-primary-container/20 text-primary-fixed font-label-sm text-label-sm font-bold">
                            الحقل النشط بالمحرر
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteField(field.id);
                          }}
                          className="p-1 text-on-surface-variant hover:text-error cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm px-6">
                      <span>
                        المتغير:{" "}
                        <code
                          className={`font-mono ${
                            isSelected ? "text-tertiary" : "text-primary"
                          }`}
                        >
                          {field.variableKey}
                        </code>
                      </span>
                      <span>{field.helperText}</span>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  handleAddFieldFromLibrary(FIELD_LIBRARY_TEMPLATES[0])
                }
                className="w-full p-4 rounded-xl border border-dashed border-outline-variant/40 hover:border-primary flex items-center justify-center gap-2 text-on-surface-variant font-label-md text-label-md cursor-pointer hover:bg-surface-container-high/40 transition-all"
              >
                <span className="material-symbols-outlined text-[20px] text-primary">
                  add_box
                </span>
                <span>اضغط هنا لإضافة حقل جديد إلى النموذج</span>
              </button>
            </div>
          </div>

          {/* COLUMN 3 (LEFT in RTL): SELECTED FIELD SETTINGS PANEL (4 Cols) */}
          <div className="lg:col-span-4 rounded-2xl bg-surface-container p-space-md space-y-space-md shadow-md">
            {selectedField && (
              <>
                <div className="flex items-center justify-between pb-2 border-b border-surface-container-high">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-secondary text-[20px]">
                      tune
                    </span>
                    <div>
                      <h3 className="font-title-md text-title-md text-on-surface font-bold">
                        خصائص الحقل المحدد
                      </h3>
                      <p className="font-label-sm text-label-sm text-primary font-mono">
                        {selectedField.variableKey}
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm">
                    {selectedField.type === "receipt_image"
                      ? "نوع: رفع صورة"
                      : selectedField.type === "amount"
                        ? "نوع: مبلغ مالي"
                        : selectedField.type === "phone"
                          ? "نوع: رقم محفظة"
                          : "نوع: حقل إدخال"}
                  </span>
                </div>

                <div className="space-y-space-sm">
                  <div>
                    <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                      اسم وتسمية الحقل (العنوان الظاهر)
                    </label>
                    <input
                      type="text"
                      value={selectedField.label}
                      onChange={(e) =>
                        handleUpdateSelectedField({ label: e.target.value })
                      }
                      className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                    />
                  </div>

                  <div>
                    <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                      النص الإرشادي / المساعد (Helper)
                    </label>
                    <input
                      type="text"
                      value={selectedField.helperText}
                      onChange={(e) =>
                        handleUpdateSelectedField({
                          helperText: e.target.value,
                        })
                      }
                      className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="p-3 rounded-xl bg-surface-container-high flex flex-col justify-between">
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        حالة الإلزام
                      </span>
                      <div className="flex items-center justify-between mt-2">
                        <span className="font-label-md text-label-md font-bold text-on-surface">
                          إجباري للعميل
                        </span>
                        <input
                          type="checkbox"
                          checked={selectedField.required}
                          onChange={(e) =>
                            handleUpdateSelectedField({
                              required: e.target.checked,
                            })
                          }
                          className="accent-primary w-4 h-4 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-surface-container-high flex flex-col justify-between">
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        عرض الحقل بالصفحة
                      </span>
                      <select
                        value={selectedField.width}
                        onChange={(e) =>
                          handleUpdateSelectedField({
                            width: e.target.value as PaymentFieldWidth,
                          })
                        }
                        className="w-full bg-surface-container text-on-surface py-1 px-2 rounded-lg font-label-sm text-label-sm mt-1 focus:outline-none cursor-pointer"
                      >
                        <option value="100%">كامل العرض 100%</option>
                        <option value="50%">نصف العرض 50%</option>
                        <option value="33%">ثلث العرض 33%</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1.5">
                      الامتدادات المصرح برفعها
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {(["JPG", "PNG", "WEBP", "PDF"] as const).map((ext) => {
                        const activeExts = selectedField.allowedExtensions ?? [
                          "JPG",
                          "PNG",
                          "WEBP",
                        ];
                        const isChecked = activeExts.includes(ext);
                        return (
                          <button
                            key={ext}
                            type="button"
                            onClick={() => {
                              const next = isChecked
                                ? activeExts.filter((x) => x !== ext)
                                : [...activeExts, ext];
                              handleUpdateSelectedField({
                                allowedExtensions: next,
                              });
                            }}
                            className={`px-2.5 py-1 rounded-lg bg-surface-container-high font-label-sm text-label-sm flex items-center gap-1 cursor-pointer ${
                              isChecked
                                ? "text-primary font-bold"
                                : "text-on-surface-variant"
                            }`}
                          >
                            <span>{ext}</span>
                            {isChecked && (
                              <span className="material-symbols-outlined text-[14px]">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        showToast(
                          `تم تطبيق وحفظ التعديلات على الحقل (${selectedField.label})`
                        )
                      }
                      className="flex-1 py-2 rounded-xl bg-primary-container text-on-primary-container font-label-md text-label-md font-bold hover:brightness-105 transition-all cursor-pointer"
                    >
                      تطبيق التعديلات على الحقل
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteField(selectedField.id)}
                      title="حذف الحقل"
                      className="p-2 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-error transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        delete
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* TABS 2 & 4: TRANSFER DETAILS & CUSTOM NOTES MANAGEMENT */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-space-md pt-space-xs">
          {/* Tab 2: Transfer Details */}
          <div className="rounded-2xl bg-surface-container p-space-lg space-y-space-md shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-secondary-container flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined text-[20px]">
                    account_balance_wallet
                  </span>
                </div>
                <div>
                  <h3 className="font-title-md text-title-md text-on-surface font-bold">
                    بيانات المحافظ والحسابات المستلمة (لتحويل العميل)
                  </h3>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">
                    البيانات التي تظهر للعميل لنسخها في صفحة شحن{" "}
                    {activeMethod.nameAr}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddWalletModalOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-surface-container-high text-on-surface font-label-sm text-label-sm font-bold flex items-center gap-1 hover:bg-surface-bright cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px]">
                  add
                </span>
                <span>إضافة محفظة / حساب</span>
              </button>
            </div>

            <div className="space-y-2">
              {activeMethod.receiverWallets.map((w, index) => (
                <div
                  key={w.id}
                  className="p-3 rounded-xl bg-surface-container-high flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`material-symbols-outlined text-[22px] ${
                        index === 0 ? "text-primary" : "text-secondary"
                      }`}
                    >
                      sim_card
                    </span>
                    <div className="min-w-0">
                      <div className="font-label-md text-label-md text-on-surface font-bold truncate">
                        {w.title}
                      </div>
                      <div
                        dir="ltr"
                        className={`font-mono font-bold text-body-md text-right truncate ${
                          w.status === "active"
                            ? "text-tertiary"
                            : "text-on-surface"
                        }`}
                      >
                        {w.accountValue}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {w.status === "active" ? (
                      <span className="px-2 py-0.5 rounded-full bg-tertiary-container/20 text-tertiary font-label-sm text-label-sm font-bold">
                        تلقي نشط
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                        احتياطي
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteWallet(w.id)}
                      title="حذف الحساب"
                      className="p-1 text-on-surface-variant hover:text-error cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        delete
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tab 4: Custom Notes & Instructions Manager */}
          <div className="rounded-2xl bg-surface-container p-space-lg space-y-space-md shadow-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-container/20 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">
                    rule
                  </span>
                </div>
                <div>
                  <h3 className="font-title-md text-title-md text-on-surface font-bold">
                    ملاحظات وتعليمات وسيلة الدفع ({activeMethod.nameAr})
                  </h3>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">
                    تظهر للعميل في صفحة الإيداع الخاصة بهذه الوسيلة تحديداً
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleOpenAddNoteModal()}
                className="px-3 py-1.5 rounded-xl bg-primary-container text-on-primary-container font-label-sm text-label-sm font-bold flex items-center gap-1 hover:brightness-105 cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[15px]">
                  add
                </span>
                <span>إضافة ملاحظة</span>
              </button>
            </div>

            {activeNotes.length > 0 ? (
              <div className="space-y-2.5">
                {activeNotes.map((note) => (
                  <div
                    key={note.id}
                    className="p-space-md rounded-xl bg-surface-container-high/80 border-r-4 border-primary-container space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-primary font-label-md text-label-md font-bold">
                        <span className="material-symbols-outlined text-[18px]">
                          announcement
                        </span>
                        <span>{note.title}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenAddNoteModal(note)}
                          title="تعديل الملاحظة"
                          className="p-1 text-on-surface-variant hover:text-primary cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note.id)}
                          title="حذف الملاحظة"
                          className="p-1 text-on-surface-variant hover:text-error cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                    <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-surface-container-high/40 border border-dashed border-surface-container-highest text-center space-y-2">
                <p className="text-xs text-on-surface-variant">
                  لا توجد ملاحظات مضافة لهذه الوسيلة حالياً.
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenAddNoteModal()}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-high text-primary text-xs font-bold cursor-pointer"
                >
                  + إضافة أول ملاحظة للعميل
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="p-2.5 rounded-xl bg-surface-container-high">
                <span className="font-label-sm text-label-sm text-on-surface-variant block">
                  الحد الأدنى
                </span>
                <span className="font-label-md text-label-md font-bold text-on-surface">
                  {activeMethod.minLimitText}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-surface-container-high">
                <span className="font-label-sm text-label-sm text-on-surface-variant block">
                  الحد الأقصى
                </span>
                <span className="font-label-md text-label-md font-bold text-on-surface">
                  {activeMethod.maxLimitText}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-surface-container-high">
                <span className="font-label-sm text-label-sm text-on-surface-variant block">
                  الرسوم
                </span>
                <span className="font-label-md text-label-md font-bold text-tertiary">
                  {activeMethod.feeText}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
        </>
      )}

      {/* MODAL 1: CREATE NEW PAYMENT METHOD (WITH NOTE FIELD INCLUDED!) */}
      {createMethodModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-space-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setCreateMethodModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-surface-container p-space-xl shadow-2xl border border-surface-container-highest space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-surface-container-high pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-container/20 text-primary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">
                    add_card
                  </span>
                </div>
                <div>
                  <h3 className="font-title-md text-title-md text-on-surface font-bold">
                    إضافة طريقة دفع جديدة للمتجر
                  </h3>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">
                    ستظهر هذه الطريقة وملاحظاتها فوراً للعميل في صفحة الشحن
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateMethodModalOpen(false)}
                className="p-1.5 rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  اسم طريقة الدفع (عربي) *
                </label>
                <input
                  type="text"
                  value={newMethodNameAr}
                  onChange={(e) => setNewMethodNameAr(e.target.value)}
                  placeholder="مثال: أورنج كاش"
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  الاسم الإنجليزي / الوصف المختصر
                </label>
                <input
                  type="text"
                  value={newMethodNameEn}
                  onChange={(e) => setNewMethodNameEn(e.target.value)}
                  placeholder="Orange Cash EG"
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  المعرف البرمجي (Slug)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newMethodCode}
                  onChange={(e) => setNewMethodCode(e.target.value)}
                  placeholder="orange_cash_eg"
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-mono text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container text-right"
                />
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  التصنيف
                </label>
                <select
                  value={newMethodCategory}
                  onChange={(e) =>
                    setNewMethodCategory(
                      e.target.value as PaymentMethodCategory
                    )
                  }
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none cursor-pointer"
                >
                  {Object.entries(PAYMENT_CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  عملة الدفع وسعر الصرف للمتجر
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newMethodCurrency}
                    onChange={(e) =>
                      setNewMethodCurrency(
                        e.target.value as SupportedCurrencyCode
                      )
                    }
                    className="bg-surface-container-high py-2 px-2.5 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none cursor-pointer"
                  >
                    <option value="EGP">ج.م (EGP)</option>
                    <option value="USD">دولار (USD)</option>
                    <option value="MAD">درهم (MAD)</option>
                  </select>
                  <input
                    type="number"
                    step="any"
                    value={newMethodConversionRate}
                    onChange={(e) => setNewMethodConversionRate(e.target.value)}
                    placeholder="سعر الصرف"
                    title="معامل التحويل لعملة المتجر (ج.م)"
                    className="bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  الحد الأدنى والأقصى والرسوم
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="number"
                    value={newMethodMinAmount}
                    onChange={(e) => setNewMethodMinAmount(e.target.value)}
                    placeholder="أدنى"
                    className="bg-surface-container-high py-2 px-2.5 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none"
                  />
                  <input
                    type="number"
                    value={newMethodMaxAmount}
                    onChange={(e) => setNewMethodMaxAmount(e.target.value)}
                    placeholder="أقصى"
                    className="bg-surface-container-high py-2 px-2.5 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newMethodFeeText}
                    onChange={(e) => setNewMethodFeeText(e.target.value)}
                    placeholder="الرسوم"
                    className="bg-surface-container-high py-2 px-2.5 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  تسمية حساب الاستلام
                </label>
                <input
                  type="text"
                  value={newMethodAccountLabel}
                  onChange={(e) => setNewMethodAccountLabel(e.target.value)}
                  placeholder="مثال: رقم محفظة أورنج كاش الرسمية"
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  رقم المحفظة / الحساب المستلم
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newMethodAccountValue}
                  onChange={(e) => setNewMethodAccountValue(e.target.value)}
                  placeholder="012 xxxx xxxx"
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-mono text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container text-right"
                />
              </div>
            </div>

            {/* Payment Method Image Upload (Optional) */}
            <PaymentMethodImageField
              currentImageUrl={null}
              selectedFile={newMethodImageFile}
              removedCurrent={false}
              disabled={creatingMethod}
              onSelectFile={(file) => setNewMethodImageFile(file)}
              onRemoveImage={() => setNewMethodImageFile(null)}
            />

            {/* Dedicated Note Section inside Create Payment Method Modal */}
            <div className="p-4 rounded-2xl bg-surface-container-high/60 border border-primary-container/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-primary font-label-md text-label-md font-bold">
                  <span className="material-symbols-outlined text-[18px]">
                    campaign
                  </span>
                  <span>ملاحظة وتعليمات طريقة الدفع للعميل</span>
                </div>
                <select
                  value={newMethodNoteStyle}
                  onChange={(e) =>
                    setNewMethodNoteStyle(
                      e.target.value as PaymentMethodNoteItem["style"]
                    )
                  }
                  className="bg-surface-container text-on-surface py-1 px-2.5 rounded-lg font-label-sm text-label-sm focus:outline-none cursor-pointer"
                >
                  <option value="important">تنبيه أساسي (ذهبي)</option>
                  <option value="info">معلومة (بنفسجي)</option>
                  <option value="warning">تحذير هام (كهرماني)</option>
                  <option value="success">ميزة (أخضر)</option>
                </select>
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  عنوان الملاحظة
                </label>
                <input
                  type="text"
                  value={newMethodNoteTitle}
                  onChange={(e) => setNewMethodNoteTitle(e.target.value)}
                  placeholder="تعليمات مهمة قبل التحويل"
                  className="w-full bg-surface-container py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  نص الملاحظة والتعليمات (تظهر للعميل في صفحة الإيداع)
                </label>
                <textarea
                  rows={3}
                  value={newMethodNoteContent}
                  onChange={(e) => setNewMethodNoteContent(e.target.value)}
                  placeholder="اكتب التعليمات أو الشروط الخاصة بهذه الوسيلة..."
                  className="w-full bg-surface-container py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container resize-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={creatingMethod}
                onClick={() => void handleCreateNewMethod()}
                className="flex-1 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {creatingMethod ? "جاري الحفظ..." : "حفظ وإضافة طريقة الدفع"}
              </button>
              <button
                type="button"
                disabled={creatingMethod}
                onClick={() => {
                  setNewMethodImageFile(null);
                  setCreateMethodModalOpen(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-lg text-label-lg font-bold hover:bg-surface-bright disabled:opacity-50 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD / EDIT NOTE ON SELECTED PAYMENT METHOD */}
      {noteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-space-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setNoteModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-surface-container p-space-xl shadow-2xl border border-primary-container/30 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-surface-container-high pb-3">
              <h3 className="font-title-md text-title-md text-on-surface font-bold">
                {editingNoteId
                  ? "تعديل ملاحظة وسيلة الدفع"
                  : `إضافة ملاحظة لـ (${activeMethod.nameAr})`}
              </h3>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="p-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  عنوان الملاحظة *
                </label>
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="مثال: تعليمات مهمة قبل التحويل"
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                    نمط العرض
                  </label>
                  <select
                    value={noteStyle}
                    onChange={(e) =>
                      setNoteStyle(
                        e.target.value as PaymentMethodNoteItem["style"]
                      )
                    }
                    className="w-full bg-surface-container-high py-2 px-2.5 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none cursor-pointer"
                  >
                    <option value="important">تعليمات أساسية (ذهبي)</option>
                    <option value="info">معلومة (بنفسجي)</option>
                    <option value="warning">تحذير هام (كهرماني)</option>
                    <option value="success">ميزة (أخضر)</option>
                  </select>
                </div>

                <div>
                  <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                    موضع الظهور
                  </label>
                  <select
                    value={notePosition}
                    onChange={(e) =>
                      setNotePosition(
                        e.target.value as PaymentMethodNoteItem["position"]
                      )
                    }
                    className="w-full bg-surface-container-high py-2 px-2.5 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none cursor-pointer"
                  >
                    <option value="top">أعلى الصفحة</option>
                    <option value="before_transfer">قبل بيانات الحساب</option>
                    <option value="before_form">قبل حقول النموذج</option>
                    <option value="bottom">أسفل الصفحة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  محتوى الملاحظة *
                </label>
                <textarea
                  rows={4}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="اكتب التعليمات التي يجب أن يقرأها العميل..."
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container resize-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleSaveNote}
                className="flex-1 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold hover:brightness-105 cursor-pointer"
              >
                حفظ الملاحظة
              </button>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-lg text-label-lg font-bold hover:bg-surface-bright cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE CONFIRMATION (SINGLE OR MULTI-SELECTED) */}
      {deleteTargetMethods && deleteTargetMethods.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-space-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTargetMethods(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-surface-container p-space-xl shadow-[0_20px_60px_rgba(0,0,0,0.8)] border border-error/20 space-y-space-md relative"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-error-container/30 flex items-center justify-center text-error">
                <span className="material-symbols-outlined text-[28px]">
                  warning
                </span>
              </div>
              <div>
                <h3 className="font-title-md text-title-md text-on-surface font-bold">
                  تأكيد حذف طريقة الدفع المحددة
                </h3>
                <p className="font-label-sm text-label-sm text-error font-medium">
                  سيتم إزالتها فوراً من صفحة شحن الرصيد للعميل
                </p>
              </div>
            </div>

            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              هل أنت متأكد من رغبتك في حذف{" "}
              <strong className="text-on-surface">
                {deleteTargetMethods.map((m) => m.nameAr).join("، ")}
              </strong>
              ؟
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleConfirmDeleteMethods}
                className="flex-1 py-2.5 rounded-xl bg-error text-on-error font-label-lg text-label-lg font-bold hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                نعم، تأكيد الحذف
              </button>
              <button
                type="button"
                onClick={() => setDeleteTargetMethods(null)}
                className="flex-1 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-lg text-label-lg font-bold hover:bg-surface-bright transition-all cursor-pointer"
              >
                إلغاء وتراجع
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: ADD RECEIVER WALLET */}
      {addWalletModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-space-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setAddWalletModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-surface-container p-space-xl shadow-2xl border border-surface-container-highest space-y-space-md"
          >
            <div className="flex items-center justify-between border-b border-surface-container-high pb-3">
              <h3 className="font-title-md text-title-md text-on-surface font-bold">
                إضافة محفظة أو حساب استلام جديد
              </h3>
              <button
                type="button"
                onClick={() => setAddWalletModalOpen(false)}
                className="p-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  اسم المحفظة / الحساب
                </label>
                <input
                  type="text"
                  value={newWalletTitle}
                  onChange={(e) => setNewWalletTitle(e.target.value)}
                  placeholder="مثال: محفظة فودافون فرعية (3)"
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                />
              </div>
              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  نوع المعرف
                </label>
                <select
                  value={newWalletIdentifierType}
                  onChange={(e) =>
                    setNewWalletIdentifierType(
                      e.target.value as ReceiverIdentifierType
                    )
                  }
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-body-md text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container"
                >
                  <option value="phone">رقم هاتف / محفظة (Phone)</option>
                  <option value="ipa">عنوان إنستاباي (IPA)</option>
                  <option value="binance_uid">معرف باينانس (Binance UID)</option>
                  <option value="address">عنوان محفظة / حساب (Address)</option>
                </select>
              </div>
              <div>
                <label className="font-label-sm text-label-sm text-on-surface-variant block mb-1">
                  رقم المحفظة / عنوان الحساب (IPA / IBAN)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newWalletValue}
                  onChange={(e) => setNewWalletValue(e.target.value)}
                  placeholder="010 xxxx xxxx"
                  className="w-full bg-surface-container-high py-2 px-3 rounded-xl text-on-surface font-mono text-body-md focus:outline-none focus:ring-1 focus:ring-primary-container text-right"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleAddReceiverWallet}
                className="flex-1 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold hover:brightness-105 cursor-pointer"
              >
                إضافة الحساب
              </button>
              <button
                type="button"
                onClick={() => setAddWalletModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-lg text-label-lg font-bold hover:bg-surface-bright cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
