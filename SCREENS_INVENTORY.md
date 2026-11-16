# ROKN RAWAQAN STORE – Google Stitch Screens Inventory (`SCREENS_INVENTORY.md`)

This document inventories all Google Stitch screens discovered in `stitch_rokn_rawaqan_store_homepage` as well as the Guest Homepage HTML provided directly for Phase 1 implementation.

---

## 1. Summary of Discovered Stitch Screens

| Screen ID | Functional Group | Screen Title (Arabic / English) | Source HTML / Screenshot | Shell Type | Implementation Status |
|-----------|------------------|----------------------------------|--------------------------|------------|-----------------------|
| **Screen 0 (Provided)** | **Guest Homepage & Auth Modal** | الصفحة الرئيسية للزوار + نافذة تسجيل الدخول | User Prompt HTML + Uploaded Screenshot (`media_...be8b441c.jpg`) | `web_dashboard` (`w-[280px]` Right Sidebar + `h-16` Header) | **Implemented in Stage 1 (`/`)** |
| **Stitch `_4`** | **Alternative Storefront Home** | الصفحة الرئيسية (نسخة التصفح العلوي) | `_4/code.html` + `_4/screen.png` | `web_standard` (Top Navbar, no right sidebar) | Reference / Superseded by Screen 0 |
| **Stitch `_2`** | **Store Categories & Products** | قسم شحن التطبيقات + نافذة اختيار الباقات الجانبية | `_2/code.html` | `web_standard` | Planned (Stage 2) |
| **Stitch `_1`** | **Server Selection & Purchase Modal** | اختيار السيرفر المخصص (سهرة شات P1–P5) + نافذة الشراء | `_1/code.html` + `_1/screen.png` | `web_standard` | Planned (Stage 3) |
| **Stitch `_3`** | **Deposits (Add Balance)** | إضافة رصيد إلى محفظتك (11 وسيلة دفع) | `_3/code.html` + `_3/screen.png` | `web_dashboard` (`w-72` Right Sidebar) | Planned (Stage 4) |
| **Stitch `_5`** | **Deposit History** | سجل الإيداعات ودفعاتي المالية | `_5/code.html` + `_5/screen.png` | `web_dashboard` (`w-72` Right Sidebar) | Planned (Stage 5) |
| **Stitch `_6`** | **Wallet & Financial Ledger** | محفظتي وسجل الحركات المالية | `_6/code.html` + `_6/screen.png` | `web_dashboard` (`w-72` Right Sidebar) | Planned (Stage 6) |
| **Stitch `_7`** | **Order History (Purchases)** | طلباتي وسجل المشتريات | `_7/code.html` + `_7/screen.png` | `web_dashboard` (`w-72` Right Sidebar) | Planned (Stage 7) |
| **Stitch `_8`** | **Favorites (Wishlist)** | منتجاتي المفضلة | `_8/code.html` + `_8/screen.png` | `web_dashboard` (`w-72` Right Sidebar) | Planned (Stage 8) |
| **Conversation Summary (`profile.png`)** | **User Profile** | الملف الشخصي (نموذج تعديل البيانات) | Referenced in `rokn_rawaqan_conversation_summary.md` | `web_dashboard` | Pending Stitch HTML export |

---

## 2. Detailed Screen Specifications

### 2.1 Guest Homepage & Authentication Modal (Screen 0 — Current Stage)
- **Purpose:** Primary entry point for guests and customers to browse the 8 core digital categories, search services, view live store assurances, and open the authentication modal.
- **Layout:**
  - RTL Dashboard shell (`dir="rtl" lang="ar"`).
  - Fixed Right Sidebar (`w-[280px]`, `bg-surface-container-low`) on desktop; slide-over drawer on mobile/tablet.
  - Main content wrapper (`md:mr-[280px]`) with fixed top header (`h-16`, `bg-surface/80 backdrop-blur-xl`), announcement strip, main container (`max-w-[1280px]`), and bottom footer.
- **Components:**
  - `AppSidebar`: Login card (`bg-surface-container-high`, green login CTA `#44e893`, Google login button), 4 navigation links (`الرئيسية`, `واتساب`, `قناة الواتساب`, `حول المتجر`), dark mode toggle switch, and social links (`forum`, `send`).
  - `AppHeader`: Mobile menu button, `AR` language selector, user avatar circle (`bg-primary`), right-aligned brand title (`ركن روقان ستور` / `ROKN RAWAQAN STORE`) + crown badge (`bg-surface-container-high`).
  - `AnnouncementBar`: Full-width strip (`bg-surface-container-high`) with gold `تنبيه فوري` badge, 24/7 instant delivery message, static balance chip (`الرصيد: 0.00 ج.م` + `+` trigger), and server status pulse (`الخوادم تعمل بكفاءة 100%`).
  - `SearchAndTrustBar`: Live client-side search input (`ESC` badge) + 3 trust badges (`تسليم فوري وتلقائي`, `ضمان رسمي 100%`, `دعم على مدار الساعة`).
  - `HeroSection`: Rounded-2xl banner (`min-h-[300px] md:min-h-[360px] lg:h-[390px]`), gaming setup background image (`/images/hero-banner.jpg`), RTL dark gradient scrims, `عروض وباقات حصرية ⚡` pill, two-line `headline-xl` title (`كل المنتجات الرقمية / في مكان واحد`), description, gold CTA (`تصفح الأقسام والخدمات الآن` smooth-scrolling to `#categories-matrix`), and secondary CTA (`إنشاء حساب مجاني` opening AuthModal in register mode).
  - `CategoriesSection` & `CategoryCard`: 4x2 grid (`grid-cols-2 md:grid-cols-3 lg:grid-cols-4`) of 8 categories (`شحن التطبيقات`, `الألعاب`, `بطاقات رقمية`, `البيانات والاتصال`, `البنوك الرقمية`, `تفعيل البرامج`, `سوشيال ميديا`, `إطارات VIP`), each with `aspect-square` artwork, top-right badge, title, subtitle, and hover elevation.
  - `BenefitsSection`: 3-column feature card (`تسليم تلقائي فوري`, `دفع إلكتروني محمي`, `خدمة عملاء راقية`).
  - `AppFooter`: Dual-tier footer (in-container privacy/terms + copyright note, plus bottom `bg-surface-container-lowest` bar).
  - `WhatsAppFloatingButton`: Fixed bottom-left (`left-6 bottom-6`) green pill (`تواصل معنا`) with live ping dot.
  - `AuthModal`: Modal overlay (`max-w-md bg-surface-container-low rounded-2xl`) supporting Login and Register modes, Google button, Email/Phone & Password fields, Remember Me checkbox, and frontend validation notice.

### 2.2 Store Categories — App Recharge (`_2/code.html`)
- **Purpose:** Browse 18 live-streaming and voice-chat apps (`سهرة شات`, `لايكي`, `سول تشيل`, `أهلاً شات`, `أيوومي`, `يوو شات`, `ميلو`, `يوهو واكا`, `هوني جار`, `أوهلا`, `زينا لايف`, `بارتي ستار`, `أزل لايف`, `تامي`, `هيا شات`, `ليجو لايف`, `واهو شات`, `تيمو كلوب`).
- **Interactive Elements:** Live search bar, category filter tabs (`الكل (18)`, `دردشة صوتية`, `بث مباشر وفيديو`, `التطبيقات الأكثر طلباً ⭐`), and slide-over product/package selector drawer (`#productDrawer`).

### 2.3 Server Selection & Purchase Flow (`_1/code.html`)
- **Purpose:** Dedicated server selection grid for multi-server products (e.g., `سهرة شات — Sahra Chat` with 5 servers: `P1-Auto`, `P2-Manual`, `P3-Auto VIP`, `P4-Auto ME`, `P5-Auto Promo`) and interactive Purchase Modal (`#purchaseModalOverlay`).
- **Interactive Elements:** Server filter search, 5-column server cards with 3D server rack illustrations, independent EGP/USD starting prices, and Purchase Modal with quantity stepper (`1`–`50`), dynamic EGP/USD total calculation, `User ID` verification (`تحقق`), favorite heart toggle, and order summary.

### 2.4 Add Balance / Deposits (`_3/code.html`)
- **Purpose:** Select from 11 local, international, crypto, and electronic wallet payment methods (`التجاري بنك`, `كاش بلاس`, `شركة صرافة أونلاين`, `صرافة تركيا`, `بنك ألماني SEPA`, `شام كاش دولار`, `شام كاش ليرة`, `البنك الأفريقي`, `USDT TRC20/BEP20`, `E-Pay`, `MASS Transfer`) and submit a deposit request with receipt upload.

### 2.5 Deposit History (`_5/code.html`)
- **Purpose:** Track deposit requests across 4 KPI cards (`إجمالي الإيداعات`, `إجمالي المبالغ المضافة`, `عمليات قيد المراجعة`, `عمليات مرفوضة`), filter by status (`مقبولة`, `قيد المراجعة`, `مرفوضة`), payment method, and date, and expand accordion rows to inspect receipts or rejection reasons.

### 2.6 Wallet & Financial Transactions Ledger (`_6/code.html`)
- **Purpose:** Complete financial ledger (`دفتر الأستاذ المالي`) showing 4 accounting summary cards (`رصيد مدين`, `إجمالي الوارد`, `إجمالي المشتريات والمدفوعات`, `رصيدك الحالي المتاح`), date-range filter, 8 transaction type pills (`الكل`, `طلبات`, `مسترجع الطلبات`, `طلبات شحن`, `دفعات يدوية`, `سحب يدوي`, `تسديد دين`, `إلى عملياتي`), and expandable ledger cards with post-transaction balance.

### 2.7 Order History / Purchases (`_7/code.html`)
- **Purpose:** Track digital product and top-up orders with search by Order ID/UID, date range filter, status filters (`الكل`, `مقبول`, `انتظار`, `مرفوض`, `تغيير حالتها`), source filters (`API آلي فوري`, `يدوي`), Excel export button, and expandable order cards with 6-column execution metadata.

### 2.8 Favorites / Wishlist (`_8/code.html`)
- **Purpose:** Manage saved products and apps (`منتجاتي المفضلة`) with search, category filter pills (`الكل`, `شحن التطبيقات`, `ألعاب وبطاقات`), sort dropdown (`الأحدث إضافة`, `الأكثر طلباً`, `الاسم أبجدياً`), share/clear-all actions, and 4-column product cards with heart removal and empty state.

### 2.9 Missing / Unexported Screens (Documented in Summary)
- **User Profile (`profile.png`):** Analyzed in `rokn_rawaqan_conversation_summary.md` (circular avatar with camera icon, first/last name, email, username, phone, save button), awaiting Stitch HTML export.
- **Additional Account Pages:** Change Password, Account Security (`أمان الحساب`), KYC Verification (`التحقق من الهوية`), Authorized Agents (`الوكلاء المعتمدون`), Customer Support (`مركز الدعم والمساعدة`), and Notifications (`الإشعارات`) are linked in the sidebar navigation for future stages.
