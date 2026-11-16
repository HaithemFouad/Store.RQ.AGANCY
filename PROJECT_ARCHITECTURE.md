# ROKN RAWAQAN STORE – Project Architecture (`PROJECT_ARCHITECTURE.md`)

This document defines the scalable Next.js 16.4.6 App Router architecture, component organization, design token integration, and frontend-to-backend boundary strategy for **ROKN RAWAQAN STORE**.

---

## 1. Architectural Principles

1. **Server Components by Default:** Root layouts, static sections (`HeroSection` markup, `BenefitsSection`, `AppFooter`), and page shells render as React Server Components (RSC) where possible, while interactive boundaries (`GuestHomepageClient` / `AppSidebar`, `SearchAndTrustBar`, `AuthModal`) use `"use client"` with minimal state.
2. **Design Fidelity First:** Every token from `DESIGN.md` (`Rawaqan Neon Gaming`) is mapped into `app/globals.css` using Tailwind CSS v4 `@theme inline` and custom utility classes (`font-headline-xl`, `text-headline-xl`, `bg-surface-container-high`, `px-space-md`, etc.) so Stitch designs translate 1:1 without visual drift.
3. **Strict Frontend-Only Separation (Current Phase):** All interactive flows (category search, category selection feedback, sidebar drawer toggle, dark-mode toggle, and login/register modal) use clean React state and typed handlers with explicit `// TODO(BACKEND): ...` integration points.
4. **RTL-Native Layout:** `<html lang="ar" dir="rtl" class="dark">` is configured at the root layout level with `Alexandria` (`next/font/google`) and Material Symbols Outlined icons.

---

## 2. Directory Structure

The project uses the root `app/` router convention established in `tsconfig.json` (`"@/*": ["./*"]`), paired with modular `components/`, `data/`, `types/`, and `lib/` directories:

```text
rokn-rowkan-store/
├── app/
│   ├── globals.css                     # Rawaqan Neon Gaming design tokens, typography & spacing utilities
│   ├── layout.tsx                      # Root RTL Arabic layout (Alexandria font + Material Symbols)
│   └── page.tsx                        # Guest Homepage entry point (Server Component)
├── components/
│   ├── layout/
│   │   ├── AppSidebar.tsx              # Right desktop sidebar (280px) & mobile collapsible drawer
│   │   ├── AppHeader.tsx               # Fixed 64px top header (Brand, AR selector, User icon, Mobile menu trigger)
│   │   ├── AnnouncementBar.tsx         # Instant delivery ticker, static wallet chip (0.00 ج.م), server status
│   │   ├── AppFooter.tsx               # In-page & bottom copyright/links footer
│   │   └── WhatsAppFloatingButton.tsx  # Fixed bottom-left WhatsApp support pill
│   ├── home/
│   │   ├── GuestHomepageShell.tsx      # Client coordinator for modal, mobile drawer, and category search state
│   │   ├── SearchAndTrustBar.tsx       # Search input (with ESC clear) + 3 trust badges
│   │   ├── HeroSection.tsx             # Promotional hero banner with local asset & CTA triggers
│   │   ├── CategoriesSection.tsx       # 4x2 responsive category matrix & empty search state
│   │   ├── CategoryCard.tsx            # Reusable category card with next/image, badge, and hover glow
│   │   └── BenefitsSection.tsx         # 3-column Why Choose Rokn Rawaqan section
│   └── auth/
│       └── AuthModal.tsx               # Frontend-only Login / Register modal with validation
├── data/
│   └── home-data.ts                    # Typed static data for categories, trust badges, benefits, nav links
├── types/
│   └── store.ts                        # Strict TypeScript interfaces for Categories, NavItems, Benefits, AuthMode
├── lib/
│   └── config.ts                       # Central configuration (store metadata, WhatsApp URL, mock wallet state)
├── public/
│   └── images/
│       ├── hero-banner.jpg             # Local high-res hero banner asset
│       └── logo.png                    # ROKN RAWAQAN official emblem asset
├── AGENT_SKILLS.md                     # Agent Skills Registry
├── DESIGN.md                           # Rawaqan Neon Gaming Design System
├── PROJECT_ARCHITECTURE.md             # Architectural blueprint (this file)
├── SCREENS_INVENTORY.md                # Inventory of all Google Stitch screens
└── IMPLEMENTATION_PLAN.md              # Staged implementation roadmap
```

---

## 3. Future Route Groups Roadmap (Stages 2–8)

As subsequent Stitch screens are approved for implementation, the App Router will expand cleanly using route groups without breaking the Guest Homepage foundation:

- `app/(store)/` — Storefront routes:
  - `app/page.tsx` — Guest Homepage (Stage 1)
  - `app/categories/[slug]/page.tsx` — Store Category & App Recharge Grid (`_2`)
  - `app/products/[slug]/servers/page.tsx` — Multi-Server Selection & Purchase Modal (`_1`)
- `app/(dashboard)/` — Authenticated User Dashboard routes sharing the `w-72` account sidebar:
  - `app/(dashboard)/wallet/deposit/page.tsx` — Add Balance / Payment Methods (`_3`)
  - `app/(dashboard)/wallet/deposits/page.tsx` — Deposit History (`_5`)
  - `app/(dashboard)/wallet/transactions/page.tsx` — Financial Ledger (`_6`)
  - `app/(dashboard)/orders/page.tsx` — Order History (`_7`)
  - `app/(dashboard)/favorites/page.tsx` — Favorites / Wishlist (`_8`)
  - `app/(dashboard)/profile/page.tsx` — User Profile (`profile.png`)

---

## 4. Component Boundaries & State Flow (Stage 1: Guest Homepage)

To follow `vercel-react-best-practices` and `vercel-composition-patterns`:
- **Server Entry (`app/page.tsx`):** Imports static data from `data/home-data.ts` and renders `<GuestHomepageShell />`.
- **Interactive Shell (`components/home/GuestHomepageShell.tsx`):** Holds only the minimal client state required across sibling regions:
  1. `searchQuery: string` — Filters the 8 categories in real time and supports `Escape` key clearing.
  2. `isMobileSidebarOpen: boolean` — Controls the mobile/tablet collapsible right drawer.
  3. `authModal: { isOpen: boolean; mode: 'login' | 'register' }` — Triggered by the sidebar login button, announcement bar `+` button, header user icon, or hero "إنشاء حساب مجاني" button.
  4. `selectedCategoryNotice: string | null` — Lightweight non-intrusive frontend feedback banner/toast when a user clicks a category card (since category routes are out of scope for Stage 1).
