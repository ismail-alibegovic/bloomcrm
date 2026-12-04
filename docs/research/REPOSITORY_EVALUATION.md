# Repository Evaluation Report — Dentora

**Date:** 2026-12-04  
**Evaluator:** Principal Software Architect / Engineering Team  
**Mandatory Licensing Gate:** Only repositories with explicit permissive commercial open-source licenses (MIT, Apache-2.0, BSD) may be adopted for code or architecture reuse. Repositories lacking an explicit license or carrying non-commercial/source-available restrictions (e.g., BSL 1.1) are disqualified from code reuse.

---

## 1. Scoring Rubric

| Criterion | Weight | Description |
|---|---:|---|
| Commercial licensing | 20% | **Mandatory Gate.** Explicit MIT / Apache-2.0 / BSD required. |
| Existing functionality | 25% | Patients, multi-chair agenda, charting, treatment plans, billing. |
| Architecture & maintainability | 15% | Type safety, testability, Next.js/Postgres portability, modularity. |
| Security & tenant isolation | 15% | Auth, RBAC, multi-tenant isolation, audit trail, private storage. |
| Estimated adaptation effort | 15% | Effort to reach multi-tenant SaaS MVP with Bdentist UX & `bs`/`en` i18n. |
| UI customization potential | 10% | Ease of applying custom Bdentist-inspired design tokens & layout. |

---

## 2. Primary Dental Platform Candidates

### 2.1 `clawnify/OpenDentist`
- **Repository URL:** https://github.com/clawnify/OpenDentist
- **Evaluated Commit SHA:** `94e92bcbd53bbc87ae650daeddd00a8a98eb2c75`
- **License:** MIT (`LICENSE`, Copyright (c) 2026 Clawnify) — **PASS**
- **Stack:** React 19 + Vite + Tailwind CSS v4 + Radix/shadcn + Hono + Cloudflare Workers + Cloudflare D1 (SQLite) + `react-odontogram`
- **Working Features:** Multi-room operatory agenda (15-min slots), patients list/profile, tooth chart conditions, treatment plan items, clinical notes, invoices, waiting list, recall list (`appointments_to_make`), lab cases, settings.
- **Missing Features:** Multi-tenancy (`clinicId` isolation), authentication/sessions, RBAC, PostgreSQL support, versioned odontogram revisions, clinical note finalization/amendments, document uploads with private storage, `bs`/`en` i18n, dashboard analytics, platform admin.
- **Dependency Limitations:** Tightly coupled to Cloudflare Workers + D1 (`@clawnify/app`, `@clawnify/db`, `wrangler`), making direct self-hosted Docker/PostgreSQL deployment non-native without rewriting the server layer.
- **Local Execution Result:** Cloned and inspected source (`src/server/schema.sql`, `src/server/index.ts`, `src/client/*`); clean domain schema and UX concepts, though tied to Cloudflare D1.
- **Security Concerns:** No built-in authentication, RBAC, tenant isolation, or audit logging in upstream.
- **Weighted Score:**
  - Commercial licensing (20%): 10/10 = 2.00
  - Existing functionality (25%): 7/10 = 1.75
  - Architecture & maintainability (15%): 6/10 = 0.90
  - Security & tenant isolation (15%): 2/10 = 0.30
  - Estimated adaptation effort (15%): 6/10 = 0.90
  - UI customization potential (10%): 8/10 = 0.80
  - **Total:** **6.65 / 10**
- **Recommendation:** Adopt MIT domain concepts (operatory/chair board structure, recall/waitlist workflows, schema structure) and attribute in `THIRD_PARTY_NOTICES.md`, rather than locking Dentora to Cloudflare D1.

### 2.2 `Dentax-Cloud/DentaFlow`
- **Repository URL:** https://github.com/Dentax-Cloud/DentaFlow
- **Evaluated Commit SHA:** `a0ba106dd8e8c92e4401c74e241564682b36d973`
- **License:** `Private — All rights reserved.` (No OSI-approved `LICENSE` file) — **FAIL (MANDATORY GATE)**
- **Stack:** Next.js 15 App Router, Prisma, PostgreSQL, Vitest, Stripe, UploadThing, Pusher, OpenAI.
- **Working/Observed Architecture:** Multi-tenant `tenantId` scoping, RBAC, Next.js App Router feature modules, auth stubs in progress.
- **Dependency Limitations:** Commercial/cloud couplings (UploadThing, Pusher, Stripe, OpenAI).
- **Security Concerns & Licensing Block:** Because `README.md` explicitly states `Private — All rights reserved.` and no open-source license is granted, copying code is strictly prohibited.
- **Weighted Score:** **DISQUALIFIED** at mandatory licensing gate (Commercial licensing = 0/10).
- **Recommendation:** **Do not copy any code.** Use strictly as a high-level industry pattern reference (as authorized by specification section 2.2).

### 2.3 `MukundaKatta/Oradent`
- **Repository URL:** https://github.com/MukundaKatta/Oradent
- **Evaluated Commit SHA:** `a48ba14d94513d8bc13aa065a90f5ffec41d78f2`
- **License:** MIT (`LICENSE`, Copyright (c) 2026 Mukunda Rao Katta) — **PASS**
- **Stack:** TypeScript monorepo (`packages/server`: Express + Prisma + PostgreSQL + Redis + Socket.io; `packages/web`: Next.js 14 + Tailwind + React Query + FullCalendar MIT + Recharts).
- **Working Features:** Comprehensive PostgreSQL/Prisma schema (`Practice`, `Provider`, `Chair`, `Patient`, `MedicalHistory`, `ToothCondition`, `PerioReading`, `Appointment`, `TreatmentPlan`, `TreatmentPlanItem`, `ClinicalNote`, `DentalImage`, `FeeScheduleItem`, `Invoice`, `Payment`, `AuditLog`), JWT auth + RBAC middleware, overlap conflict checking, audit log middleware, Vitest unit tests.
- **Missing Features:** Single-tenant by design (`Practice` exists, but no multi-clinic switcher, platform admin, or strict multi-tenant composite isolation on all child tables), no `bs`/`en` localization, no structured `OdontogramRevision` history or `ClinicalNoteAmendment`, no `NOT_ASSESSED` explicit medical history states, split Express+Next.js deployment rather than unified Next.js App Router full-stack.
- **Dependency Limitations:** Requires Redis + separate Express server alongside Next.js; uses `Float` for monetary values in Prisma schema instead of integer minor units.
- **Security Concerns:** Needs explicit `clinicId` enforcement on every query, integer money math, and note finalization immutability.
- **Weighted Score:**
  - Commercial licensing (20%): 10/10 = 2.00
  - Existing functionality (25%): 8.5/10 = 2.13
  - Architecture & maintainability (15%): 8/10 = 1.20
  - Security & tenant isolation (15%): 6/10 = 0.90
  - Estimated adaptation effort (15%): 8/10 = 1.20
  - UI customization potential (10%): 8/10 = 0.80
  - **Total:** **8.23 / 10**
- **Recommendation:** **Strongest MIT backend/domain foundation.** Adapt Oradent's MIT PostgreSQL/Prisma domain model and appointment conflict/audit patterns into a unified Next.js 15 App Router + Prisma + PostgreSQL application with full multi-tenant `clinicId` isolation, integer minor-unit money, and Bdentist-inspired UI.

### 2.4 `N4D3RR/openclinic-fe`
- **Repository URL:** https://github.com/N4D3RR/openclinic-fe
- **Evaluated Commit SHA:** `ce2288d97b0ab2bcddae122cc9b696a16a4c5a6f`
- **License:** No `LICENSE` file present — **FAIL (MANDATORY GATE)**
- **Stack:** React 19 + Vite + Bootstrap 5 + FullCalendar + `react-odontogram` + Recharts.
- **Recommendation:** **Do not copy code** due to missing license; inspected for workflow reference only.

### 2.5 Additional Repositories Reviewed
- `tonuraydemir/dental-clinic-management-system`: Next.js + TypeScript + Tailwind; **no `LICENSE` file** — **FAIL**.
- `dentalpin/dentalpin`: Python-based; **BSL 1.1 license** explicitly forbids offering as a commercial SaaS — **FAIL**.
- `Cojekt/LibreDental`: Apache-2.0 desktop-first local SQLite app; unsuitable for multi-tenant web SaaS architecture without major rewrite.

---

## 3. Odontogram Library Evaluation

### 3.1 `ZoliQua/React-Advanced-Odontogram` (`react-advanced-odontogram@^2.9.0`)
- **Repository URL:** https://github.com/ZoliQua/React-Advanced-Odontogram
- **Evaluated Commit SHA:** `98b96cbcda6f54c6473660e9c76ddfd5d42bb706`
- **License:** MIT (`LICENSE`, Copyright (c) Zoltan Dul) — **PASS**
- **Capabilities:** FDI, Universal, Palmer numbering; permanent/mixed/primary dentition; surface-level caries & restorations; crowns, bridges, implants, endodontics, extractions, fractures; separate `Status` and `Plan` modes; clinical notes; JSON `exportStatus`/`importStatus`; HL7 FHIR R4 export; SVG/PNG/PDF export; `readOnly` mode; composable surfaces (`OdontogramProvider`, `OdontogramChartSurface`, `ToothInfoSurface`, `ToothControlsSurface`); CSS-variable `themeConfig` (`--odon-*`).
- **Critical Architecture / Isolation Findings:**
  - `src/odontogram.ts` maintains module-level DOM/engine state wired to `#toothGrid`, and `src/persistence.ts` provides opt-in `localStorage` persistence (`enablePersistence`) which is disabled by default.
  - Strictly client-side (requires `next/dynamic(..., { ssr: false })` in Next.js App Router).
  - Supports 14 languages (not `bs` natively, so Dentora wraps and localizes surrounding controls/headers/actions in `bs`/`en`).
- **Mitigation Strategy:** Wrap behind `DentoraOdontogramAdapter` with `key={`${clinicId}:${patientId}:${revisionId}`}`, never call `enablePersistence()`, explicitly call `disablePersistence()` and `clearPersistedState()`, execute `resetMouth()` before `importStatus(snapshot)` on mount and `resetMouth()` + `clearSelection()` on unmount to guarantee zero cross-patient state leakage.
- **Recommendation:** **SELECTED** (`react-advanced-odontogram@^2.9.0`).

### 3.2 `biomathcode/react-odontogram`
- **License:** MIT. Simpler tooth-level selector without surface-level caries/restoration layers, Status vs Plan separation, or FHIR export.
- **Recommendation:** Rejected in favor of `React-Advanced-Odontogram`.

---

## 4. Calendar Library Evaluation

| Library | License | Resource/Chair Scheduling | Maintenance & React 19 | Decision |
|---|---|---|---|---|
| **FullCalendar Core + DayGrid + TimeGrid + List + Interaction** | **MIT** | Premium `@fullcalendar/resource-*` requires paid commercial license (excluded). | Active, mature drag/resize/drop | **SELECTED (MIT packages only)** for Week/Month/Agenda views |
| **Custom Dentora Chair/Doctor Resource Board** | **MIT (Original + OpenDentist reference)** | Native 15-min operatory/chair & dentist column board with drag-and-drop & slot click | Tailored to Bdentist UI & dental clinic workflows | **SELECTED** for Day Chair Board & Doctor Board |
| **React Big Calendar** | MIT | Basic `resources` prop; dated styling, weak drag/resize ergonomics | Slower modernization | Rejected |
| **Schedule-X** | MIT | Good standard views; less mature multi-resource drag/drop customization | Younger ecosystem | Rejected |
