# RQ Agency — Mobile App Migration Notes (Step 0)

> تم إعداد هذا الملف بعد فحص واجهة الويب (`app/`, `components/`, `data/`, `lib/`) وملفات الـ Backend (`backend/src/modules/*/*.controller.ts`) دون تعديل أي ملف في `backend/` أو واجهة الويب.

---

## 1. الهوية البصرية المستخرجة (Theme & Typography)

- **الاتجاه واللغة:** العربية (`RTL` بالكامل).
- **الخط في الويب:** `Alexandria` (وزن 400، 500، 600، 700، 800) — سنستخدم خط عربي متوافق عبر `expo-font` (`Cairo` أو `Tajawal` أو `Alexandria` حسب المتاح/تفضيلك).
- **الألوان الأساسية (`app/globals.css`):**
  - `surface` / `background`: `#110f2d`
  - `surfaceContainerLowest`: `#0c0a28`
  - `surfaceContainerLow`: `#1a1836`
  - `surfaceContainer`: `#1e1c3a`
  - `surfaceContainerHigh`: `#282645`
  - `surfaceContainerHighest`: `#333151`
  - `surfaceBright`: `#383655`
  - `onSurface` / `onBackground`: `#e3dfff`
  - `onSurfaceVariant`: `#d3c5ab`
  - `primary`: `#ffe6b3` | `onPrimary`: `#3f2e00`
  - `primaryContainer`: `#ffc400` (الذهبي الأساسي للأزرار والأسعار) | `onPrimaryContainer`: `#6d5300`
  - `secondary`: `#d4bcf5` | `secondaryContainer`: `#513d6d`
  - `tertiary`: `#95ffbc` | `tertiaryContainer`: `#44e893` (الأخضر لحالات النجاح والتسليم الفوري)
  - `error`: `#ffb4ab` | `errorContainer`: `#93000a`
  - `outline`: `#9c8f78` | `outlineVariant`: `#4f4632`
- **مقياس الخطوط:**
  - `headline-lg`: `30px` (Bold) / `headline-md`: `20px` (Bold) / `title-md`: `16px` (SemiBold)
  - `body-lg`: `15px` / `body-md`: `13px` / `label-lg`: `13px` (Bold) / `label-md`: `11px` / `label-sm`: `10px`

---

## 2. خريطة الصفحات ← شاشات التطبيق (Web → Expo Router)

### أ) الهيكل الرئيسي (Tab Navigation + Auth)
| صفحة الويب | شاشة الموبايل المقترحة (`mobile/app/`) | الملاحظات |
|---|---|---|
| `/` و`/home_user` | `/(tabs)/index` (**الرئيسية**) | البنرات، أقسام المتجر، شارات الثقة، وملخص سريع عند تسجيل الدخول |
| `/store/[slug]` | `/(tabs)/products` (**المنتجات**) | تصفح الأقسام، البحث، الفلترة، وعرض كروت المنتجات بالأسعار النهائية فقط |
| `/order-history` | `/(tabs)/orders` (**الطلبات**) | قائمة طلبات العميل مع فلترة وحالات الطلب (`Badge`) |
| `/wallet` و`/charge` | `/(tabs)/wallet` (**المحفظة**) | عرض الرصيد الحالي + سجل الحركات المالية + زر طلب إيداع |
| `/profile` و`/home_user` | `/(tabs)/account` (**حسابي**) | بيانات العميل، حالة التوثيق/المستوى، وزر تسجيل الخروج (Mock) |
| `/login` | `/login` | واجهة تسجيل الدخول فقط (Mock Context `isLoggedIn`) |
| `/register` + `/complete-information` + `/email-confirmation` | `/register` | واجهة إنشاء حساب (Mock في المرحلة الحالية) |

### ب) الشاشات الفرعية (Stack Screens)
| صفحة الويب | شاشة الموبايل المقترحة | الملاحظات |
|---|---|---|
| نافذة الشراء (`PurchaseModal`) + `/store/[slug]/[productId]` | `/product/[id]` (**تفاصيل المنتج والشراء**) | يدعم أنماط الفتح الثلاثة: مباشر (`single`)، باقات (`packages`)، وسيرفرات متعددة (`server_first`) + حقول البيانات المطلوبة + زر الشراء |
| `/orders/[id]` | `/orders/[id]` (**تفاصيل الطلب**) | تفاصيل الطلب، حالة التنفيذ، ومخرجات الرد (`replayApi`) |
| `/wallet/deposit` + `/wallet/deposit/[methodSlug]` + `/deposit/[id]` | `/wallet/deposit` (**طلب إيداع جديد**) | اختيار وسيلة الدفع، إدخال المبلغ/المرجع، ورفع صورة الإيصال عبر `expo-image-picker` (واجهة فقط في هذه المرحلة) |

### ج) صفحات مستخدم موجودة على الويب (مؤجلة / خارج نطاق المجموعات أ–هـ)
- `/favorites` (المفضلة)، `/vip-levels` (مستويات الولاء)، `/identity-verification` (توثيق الهوية KYC)، `/charge/history` و`/transfer` (مدمجة ضمن المحفظة)، `/about` (حول المتجر)، `/api-docs` و`/api-settings` (إعدادات API المطورين).

---

## 3. نقاط النهاية (Backend Endpoints) لكل شاشة (`/api/v1`)

| الشاشة | الـ Endpoints المتاحة في `backend/` |
|---|---|
| **الرئيسية** | `GET /api/v1/store/banners` • `GET /api/v1/store/sections` • `GET /api/v1/store/currencies` |
| **المنتجات** | `GET /api/v1/store/sections` • `GET /api/v1/store/sections/:slugOrId` • `GET /api/v1/store/products` • `GET /api/v1/store/products/search` |
| **تفاصيل المنتج والشراء** | `GET /api/v1/store/products/:id` • `POST /api/v1/orders` (`storeProductId`, `quantity`, `serverId?`, `packageId?`, `params?`) |
| **الطلبات وتفاصيل الطلب** | `GET /api/v1/orders/my` • `GET /api/v1/orders/:id` *(ويوجد `GET /api/v1/orders/:id/stream` للـ SSE)* |
| **المحفظة وطلب الإيداع** | `GET /api/v1/wallet/ledger` • `GET /api/v1/payment-methods` • `GET /api/v1/deposits/active` • `GET /api/v1/deposits/my` • `POST /api/v1/deposits/receipt` • `POST /api/v1/deposits` |
| **حسابي** | `GET /api/v1/auth/me` • `PATCH /api/v1/auth/profile` • `POST /api/v1/auth/logout` |

---

## 4. Backend Requirements

### P0 (لازم قبل أي ربط حقيقي)
1. **توثيق الموبايل عبر JWT + Refresh Token (`Authorization: Bearer <token>`):**
   - **الـ Endpoints المقصودة:** `POST /api/v1/auth/login` • `POST /api/v1/auth/register/verify` • `POST /api/v1/auth/refresh` • `POST /api/v1/auth/logout` • وجميع endpoints العملاء المحمية (`/orders/*`, `/wallet/*`, `/deposits/*`, `/auth/me`, `/auth/profile`).
   - **الناقص بالضبط:** الباك إند يقرأ التوكن حالياً من `HttpOnly Cookies` (`rq_customer_access`, `rq_customer_refresh`) ويفرض فحص CSRF على `Origin`/`Referer` في `/auth/refresh`. يحتاج الموبايل لإرجاع `accessToken` و`refreshToken` في الـ JSON body ودعم ترويسة `Authorization: Bearer <token>` في `authenticateCustomer` / `extractCustomerId`.
   - **الشاشات المحتاجة:** تسجيل الدخول (`login`)، التسجيل (`register`)، الطلبات (`tabs/orders`, `orders/[id]`)، المحفظة والإيداع (`tabs/wallet`, `wallet/deposit/*`)، حسابي (`tabs/account`).

2. **تسجيل رمز الإشعارات للجهاز (Push Token):**
   - **الـ Endpoint المقصود:** `POST /api/v1/auth/push-token` (أو `/notifications/register-device` — غير موجود حالياً).
   - **الناقص بالضبط:** endpoint لحفظ وإلغاء `ExpoPushToken` المرتبط بجهاز العميل لإرسال إشعارات تغيير حالة الطلب وحالة الإيداع.
   - **الشاشات المحتاجة:** حسابي (`tabs/account`) / تدفق ما بعد تسجيل الدخول.

### P1 (حقول وخصائص ناقصة لشاشات قائمة)
1. **إرجاع بيانات العميل المدخلة وسبب الفشل في تفاصيل الطلب:**
   - **الـ Endpoint المقصود:** `GET /api/v1/orders/:id`.
   - **الناقص بالضبط:** الـ DTO يرجع حالياً `notes: string[]` و`replayApi` (عند `completed`) فقط، ولا يرجع `customerInputs` (الحقول التي أدخلها العميل عند الشراء مثل ID اللاعب) ولا `failureReason` بصيغة مفهومة للعميل (بعيداً عن رسائل المزود التقنية).
   - **الشاشات المحتاجة:** تفاصيل الطلب (`orders/[id]`).

2. **دعم Pagination في قائمة الطلبات والمنتجات:**
   - **الـ Endpoints المقصودة:** `GET /api/v1/orders/my` • `GET /api/v1/store/products` • `GET /api/v1/deposits/my`.
   - **الناقص بالضبط:** `GET /orders/my` يرجع بحد أقصى 100 طلب بدون معاملات `page`/`limit` أو `cursor`، وكذلك `GET /deposits/my` بحد أقصى 50.
   - **الشاشات المحتاجة:** قائمة الطلبات (`tabs/orders`)، قائمة المنتجات (`tabs/products`)، المحفظة (`tabs/wallet`).

3. **تغيير كلمة المرور للعميل (إن تقرر إضافتها لاحقاً):**
   - **الـ Endpoint المقصود:** `PATCH /api/v1/auth/password` (غير موجود حالياً في `CustomerAuthController`).
   - **الناقص بالضبط:** endpoint آمن للتحقق من كلمة المرور الحالية وتعيين كلمة مرور جديدة.
   - **الشاشات المحتاجة:** حسابي (`tabs/account`).

### P2 (تحسينات اختيارية)
1. **تنظيف الحقول الداخلية من استجابة الإيداعات:**
   - **الـ Endpoint المقصود:** `GET /api/v1/deposits/active` • `GET /api/v1/deposits/my` • `GET /api/v1/deposits/:id`.
   - **الناقص بالضبط:** استجابة `formatCustomerDeposit` تحتوي حالياً على `internalNotes` و`ocrStatus`؛ يُفضّل استبعادهما من واجهة العميل العامة (التطبيق يتجاهلهما حالياً).
   - **الشاشات المحتاجة:** المحفظة وتفاصيل الإيداع (`tabs/wallet`, `wallet/deposit/[id]`).

2. **نصوص شريط الإعلانات والمزايا عبر الـ API:**
   - **الـ Endpoint المقصود:** `GET /api/v1/store/banners` (أو endpoint تهيئة عام مثل `GET /api/v1/store/config`).
   - **الناقص بالضبط:** نص التنبيه الفوري (`announcementText`) وشارات الثقة (`trustBadges`) ثابتة حالياً في كود الويب (`STORE_CONFIG` و`home-data.ts`).
   - **الشاشات المحتاجة:** الرئيسية (`tabs/index`).

3. **روابط المفضلة، مستويات VIP، وتوثيق الهوية (KYC):**
   - **الـ Endpoints المقصودة:** سيتم ربطها في المرحلة الثانية بعد استكمال المجموعات أ–هـ.
   - **الشاشات المحتاجة:** حسابي (`tabs/account`) وشاشات المرحلة التالية المؤجلة.
