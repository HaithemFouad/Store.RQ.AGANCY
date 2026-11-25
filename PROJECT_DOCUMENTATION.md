# توثيق مشروع ركن روقان ستور (RQAgency)

توثيق تقني شامل لبنية المشروع، الوحدات، المسارات، أنظمة المصادقة والأمان، التسعير ومزودي الخدمات، متغيرات البيئة، وأوامر التشغيل والاختبار.

---

## 1. نظرة عامة على المشروع والتقنيات

يتكون المشروع من تطبيقين رئيسيين في مستودع واحد:

### الواجهة الأمامية (Frontend)
- **Framework:** Next.js `16.4.6` (App Router + Turbopack)
- **UI & Styling:** React `19.3.0`, Tailwind CSS `4.3.3`
- **Data Fetching & State:** `@tanstack/react-query` `^5.108.2`
- **Charts:** `recharts` `^3.10.1`
- **Language:** TypeScript `^5`

### الخلفية (Backend)
- **Framework:** NestJS `^11.0.1` (Global API prefix: `/api/v1`)
- **Database:** MongoDB مع Mongoose `^8.13.2`
- **Authentication & Security:** JWT + HttpOnly Cookies (`rq_customer_access`, `rq_customer_refresh`, `rq_admin_access`, `rq_admin_refresh`, `rq_admin_csrf`), `argon2`, `google-auth-library`, `helmet`, `@nestjs/throttler`, `mongoose.set('sanitizeFilter', true)`
- **Media & OCR & Email:** `sharp`, `tesseract.js`, `nodemailer`, `multer`
- **Background Jobs & Events:** `@nestjs/schedule`, `@nestjs/event-emitter`, `@nestjs/cache-manager`
- **API Docs:** `@nestjs/swagger`

---

## 2. هيكل المشروع

```text
RQAgency/
├── app/                          # صفحات Next.js (المتجر، العميل، لوحة الإدارة)
├── components/                   # مكونات الواجهة (auth, admin, store, layout, wallet, ...)
├── lib/                          # عملاء API، أنواع البيانات، دوال مساعدة، hooks
├── data/                         # بيانات ثابتة وهيكل التنقل
├── public/                       # الأصول والصور الثابتة
├── .env.example                  # قالب متغيرات البيئة للواجهة الأمامية
├── package.json                  # حزم وأوامر Frontend
└── backend/
    ├── src/
    │   ├── main.ts               # نقطة انطلاق NestJS
    │   ├── app.module.ts         # الوحدة الجذرية وتسجيل الوحدات والـ Throttler/Middleware
    │   ├── config/               # configuration.ts و env.validation.ts
    │   ├── database/             # database.module.ts (تفعيل sanitizeFilter=true)
    │   ├── common/               # الحراس، المرشحات، الوسطاء، الأمان، الأدوات المشتركة
    │   ├── health/               # فحص صحة الخادم
    │   ├── scripts/              # bootstrap-admin.ts, seed-payment-methods.ts
    │   └── modules/              # وحدات الأعمال (14 وحدة)
    ├── test/                     # اختبارات E2E + jest-sanitize-filter.setup.ts
    ├── .env.example              # قالب متغيرات البيئة للخلفية
    └── package.json              # حزم وأوامر Backend
```

---

## 3. مسارات الواجهة الأمامية (Frontend Routes)

### المتجر والعميل
- `/` — الصفحة الرئيسية للمتجر
- `/about` — حول المتجر
- `/store/[slug]` — صفحة قسم المتجر وعرض المنتجات
- `/store/[slug]/[productId]` — صفحة المنتج بنظام **اختيار السيرفر أولاً (`server_first`)** لعرض السيرفرات والباقات والشراء
- `/login` — تسجيل دخول العملاء (تقليدي + Google Identity Services)
- `/register` — إنشاء حساب عميل جديد (تقليدي + Google Identity Services)
- `/complete-information` — إكمال بيانات التسجيل (الدولة، الهاتف، العملة؛ يتخطى إرسال OTP تلقائياً لعملاء Google عبر `/auth/complete-profile`)
- `/email-confirmation` و`/email-confirmation/preview` — تأكيد البريد الإلكتروني برمز OTP
- `/home_user` — لوحة العميل الرئيسية
- `/profile` — الملف الشخصي للعميل
- `/identity-verification` — توثيق الهوية (KYC)
- `/favorites` — المنتجات المفضلة
- `/wallet` — المحفظة
- `/wallet/deposit` و`/wallet/deposit/[methodSlug]` و`/deposit/[id]` — طلبات الإيداع وطرق الدفع
- `/charge` و`/charge/history` — الشحن وسجل الشحن
- `/transfer` — التحويل
- `/order-history` و`/orders/[id]` — سجل طلبات العميل وتفاصيل الطلب (مع بث الحالة الحي SSE)
- `/vip-levels` — مستويات الولاء والـ VIP
- `/api-docs` و`/api-settings` — وثائق وإعدادات API العميل

### لوحة الإدارة (`/admin`)
- `/admin/login` — تسجيل دخول المشرفين
- `/admin` — لوحة التحكم والملخص العام
- `/admin/store`, `/admin/store/[sectionId]` — إدارة أقسام المتجر
- `/admin/store/products`, `/admin/store/products/new`, `/admin/store/[sectionId]/products/new`, `/admin/store/[sectionId]/products/[productId]/edit` — إدارة وإنشاء وتعديل المنتجات
- `/admin/provider`, `/admin/provider/[id]` — إدارة مزودي الخدمة، فحص الرصيد، جلب الكتالوج، الويب هوك
- `/admin/orders`, `/admin/orders/[id]` — إدارة الطلبات بجميع حالاتها:
  - `/admin/orders/queue`, `/admin/orders/review`, `/admin/orders/processing`, `/admin/orders/completed`, `/admin/orders/cancelled`, `/admin/orders/failed`, `/admin/orders/refunded`, `/admin/orders/rules`
- `/admin/customers`, `/admin/customers/[id]` — إدارة العملاء
- `/admin/users`, `/admin/verification` — إدارة المستخدمين وطلبات التوثيق
- `/admin/wallets`, `/admin/wallet/[customerId]` — محافظ العملاء
- `/admin/deposits`, `/admin/payment-methods` — مراجعة الإيداعات وطرق الدفع
- `/admin/currencies` — العملات وأسعار الصرف
- `/admin/banners` — البنرات الإعلانية
- `/admin/levels` — مستويات الولاء
- `/admin/reports` — التقارير
- `/admin/admin-users`, `/admin/roles-permissions` — المشرفون والأدوار والصلاحيات (RBAC)
- `/admin/security-bans` — أحداث الأمان والحظر

---

## 4. وحدات الخلفية (Backend Modules)

| الوحدة (`backend/src/modules/`) | المسؤولية |
|---|---|
| `auth` | مصادقة المشرفين (JWT + Refresh + CSRF + Sessions) |
| `admins` | إدارة حسابات وجلسات المشرفين |
| `roles` | نظام الأدوار والصلاحيات (RBAC) |
| `audit-logs` | سجل التدقيق لجميع عمليات الإدارة والمزودين |
| `customer-auth` | تسجيل ودخول العملاء، OTP، تسجيل دخول Google (`/auth/google`)، إكمال الملف (`/auth/complete-profile`)، الجلسات |
| `customers` | إدارة العملاء، المحافظ، الإيداعات (مع OCR)، الطلبات، التنفيذ (`OrderFulfillmentService`)، المزامنة الدورية (`OrderSyncScheduler`)، وبث SSE (`OrderEventsService`) |
| `store` | أقسام ومنتجات المتجر العامة والإدارية، رفع الصور (`sharp`)، الكاش |
| `providers` | مزودو الخدمة، تشفير بيانات الاعتماد (AES-256-GCM)، محولات المزودين (Brand One Card / Technorex، Client API v1، Generic REST، Generic SMM، Manual)، مزامنة الكتالوج، حسابات التسعير بالبنك المركزي، والويب هوك |
| `currencies` | العملات المدعومة، عملة المتجر الأساسية، وجلب سعر الصرف من مصدر البنك المركزي (`CbeRateSourceService`) |
| `payment-methods` | طرق الدفع المحلية وإعدادات الإيداع |
| `banners` | إدارة بنرات المتجر |
| `favorites` | مفضلة العميل |
| `loyalty` | مستويات الولاء والـ VIP |
| `reports` | تقارير المبيعات والأرباح والطلبات |

---

## 5. الأمان والمصادقة

1. **فصل تام بين مصادقة الإدارة والعملاء:**
   - المشرفون يستخدمون `AdminJwtGuard` وكوكيز `rq_admin_access` / `rq_admin_refresh` / `rq_admin_csrf`.
   - العملاء يستخدمون كوكيز `rq_customer_access` / `rq_customer_refresh` مع `type: 'customer'` و`tokenVersion`.
2. **تسجيل الدخول عبر Google للعملاء فقط:**
   - التحقق من ID Token في الخادم عبر `google-auth-library` (`audience`, `issuer`, `exp`, `email_verified === true`).
   - ربط الحساب الموجود بالبريد الموثق أو إنشاء عميل جديد بكود فريد ومحفظة برصيد `0` داخل معاملة آمنة.
3. **الحماية من حقن NoSQL:**
   - تفعيل `NoSqlInjectionMiddleware` على جميع المسارات (`*`).
   - تفعيل `mongoose.set('sanitizeFilter', true)` عالمياً في [database.module.ts](file:///d:/RQAgency/backend/src/database/database.module.ts) وفي بيئة الاختبارات عبر [jest-sanitize-filter.setup.ts](file:///d:/RQAgency/backend/test/jest-sanitize-filter.setup.ts).
   - استخدام [`trustFilter`](file:///d:/RQAgency/backend/src/common/utils/trusted-filter.util.ts) لجميع استعلامات الخادم التي تحتوي على معاملات MongoDB (`$in`, `$ne`, `$gte`, `$lte`, `$or`, `$and`, إلخ).
4. **تحديد معدل الطلبات والحظر الأمني:**
   - `ThrottlerGuard` عام على مستوى التطبيق + `SecurityBanModule` لرصد المحاولات المشبوهة.

---

## 6. التسعير والطلبات ومزودو الخدمة

- **أوضاع المنتجات:**
  - `single` / `direct_modal`: منتج بسعر وحدة أو سعر ثابت (يدعم الحد الأدنى للكمية).
  - `packages` / `packages_page`: منتج بباقات متعددة.
  - `server_first`: منتج متعدد السيرفرات، يُفتح في صفحة مستقلة (`/store/[slug]/[productId]`)، ويدعم توحيد المزود أو تعيين مزود مستقل لكل سيرفر/باقة مع تسعير بالدولار (`سعر المزود $`، `نسبة الربح %`، `الإجمالي $`، `السعر النهائي ج.م`).
- **تدفق الطلب (`POST /api/v1/orders`):**
  1. التحقق من حالة العميل ورصيد المحفظة الكافي أولاً (`رصيدك الحالي غير كافي، الرجاء إعادة إضافة رصيد ثم المحاولة مرة أخرى.`).
  2. إذا كان الطلب **يدوياً** (`manual`): يُخصم الرصيد ويُسجّل الطلب بحالة `pending_review` ليظهر في لوحة الإدارة للتنفيذ اليدوي.
  3. إذا كان الطلب **آلياً** (`automatic`): يُفحص رصيد المزود بالعملة المتوافقة (USD/EGP)، ثم يُنشأ الطلب، ويُخصم الرصيد، ويُرسل للمزود، وتُتابع حالته عبر الويب هوك أو `OrderSyncScheduler`.

---

## 7. متغيرات البيئة

### الواجهة الأمامية (`.env` في الجذر — راجع `.env.example`)
- `NEXT_PUBLIC_APP_URL`: رابط الواجهة (مثال: `http://localhost:3000`)
- `NEXT_PUBLIC_API_BASE_URL`: رابط API الخلفية (مثال: `http://localhost:4000/api/v1`)
- `NEXT_PUBLIC_STORE_NAME_AR`, `NEXT_PUBLIC_STORE_NAME_EN`
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`: معرّف Google OAuth Client للعملاء
- إعدادات البريد والـ OTP: `EMAIL_PROVIDER`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL`, `EMAIL_OTP_LENGTH`, `EMAIL_OTP_EXPIRY_MINUTES`, `EMAIL_OTP_RESEND_COOLDOWN_SECONDS`

### الخلفية (`backend/.env` — راجع `backend/.env.example`)
- `NODE_ENV`, `PORT` (الافتراضي `4000`)
- `MONGODB_URI`: رابط قاعدة بيانات MongoDB
- `CORS_ORIGINS`, `COOKIE_DOMAIN`, `COOKIE_SECURE`, `COOKIE_SAME_SITE`
- `JWT_ACCESS_SECRET`, `PROVIDER_ENCRYPTION_KEY` (64 محرف hex لتشفير بيانات المزودين)
- `ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_TOKEN_TTL_DAYS`, `REFRESH_TOKEN_SHORT_TTL_HOURS`
- `THROTTLE_TTL_SECONDS`, `THROTTLE_LIMIT`, `LOGIN_MAX_FAILED_ATTEMPTS`, `LOGIN_LOCKOUT_MINUTES`
- `GOOGLE_CLIENT_ID`: مطابق لـ `NEXT_PUBLIC_GOOGLE_CLIENT_ID`
- `CBE_RATE_API_URL`, `CBE_RATE_API_KEY`, `CBE_RATE_TYPE`: إعدادات سعر البنك المركزي
- `ADMIN_BOOTSTRAP_NAME`, `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`: لإنشاء أول حساب Super Admin عبر `npm run bootstrap:admin`

---

## 8. أوامر التشغيل والبناء والاختبار

### الواجهة الأمامية (من جذر المشروع `d:\RQAgency`)
- تشغيل التطوير: `npm run dev`
- فحص TypeScript: `npx --no-install tsc --noEmit`
- فحص ESLint: `npm run lint`
- بناء الإنتاج: `npm run build`
- تشغيل الإنتاج: `npm run start`

### الخلفية (من مجلد `d:\RQAgency\backend`)
- تشغيل التطوير: `npm run start:dev`
- بناء الإنتاج: `npm run build`
- تشغيل الإنتاج: `npm run start:prod`
- إنشاء أول مشرف: `npm run bootstrap:admin`
- تهيئة طرق الدفع: `npm run seed:payment-methods`
- اختبارات الوحدة والتكامل (Jest + MongoMemoryServer + `sanitizeFilter=true`): `npx jest`
- اختبارات E2E: `npm run test:e2e` *(ملاحظة: تستخدم `AppModule` ومتغير `MONGODB_URI`، لذا يُنصح بتوجيهها لقاعدة اختبارية منفصلة وعدم تشغيلها على قاعدة بيانات تحتوي على بيانات إنتاج/تطوير مهمة)*.
