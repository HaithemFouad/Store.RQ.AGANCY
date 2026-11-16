# ROKN RAWAQAN STORE – Agent Skills Registry (`AGENT_SKILLS.md`)

This document serves as the official registry of all discovered agent skills, documentation sources, MCP connections, conflict resolution protocols, and task-to-skill workflows for the **ROKN RAWAQAN STORE** project.

---

## 1. Discovered Skills & Exact Locations

### A. Workspace Skills (`.agents/skills/`)

| # | Skill Name | Exact Location (`SKILL.md`) | Source / Origin | Main Responsibilities | When to Activate |
|---|------------|-----------------------------|-----------------|-----------------------|------------------|
| 1 | `context7-cli` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\context7-cli\SKILL.md` | `upstash/context7` (in `skills-lock.json`) | Fetches up-to-date official library documentation via `ctx7` CLI (`ctx7 library`, `ctx7 docs`, `ctx7 search`) and configures Context7 MCP. | When verifying current API signatures, checking framework breaking changes, or looking up official library docs. |
| 2 | `shadcn` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\shadcn\SKILL.md` | `shadcn-ui/ui` (in `skills-lock.json`) | Official shadcn/ui management: searching registries, inspecting docs (`npx shadcn@latest docs`), adding/updating components, applying presets, enforcing strict composition (`FieldGroup`, `Field`, `gap-*`, `size-*`, `data-icon`, semantic tokens). | Whenever adding, styling, fixing, or composing UI components, forms, dialogs, tables, or theme tokens with `shadcn/ui`. |
| 3 | `karpathy-guidelines` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\karpathy-guidelines\SKILL.md` | `multica-ai/andrej-karpathy-skills` (in `skills-lock.json`) | Behavioral coding discipline: 1) Think Before Coding (surface assumptions), 2) Simplicity First (no speculative abstractions), 3) Surgical Changes (touch only what is requested), 4) Goal-Driven Execution (verifiable success criteria). | On **every** coding, refactoring, architectural, or bug-fixing task. |
| 4 | `ui-ux-pro-max` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\ui-ux-pro-max\SKILL.md` | Workspace `.agents/skills` (ClaudeKit / UI UX Pro Max) | UI/UX design intelligence across 79 styles, 192 palettes, 74 font pairings, 119 UX rules, 22 stacks, and accessibility/interaction checklists. | When designing, building, reviewing, or auditing interfaces, responsive layouts, RTL ergonomics, contrast, typography, or UX flows. |
| 5 | `vercel-react-best-practices` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\vercel-react-best-practices\SKILL.md` | `vercel-labs/agent-skills` (in `skills-lock.json`) | 70 prioritized rules across 8 categories for React & Next.js performance: Eliminating Waterfalls (`async-`), Bundle Size (`bundle-`), Server-Side (`server-`), Client Fetching (`client-`), Re-renders (`rerender-`), Rendering (`rendering-`), JS (`js-`), and Advanced (`advanced-`). | When writing, reviewing, or optimizing Next.js App Router pages, Server/Client Components, data fetching, suspense boundaries, or bundle imports. |
| 6 | `vercel-composition-patterns` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\vercel-composition-patterns\SKILL.md` | `vercel-labs/agent-skills` (in `skills-lock.json`) | Scalable React component architecture: avoiding boolean prop proliferation, compound components, decoupled state providers (`state-context-interface`), explicit variants, and React 19 API rules (`use()`, no `forwardRef`). | When designing reusable UI components, context providers, compound components, or refactoring components with complex props. |
| 7 | `ui-styling` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\ui-styling\SKILL.md` | Workspace `.agents/skills` (`claudekit`) | Secondary reference for Tailwind CSS utility patterns, responsive breakpoints, Radix accessibility concepts, and canvas design philosophies. | Supplementary reference for Tailwind utilities and responsive layout patterns (subordinate to `shadcn` for component markup). |
| 8 | `design-system` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\design-system\SKILL.md` | Workspace `.agents/skills` (`claudekit`) | Three-layer token architecture (Primitive → Semantic → Component), CSS variable specs, component state matrices, and HTML slide token compliance. | When structuring primitive-to-semantic CSS design tokens or defining component state matrices. |
| 9 | `brand` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\brand\SKILL.md` | Workspace `.agents/skills` (`claudekit`) | Brand voice, messaging frameworks, visual identity standards, color palette management, and asset organization rules. | When auditing brand consistency, tone of voice, or managing brand guidelines. |
| 10 | `design` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\design\SKILL.md` | Workspace `.agents/skills` (`claudekit`) | Umbrella creative skill routing to `brand`, `design-system`, `ui-styling`, logo generation, CIP mockups, banners, icons, and social photos. | Only when explicitly asked to generate logos, CIP mockups, SVG icon sets, or social media graphics. |
| 11 | `banner-design` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\banner-design\SKILL.md` | Workspace `.agents/skills` (`claudekit`) | Multi-format banner design (social, ads, website hero, print) with safe-zone and art-direction rules. | When designing promotional banners or campaign hero graphics. |
| 12 | `slides` | `c:\Users\Administrator\rokn-rowkan-store\.agents\skills\slides\SKILL.md` | Workspace `.agents/skills` (`claudekit`) | HTML presentations with Chart.js, copywriting formulas, and slide layout strategies. | Only when explicitly requested to build HTML slide decks or pitch presentations. |

### B. Global User Skills (`C:\Users\Administrator\.agents\skills\`)

| # | Skill Name | Exact Location (`SKILL.md`) | Main Responsibilities | When to Activate |
|---|------------|-----------------------------|-----------------------|------------------|
| 13 | `find-skills` | `C:\Users\Administrator\.agents\skills\find-skills\SKILL.md` | Discovers and installs agent skills from the open ecosystem via `npx skills find` / `npx skills add`. | Only when explicitly authorized by the user to search for or install a new skill. |

### C. Antigravity Built-in System Skills (`C:\Users\Administrator\.gemini\antigravity\builtin\skills\`)

| # | Skill Name | Exact Location (`SKILL.md`) | Main Responsibilities | When to Activate |
|---|------------|-----------------------------|-----------------------|------------------|
| 14 | `agy-customizations` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\agy-customizations\SKILL.md` | Reference for Antigravity customization system (skills, rules, plugins, hooks, MCP servers). | When configuring or troubleshooting Antigravity workspace customizations. |
| 15 | `antigravity-guide` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\antigravity_guide\SKILL.md` | Guide and sitemap for Google Antigravity IDE, CLI, SDK, and slash commands. | When asked about Antigravity IDE features or usage. |
| 16 | `automation` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\automation\SKILL.md` | Interactive guide to design and schedule recurring background automations. | When scheduling recurring tasks (`/automation`). |
| 17 | `generative_ui` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\generative_ui\SKILL.md` | Renders interactive HTML widgets inline in chat or as standalone artifacts. | When presenting interactive diagrams or visual explainers in chat. |
| 18 | `migrate-agent-settings` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\migrate-agent-settings\SKILL.md` | Migrates configs/skills from Claude Code, Cursor, Codex, or Gemini CLI into an Antigravity plugin. | When migrating external agent settings. |
| 19 | `migrate-workflows` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\migrate-workflows\SKILL.md` | Migrates legacy workflows into modern `SKILL.md` files. | When converting legacy `.agent/workflows` files. |
| 20 | `plugin` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\plugin\SKILL.md` | Manages and creates packaged Antigravity plugins. | When managing or packaging plugins (`/plugin`). |
| 21 | `run-workflow` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\run-workflow\SKILL.md` | Guides writing Python orchestration scripts for `run_workflow`. | When fanning out multi-agent workflows via code. |
| 22 | `swarm` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\native_swarm\SKILL.md` | Runs multi-agent parallel collaboration on a shared message board. | When requested to run a parallel agent swarm. |
| 23 | `swarm_monitor` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\swarm_monitor\SKILL.md` | Monitor worker skill for native swarm health checks. | Never load as coordinator; only for designated swarm monitor worker. |
| 24 | `ui-plugin-navigation` | `C:\Users\Administrator\.gemini\antigravity\builtin\skills\ui-plugin-navigation\SKILL.md` | Surfaces one-click pills in chat to toggle UI plugin side panels. | When a running UI plugin panel is relevant to the user's task. |

### D. Project-Level Next.js Architecture Rule & Embedded Documentation

While there is no standalone `.agents/skills/nextjs/SKILL.md` folder, **Next.js 16.4.6** enforces a mandatory workspace rule in `AGENTS.md`:
- **Rule Location:** `c:\Users\Administrator\rokn-rowkan-store\AGENTS.md`
- **Embedded Official Docs Location:** `c:\Users\Administrator\rokn-rowkan-store\node_modules\next\dist\docs\`
  - `01-app/` (App Router: Getting Started, Guides, API Reference, Glossary)
  - `02-pages/` (Pages Router)
  - `03-architecture/` (Accessibility, Fast Refresh, Next.js Compiler, Supported Browsers, Turbopack)
  - `04-community/`
- **Mandate:** Because Next.js 16.4.6 introduces breaking changes and new conventions (such as `cacheComponents: true`, `partialPrefetching: true`, `LayoutProps<"/">`, and `@tailwindcss/turbopack`), always read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.

---

## 2. Missing Skills, Environment Gaps & Unavailable MCP Connections

1. **Dedicated Standalone Next.js Skill Folder:**
   - **Status:** Not installed as a skill in `.agents/skills/` (nor `.agent/skills/`, which does not exist).
   - **Mitigation:** Fully covered by the mandatory `AGENTS.md` rule pointing to the complete official Next.js 16.4.6 documentation inside `node_modules/next/dist/docs/` + `vercel-react-best-practices`.
2. **Context7 MCP Server Connection:**
   - **Status:** **Not connected as an MCP Server.** No MCP tool declarations (`resolve-library-id` / `get-library-docs`) are registered in the active agent environment, and no `.mcp.json` / `.cursor/mcp.json` exists in the workspace.
   - **CLI Fallback Status (`context7-cli`):** The `context7-cli` skill is installed in `.agents/skills/context7-cli/`, which provides CLI commands (`npx.cmd ctx7@latest library <name> <query>` and `npx.cmd ctx7@latest docs <id> <query>`). Note: `ctx7` is not globally installed in `PATH`, and PowerShell's execution policy blocks `npx.ps1`, so CLI invocations on Windows must use `npx.cmd ctx7@latest ...` (once command/network execution is approved).
3. **shadcn/ui Initialization (`components.json`):**
   - **Status:** The `shadcn` skill is installed, but `components.json` has not yet been initialized in the project root (`c:\Users\Administrator\rokn-rowkan-store`), and no `components/ui/` directory exists yet.
4. **Python 3 Runtime (for `ui-ux-pro-max` / `design` local search scripts):**
   - **Status:** `python.exe` / `python3.exe` in `PATH` point to unconfigured Windows Store App Execution Aliases (`0.0.0.0`). Per `ui-ux-pro-max` instructions: *"If Python is not installed, do not install it yourself... skip the CLI searches and rely on the Quick Reference sections."*
5. **Uninstalled Sibling Skills Referenced by `banner-design` / `design`:**
   - `frontend-design`, `ai-artist`, `ai-multimodal`, `chrome-devtools`, and `assets-organizing` are referenced inside the `claudekit` creative skills (`banner-design`, `design`) with `.claude/skills/...` paths, but are **not installed** in `.agents/skills/`. Per Rule 7, their capabilities will never be assumed or invented.

---

## 3. Detected Skill Overlaps & Conflict Resolution Rules

To ensure zero ambiguity during implementation, the following conflicts between installed skills have been identified and resolved using **Rule 5 (Follow the most specific instruction)** and **Phase 5/6 Project Standards**:

| # | Conflict Area | Conflicting Instructions | Resolution for ROKN RAWAQAN STORE |
|---|---------------|--------------------------|-----------------------------------|
| 1 | **Layout Spacing (`gap-*` vs `space-y-*`)** | `shadcn` strictly forbids `space-x-*` and `space-y-*` (*"No `space-x-*` or `space-y-*`. Use `flex` with `gap-*`"*). `ui-styling` uses `className="space-y-4"` and `space-y-6` in its examples. | **Follow `shadcn` (More Specific & Modern):** Always use `flex flex-col gap-*` or `grid gap-*`. Never use `space-y-*` or `space-x-*` (which also avoids RTL margin-direction pitfalls with `space-x-*`). |
| 2 | **Theme Colors & Dark Mode (`bg-background` vs `dark:bg-gray-900`)** | `shadcn` mandates semantic tokens (`bg-background`, `text-muted-foreground`) and strictly forbids manual `dark:` color overrides or raw Tailwind colors (`bg-blue-500`). `ui-styling` shows `bg-white dark:bg-gray-900`. | **Follow `shadcn` + `design-system`:** Always use semantic CSS variable tokens (`bg-background`, `text-foreground`, `bg-primary`, `border-border`). Never hardcode raw palette colors or manual `dark:bg-gray-*` overrides on components. |
| 3 | **Form Markup (`FieldGroup`/`Field` vs legacy `FormField`/`FormItem` or raw `div`)** | `shadcn` (latest v4 spec) enforces `<FieldGroup>` + `<Field>` + `<FieldLabel>` with `data-invalid` / `aria-invalid`. `ui-styling` shows older `<FormField>` + `<FormItem>` + `space-y-6`. | **Follow `shadcn` (`rules/forms.md`):** Use modern `FieldGroup`, `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, and `InputGroup` primitives with `data-invalid` and `aria-invalid`. |
| 4 | **Icon Library Selection (`iconLibrary` vs Phosphor/Heroicons)** | `shadcn` mandates checking `iconLibrary` in `components.json` and using `data-icon="inline-start"`/`"inline-end"` without sizing classes (`size-4`) inside buttons. `ui-ux-pro-max` recommends Phosphor (`@phosphor-icons/react`) or Heroicons (`@heroicons/react`). | **Follow `shadcn` Project Config + RTL Awareness:** Respect the `iconLibrary` configured in `components.json` once initialized, use `data-icon="inline-start"` / `"inline-end"` (which naturally supports RTL inline flow), and never use emojis as UI icons (`ui-ux-pro-max`). |
| 5 | **Design System Generation vs Approved Google Stitch Designs** | `ui-ux-pro-max`, `design`, and `brand` include workflows for generating new brand palettes, typography pairings, and design systems from scratch. **Phase 5 Project Context** states: *"The original Google Stitch designs are the primary visual reference. Never redesign an approved screen without permission. Cairo and Tajawal typography."* | **Project Context Always Wins:** Never use `ui-ux-pro-max` or `design` to invent new visual directions or override approved Google Stitch screens. Use `ui-ux-pro-max` strictly for UX/accessibility validation, RTL ergonomics, and responsive polish while faithfully implementing the Google Stitch designs with **Cairo** and **Tajawal** fonts. |
| 6 | **Abstraction vs Composition (`karpathy-guidelines` vs `vercel-composition-patterns`)** | `karpathy-guidelines` says *"No abstractions for single-use code. Minimum code that solves the problem."* `vercel-composition-patterns` promotes compound components and context state providers. | **Balanced Threshold:** For single-use UI sections, keep components direct and simple (`karpathy-guidelines`). When building reusable marketplace primitives (`shadcn` / shared UI components) or when a component requires >2 boolean mode props, apply `vercel-composition-patterns` (explicit variants or compound components). |
| 7 | **React 19 APIs (`use()` & ref as prop vs `forwardRef`)** | Project uses **React 19.3.0**. `vercel-composition-patterns` (`react19-no-forwardref`) forbids `React.forwardRef` and prefers `use(Context)` over `useContext(Context)`. Older snippets in `ui-styling` come from React 18 patterns. | **Follow React 19 Rules (`vercel-composition-patterns` + `node_modules/next/dist/docs`):** Pass `ref` as a standard prop (no `forwardRef`) and use React 19 idioms compatible with Next.js 16.4.6. |

---

## 4. Which Skills Work Together (Synergy Matrix)

1. **Core Feature & Page Implementation Triad:**
   - `AGENTS.md` (`node_modules/next/dist/docs/`) + `vercel-react-best-practices` + `karpathy-guidelines`
   - *How they collaborate:* `next/dist/docs` ensures Next.js 16.4.6 App Router compliance; `vercel-react-best-practices` enforces Server Components by default, parallel data fetching, Suspense boundaries, and zero barrel-import bloat; `karpathy-guidelines` keeps the implementation surgical and minimal.
2. **UI Component & Design System Quartet:**
   - `shadcn` + `vercel-composition-patterns` + `ui-ux-pro-max` + `design-system`
   - *How they collaborate:* `design-system` structures CSS variables in `app/globals.css` (`@theme inline` for Tailwind v4); `shadcn` provides the accessible component primitives and strict styling rules; `vercel-composition-patterns` guides compound component APIs and React 19 ref/context handling; `ui-ux-pro-max` validates contrast ($\ge 4.5:1$), touch targets ($\ge 44\text{px}$), focus order, and RTL layout integrity.
3. **Documentation & Verification Pair:**
   - `node_modules/next/dist/docs/` + `context7-cli` (`npx.cmd ctx7@latest`)
   - *How they collaborate:* Local Next.js 16.4.6 docs are checked first for instant, exact version accuracy; `context7-cli` is used to query external library documentation (e.g., Tailwind v4, Radix/Base UI, Zod, React Hook Form).

---

## 5. Task-to-Skill Mapping

| Task Category | Primary Skill(s) / Source | Companion Skill(s) | Key Rules to Enforce |
|---------------|---------------------------|--------------------|----------------------|
| **Next.js Architecture, Routing, Layouts, Caching & Server Actions** | `AGENTS.md` (`node_modules/next/dist/docs/01-app`) | `vercel-react-best-practices`, `karpathy-guidelines` | Prefer Server Components; respect `cacheComponents: true` & `partialPrefetching: true` in `next.config.ts`; use typed `LayoutProps` / `PageProps`; authenticate Server Actions. |
| **React Performance, Data Fetching & Bundle Optimization** | `vercel-react-best-practices` | `karpathy-guidelines` | Avoid waterfalls (`Promise.all`); no barrel imports (`bundle-barrel-imports`); use `next/dynamic` for heavy client widgets; minimize RSC-to-Client serialization. |
| **Component Architecture & Reusable APIs** | `vercel-composition-patterns` | `shadcn`, `karpathy-guidelines` | No boolean prop proliferation; use explicit variants or compound components; no `forwardRef` in React 19; only abstract when reused. |
| **UI Components, Forms, Dialogs & Primitives** | `shadcn` | `vercel-composition-patterns`, `ui-ux-pro-max` | Check installed components first; use `FieldGroup` + `Field` for forms; use `flex gap-*` (never `space-y-*`); use `size-*`; use semantic color tokens; include `DialogTitle`/`SheetTitle`. |
| **Visual Design, RTL Layout, Typography (Cairo/Tajawal) & Accessibility** | `ui-ux-pro-max` | `shadcn`, `design-system`, `ui-styling` | Faithful adherence to Google Stitch designs; `<html lang="ar" dir="rtl">`; Cairo & Tajawal fonts; logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `inline-start`); $\ge 4.5:1$ contrast. |
| **Design Tokens & Tailwind v4 Theme Setup** | `design-system` | `shadcn`, `ui-styling` | Configure tokens in `app/globals.css` using Tailwind v4 `@theme inline`; map primitive → semantic tokens; support light/dark parity. |
| **Coding Discipline, Refactoring & Bug Fixing** | `karpathy-guidelines` | Relevant domain skill | State assumptions upfront; write minimum necessary code; make surgical changes only; define verifiable checks. |
| **Official Documentation Lookup** | `node_modules/next/dist/docs/` & `context7-cli` | `shadcn` (`npx shadcn@latest docs`) | Check local `node_modules/next/dist/docs/` for Next.js 16.4.6; use `npx.cmd ctx7@latest` for third-party libraries; use `npx.cmd shadcn@latest docs` for UI components. |

---

## 6. Mandatory Skill Usage Rules (Project Charter)

1. **Always inspect** the available skills in this registry before starting a new major task.
2. **Activate only** the skills relevant to the current task.
3. **Read** the specific skill's `SKILL.md` and relevant `rules/*.md` or `references/*.md` before implementation.
4. **Combine complementary skills** according to the Synergy Matrix above.
5. **Follow the most specific instruction** when multiple skills cover the same topic (see Section 3 Conflict Resolution Table).
6. **Never ignore** a skill's mandatory instructions or `AGENTS.md` rules.
7. **Never invent capabilities** for a skill that is not installed or an MCP server that is not connected.
8. **Do not install duplicate skills.**
9. **Do not modify or delete** installed skills without explicit user permission.
10. **Surface conflicts immediately:** If a new conflict arises between two skills or between a skill and a design requirement, explain the conflict and propose a resolution before making changes.
