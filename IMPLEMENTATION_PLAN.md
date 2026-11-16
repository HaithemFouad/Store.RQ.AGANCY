# ROKN RAWAQAN STORE – Implementation Plan (`IMPLEMENTATION_PLAN.md`)

This document outlines the staged frontend implementation roadmap for **ROKN RAWAQAN STORE**, unresolved design/business questions, and verification criteria.

---

## 1. Staged Implementation Roadmap

### Stage 1: Design System Foundation & Guest Homepage (Current Active Task)
- **Scope:**
  - Map `DESIGN.md` (`Rawaqan Neon Gaming`) color, spacing, radius, and Alexandria typography tokens into `app/globals.css`.
  - Configure RTL Arabic root layout (`app/layout.tsx`) with `Alexandria` font and Google Material Symbols Outlined.
  - Configure `next.config.ts` to allow `lh3.googleusercontent.com` remote images for category artwork and copy uploaded local hero/logo assets into `public/images/`.
  - Implement modular Guest Homepage components (`AppSidebar`, `AppHeader`, `AnnouncementBar`, `SearchAndTrustBar`, `HeroSection`, `CategoriesSection`, `CategoryCard`, `BenefitsSection`, `AppFooter`, `WhatsAppFloatingButton`, `AuthModal`).
  - Verify desktop (`1280px+`) and mobile (`375px`) responsiveness, live category search filtering, smooth scroll to `#categories-matrix`, mobile sidebar drawer, and Login/Register modal switching.

### Stage 2: Store Categories & App Recharge Drawer (Stitch `_2`)
- **Scope:** Build `/categories/[slug]` with 18 live-streaming/audio apps, category filter tabs, live app search, and slide-over package/server selector drawer.

### Stage 3: Multi-Server Selection & Purchase Modal (Stitch `_1`)
- **Scope:** Build `/products/[slug]/servers` (`P1-Auto` to `P5-Auto` server cards) and the interactive Purchase Modal with quantity stepper (`1`–`50`), EGP/USD price calculation, and User ID verification UI.

### Stage 4: Authenticated Dashboard Shell & Add Balance (Stitch `_3`)
- **Scope:** Build the shared `w-72` Account Sidebar layout and `/wallet/deposit` with 11 payment method cards, category filters, dynamic account copy, currency calculator (`USD`/`EGP`), and receipt dropzone.

### Stage 5: Deposit History (Stitch `_5`)
- **Scope:** Build `/wallet/deposits` with 4 KPI summary cards, status/method/date filters, expandable transaction rows, and receipt preview modal.

### Stage 6: Wallet & Financial Transactions Ledger (Stitch `_6`)
- **Scope:** Build `/wallet/transactions` with 4 accounting cards (`رصيد مدين`, `إجمالي الوارد`, `إجمالي المشتريات`, `رصيدك الحالي`), date-range filter, 8 transaction type pills, and expandable ledger items.

### Stage 7: Order History / Purchases (Stitch `_7`)
- **Scope:** Build `/orders` with search, date range, status/source filter pills, summary metrics, Excel export trigger, and expandable order detail drawers.

### Stage 8: Favorites / Wishlist & User Profile (Stitch `_8` + `profile.png`)
- **Scope:** Build `/favorites` (4-column wishlist grid with filter/sort/remove) and `/profile` (user profile edit form).

---

## 2. Unresolved Design & Business Decisions (For Future Stages)

1. **Header & Sidebar Unification Across Guest vs. Authenticated Views:**
   - The Guest Homepage uses a `280px` right sidebar with a Login card (`bg-surface-container-low`), whereas Stitch `_1` and `_2` (Category/Server pages) use a top navbar without a sidebar, and Stitch `_3`–`_8` (Account pages) use a `288px` (`w-72`) right sidebar with a User VIP card. Before Stage 2, we will confirm whether browsing categories as a logged-in user keeps the right sidebar or switches to the full-width top navbar.
2. **Typography Harmonization in Stage 7 (`_7` Order History):**
   - `DESIGN.md` and 7 of the 8 Stitch screens standardize on `Alexandria`, while `_7/code.html` uses `Cairo` + `Tajawal` + `Inter`. We will keep `Alexandria` as the primary design system font while supporting `Cairo`/`Tajawal`/`Inter` variables where needed.
3. **User Profile Stitch Export:**
   - `profile.png` was analyzed in `rokn_rawaqan_conversation_summary.md`, but its Stitch `code.html` was not included in the `_1`–`_8` zip bundle.
4. **Payment Methods & Business Rules (Backend Phase):**
   - Final active payment gateways, exchange rates, min/max deposit limits, and API vs. Manual fulfillment triggers will be wired when moving to the backend phase.
