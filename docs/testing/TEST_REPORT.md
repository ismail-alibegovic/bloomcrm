# Test & Quality Assurance Report — Dentora MVP

**Date:** 2026-12-04  
**Environment:** Local Node.js `v24.23.0`, PostgreSQL `17.12`, Next.js `15.5.29` production build (`http://127.0.0.1:3000`)

---

## 1. Static Analysis & Production Build
- **TypeScript (`npx tsc --noEmit`):** **PASSED** (0 errors)
- **ESLint (`npm run lint`):** **PASSED** (0 errors; 2 advisory `@next/next/no-img-element` warnings on private-stream image previews in `src/app/documents/page.tsx` and `src/app/patients/[id]/page.tsx`)
- **Production Build (`npm run build`):** **PASSED** (`prisma generate && next build`, compiled cleanly in 4.1s, 40/40 routes generated, standalone output ready)

---

## 2. Vitest Unit, Integration & Security Suite (`npm test`)
Executed after final application build against live server + PostgreSQL:
- **Test Files:** `6 passed (6)`
- **Total Tests:** `20 passed (20)` (Duration: `2.35s`)

### Unit Tests (`tests/unit/`, 13 tests)
- `money.test.ts` (5/5): Integer minor-unit line calculations, string-to-minor parsing (`"120.50"`, `"45,25"`), treatment plan totals excluding cancelled/declined items, invoice state transitions (`ISSUED`, `PARTIALLY_PAID`, `PAID`, refunds, `VOID`), `BAM` formatting.
- `scheduling.test.ts` (2/2): Interval overlap & adjacent slot detection; `Europe/Sarajevo` clinic working hours, closed Sundays, and holidays.
- `rbac.test.ts` (4/4): Role matrix verifying Receptionist & Accountant denial of clinical EHR/medical history/odontogram, Assistant denial of note finalization & team management, Dentist clinical permissions.
- `odontogram-snapshot.test.ts` (1/1): Snapshot schema validation, normalization, and summary extraction.
- `private-storage.test.ts` (1/1): Magic-byte verification for PNG/PDF and rejection of spoofed executables/SVG.

### Integration & Security Tests (`tests/integration/security-and-workflows.test.ts`, 7 tests)
- Unauthenticated access blocked (`401`) across `/api/patients`, `/api/appointments`, `/api/invoices`, `/api/admin/clinics`.
- **Workflows A & B:** Patient creation, duplicate detection, medical history update (`KNOWN` Penicillin allergy), appointment booking, `409` overlap rejection, rescheduling + confirmation.
- **Workflows C & H:** Clinical encounter start, assistant draft creation, `403` on assistant finalization, dentist finalization, `409` immutability enforcement on finalized note `PATCH`, append-only amendment creation, and patient-isolated odontogram revisions.
- **Workflows D & E:** Treatment plan creation with exact integer totals, item calendar scheduling, invoice generation, partial (`CASH`) and final (`CARD`) payments reducing balance to `0`.
- **Workflow F (RBAC):** Verified `403` enforcement for Receptionist, Accountant, and Platform Admin (`NO_ACTIVE_CLINIC`, zero PHI in `/api/admin/clinics`).
- **Workflow G (Cross-Tenant Isolation):** Clinic 2 owner (`marko.petrovic@vrbas.demo`) denied (`404`/`403`) across Clinic 1 patient, medical history, odontogram, clinical notes, appointments, treatment plans, invoices, private document downloads, and `switch-clinic`.
- **Audit Log Hygiene:** Verified audit log records created without leaking clinical note narrative text.

---

## 3. Playwright E2E & Visual QA (`npm run test:e2e`)
- **Test File:** `tests/e2e/dentora.spec.ts`
- **Result:** **1 passed (1)** (`6.0s`) using Chromium 159 headless
- **Verified End-to-End:**
  - Login quick-fill & auth redirect
  - Dashboard real database KPIs, Financial Snapshot Recharts bars, Today's Schedule
  - Bilingual `bs` <-> `en` language switching
  - Multi-chair Calendar Board, Appointment Detail Drawer, FullCalendar Week view
  - Patient Directory, Patient Profile persistent header, Medical History tab
  - **Workflow H (Odontogram Isolation):** Patient A revision save -> `localStorage` verified to contain **0** odontogram keys -> Patient B verified free of Patient A state -> Patient A reload verified intact
  - Treatment Plans, Billing, Team, and Settings screens
- **Responsive Visual QA Captures (`docs/qa/screenshots/`):**
  - Inspected at `1440x900`, `1280x800`, `1024x768`, `768x1024`, and `390x844`.
  - Visual bugs found & resolved during QA:
    1. Redesigned the workspace chrome and dashboard to match the Bdentist layout: floating top horizontal pill navigation (`AppShell.tsx`), `#F0F2F5` canvas, `24px` rounded white cards, `#0A66FF` electric cobalt CTAs & spotlight card, `#1E2024` charcoal active pill & date anchor, `#D9F99D` lime metrics, SVG completion gauge, 6-month Recharts Financial Snapshot with floating pill callout, Patients Overview 3-segment bar + 4 avatar strips, Upcoming Appointments horizontal time-ruler swimlane, and Today's Utilization donut rings.
    2. Fixed `react-advanced-odontogram/dist/style.css` global `.hidden { display: none !important; }` overriding Tailwind responsive `lg:flex`/`md:block`/`sm:inline` in `AppShell.tsx` (replaced with `max-lg:hidden`/`max-md:hidden`/`max-sm:hidden`).
    3. Disabled Recharts bar entry animation delay (`isAnimationActive={false}`) and spread seeded invoice dates across 6 months so all Financial Snapshot bars render reliably.
    4. Aligned Patients Overview segment labels (`whitespace-nowrap` / `truncate`) so all three labels remain single-line across desktop breakpoints.
    5. Moved toast position to `bottom-right` so mobile (`390px`) topbar controls remain unobstructed.

---

## 4. Dependency Vulnerability Audit (`npm audit --omit=dev`)
Executed `npm audit --omit=dev`:
- **Reported:** `7 vulnerabilities (1 moderate, 6 high)` in transitive/major-version packages (`deepmerge-ts`/`effect` via `@prisma/config` CLI, `postcss` via `next@15.5.x` requiring breaking Next 16 major upgrade, `zod` `<4.6.6` requiring breaking Zod v4 major upgrade).
- **Mitigation & Status:** No trivial non-breaking patch exists without major Next 16 / Zod 4 upgrades; `next` is pinned to latest 15.5.x LTS and all user input is bounded with explicit `.max(...)` lengths in Zod schemas. Tracked for post-MVP dependency upgrade window.
