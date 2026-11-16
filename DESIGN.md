---
name: Rawaqan Neon Gaming
colors:
  surface: '#110f2d'
  surface-dim: '#110f2d'
  surface-bright: '#383655'
  surface-container-lowest: '#0c0a28'
  surface-container-low: '#1a1836'
  surface-container: '#1e1c3a'
  surface-container-high: '#282645'
  surface-container-highest: '#333151'
  on-surface: '#e3dfff'
  on-surface-variant: '#d3c5ab'
  inverse-surface: '#e3dfff'
  inverse-on-surface: '#2f2d4c'
  outline: '#9c8f78'
  outline-variant: '#4f4632'
  surface-tint: '#f7be00'
  primary: '#ffe6b3'
  on-primary: '#3f2e00'
  primary-container: '#ffc400'
  on-primary-container: '#6d5300'
  inverse-primary: '#775a00'
  secondary: '#d4bcf5'
  on-secondary: '#3a2755'
  secondary-container: '#513d6d'
  on-secondary-container: '#c2abe3'
  tertiary: '#95ffbc'
  on-tertiary: '#00391e'
  tertiary-container: '#44e893'
  on-tertiary-container: '#006439'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffdf99'
  primary-fixed-dim: '#f7be00'
  on-primary-fixed: '#251a00'
  on-primary-fixed-variant: '#5a4300'
  secondary-fixed: '#eddcff'
  secondary-fixed-dim: '#d4bcf5'
  on-secondary-fixed: '#24113f'
  on-secondary-fixed-variant: '#513d6d'
  tertiary-fixed: '#5ffea7'
  tertiary-fixed-dim: '#3ae18d'
  on-tertiary-fixed: '#00210f'
  on-tertiary-fixed-variant: '#00522e'
  background: '#110f2d'
  on-background: '#e3dfff'
  surface-variant: '#333151'
typography:
  headline-xl:
    fontFamily: Alexandria
    fontSize: 40px
    fontWeight: '800'
    lineHeight: 52px
  headline-xl-mobile:
    fontFamily: Alexandria
    fontSize: 28px
    fontWeight: '800'
    lineHeight: 38px
  headline-lg:
    fontFamily: Alexandria
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 40px
  headline-lg-mobile:
    fontFamily: Alexandria
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Alexandria
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
  title-md:
    fontFamily: Alexandria
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Alexandria
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Alexandria
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  label-lg:
    fontFamily: Alexandria
    fontSize: 13px
    fontWeight: '700'
    lineHeight: 18px
  label-md:
    fontFamily: Alexandria
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
  label-sm:
    fontFamily: Alexandria
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-desktop: 2.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

The design system establishes a high-tier, immersive digital marketplace aesthetic tailored for Arabic-first digital gaming cards, vouchers, and live-streaming currency top-ups. The visual language blends midnight digital luxury with electric esports vitality: deep cosmic indigo and royal purple foundations anchored by high-visibility electric gold, mint emerald, and hyper-cyan neon accents. 

Key attributes:
- **Atmospheric & Immersive:** Surfaces feature deep purple luminescence, subtle inner glowing borders, and controlled neon backdrops that convey speed, prestige, and security.
- **RTL-Native Architecture:** All directional flows, layout grids, icon placement, and status meters are structured right-to-left with balanced optical weight.
- **Instant Confidence:** High-contrast price tags, clear balance indicators, and real-time transaction assurances (instant delivery badges, secure checkout micro-copy) eliminate friction in digital goods purchases.

## Colors

The palette is engineered specifically for a dark-first gaming commerce experience, maximizing readability and sensory appeal under varied ambient lighting.

- **Canvas & Structural Layers:**
  - Canvas Root: `#191735` (Deep Navy Purple) / `#110f2d` (Darkest Surface)
  - Surface Tier 1 (Navigation, App Bar, Footer): `#24113F` (Deep Royal Plum) / `#1a1836` (`surface-container-low`)
  - Surface Tier 2 (Product Cards, Modals, Banners): `#2B1046` (Luminescent Deep Violet) / `#282645` (`surface-container-high`)
  - Surface Elevated / Hover: `#351556` / `#383655` (`surface-bright`)

- **Accents & Signals:**
  - Primary Action / Highlight: `#FFC400` (`primary-container` Electric Amber Gold) – Used for primary CTA buttons, VIP tags, discount chips, and coin/points representations.
  - Success / Instant Delivery: `#00C978` / `#44E893` (`tertiary-container` Neon Mint) – Used for WhatsApp live support, verified badges, in-stock status, and successful transaction receipts.
  - Cyber Cyan Accent: `#00F0FF` – Used for gaming top-up glows, active tab indicator lines, and secondary highlight sparks.

- **Content & Text:**
  - High Emphasis: `#FFFFFF` / `#E3DFFF` (`on-surface`)
  - Medium Emphasis: `#D7D4E5` / `#D3C5AB` (`on-surface-variant`)
  - Low Emphasis / Disabled: `#8E8AAB` / `#9C8F78` (`outline`)
  - Border Hairline: `rgba(215, 212, 229, 0.12)`
  - Active Glow Border: `rgba(255, 196, 0, 0.35)` or `rgba(0, 240, 255, 0.35)`

## Typography

The design system utilizes **Alexandria** as the primary typographical family across headlines, body copy, and numeral displays, complemented by **Cairo**, **Tajawal**, and **Inter** where needed across dashboard tables. Alexandria provides clean geometric Arabic forms with balanced horizontal terminals, exceptional baseline stability, and sharp Latin parity.

- **Numerical Clarity:** Numerals in balance displays (e.g. `0.00 ج.م`), package tiers, and player IDs render with tabular precision and bold weight (`fontWeight: 700` or `800`).
- **Hierarchy:** Arabic type naturally demands slightly more vertical breathing room than Latin scripts; line heights are standardized with a minimum multiplier of `1.45x` to `1.5x` on body elements to prevent diacritic clipping.
- **RTL Punctuation:** Currency symbols (`ر.س` or `ج.م`) sit logically alongside numbers according to localized conventions without layout flipping errors.

## Layout & Spacing

The layout is built around a fluid RTL grid anchored to a max-width container of `1280px`.

- **Announcement Bar:** Fixed or inline full-width ribbon across the top canvas with condensed padding (`space-xs` vertically) for live exchange alerts, promotional flash events, or system status.
- **Compact Header:** Height standardized at `64px` (`h-16`) on mobile and desktop. Houses the store logo/brand name, language switcher, and user controls.
- **Right Sidebar (App Shell):** Fixed at `right-0 top-0 h-full w-[280px]` on desktop, collapsible drawer on mobile (`< 768px`).
- **Category Matrix (4 Columns x 2 Rows):**
  - Desktop: 4 equal columns spanning 2 rows (`repeat(4, 1fr)`), gap set to `gutter-desktop` (`1.5rem`).
  - Tablet: 3 columns (`md:grid-cols-3`).
  - Mobile: 2 columns across 4 rows (`grid-cols-2`), gap set to `gutter` (`1rem`).

## Elevation & Depth

Visual hierarchy uses tonal surface stacking paired with synthetic neon illumination rather than heavy black drop shadows.

- **Level 0 (Canvas):** `#110f2d` (`surface` / `background`).
- **Level 1 (Structural Containers):** `#1a1836` (`surface-container-low`) & `#1e1c3a` (`surface-container`).
- **Level 2 (Cards & Interacting Nodes):** `#282645` (`surface-container-high`) with soft purple ambient drop: `box-shadow: 0 8px 24px -4px rgba(10, 6, 25, 0.6)`.
- **Level 3 (Focused & Featured Glows):**
  - Gold Accent Glow: `0 4px 24px rgba(255, 196, 0, 0.35)`
  - Green Floating Glow: `0 4px 24px rgba(0, 201, 120, 0.45)`
- **Glass Overlays:** `backdrop-filter: blur(12px)`.

## Components

### 1. Header & Wallet Pill
- **Wallet Chip:** Compact pill button (`bg-surface-container text-primary`) with amber coin icon, numerical value (`0.00 ج.م`), and instant `+` top-up trigger.
- **Announcement Strip:** Sits below header. Background `surface-container-high` with `تنبيه فوري` badge in `primary-container` (`#ffc400`).

### 2. Category Cards (4-Column x 2-Row Matrix)
- **Container:** `bg-surface-container-high/80 hover:bg-surface-container-high`, `rounded-2xl`, subtle shadow `0 8px 24px -4px rgba(10,6,25,0.6)`.
- **Artwork Integration:** `aspect-square` container in `bg-surface-container-lowest` with gradient overlay and top-right badge (`فوري`, `ألعاب`, `بطاقات`, `5G`, `آمن`, `تراخيص`, `نمو`, `بريميوم`).
- **Hover/Tap State:** Card shifts upward `-translate-y-1.5` with gold perimeter glow `0 12px 32px rgba(255, 196, 0, 0.18)`.

### 3. Buttons & CTAs
- **Primary CTA:** Background `#FFC400` (`bg-primary-container`), label `#6d5300` / `#251a00` (`text-on-primary-container`).
- **Instant Action / Login CTA:** Background `#44e893` (`bg-tertiary-container`), text `#006439` (`text-on-tertiary-container`), green glow `0 4px 20px rgba(0,201,120,0.35)`.
- **Secondary CTA:** Background `#383655` (`bg-surface-bright`), text `#e3dfff` (`text-on-surface`).

### 4. Floating Support Button
- Fixed at the bottom-left corner (`fixed left-6 bottom-6 z-40`).
- Pill-shaped button in `bg-tertiary-container` with live pulse radar dot, chat icon, and `"تواصل معنا"` label.
