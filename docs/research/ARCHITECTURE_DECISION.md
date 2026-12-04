# Architecture Decision Record — Dentora

**Status:** Accepted  
**Date:** 2026-12-04  
**Context:** Build a commercial, multi-tenant, self-hostable Dental Practice Management SaaS (**Dentora**, configurable brand name) targeting an initial MVP pilot in Bosnia and Herzegovina (`bs` default locale, `en` secondary, `BAM` default currency, `Europe/Sarajevo` default timezone).

---

## 1. Selected Foundation & Unified Architecture

Rather than adopting a Cloudflare-locked runtime (OpenDentist) or splitting frontend/backend across incompatible servers, Dentora adopts a **single unified full-stack Next.js 15 App Router + TypeScript + Tailwind CSS + Prisma + PostgreSQL** architecture, integrating MIT-licensed domain models and scheduling patterns from **Oradent** (`a48ba14d`) and **OpenDentist** (`94e92bcb`), plus MIT **React Advanced Odontogram** (`98b96cbc`, v2.9.0) and MIT **FullCalendar** v6.

### Core Stack
- **Framework:** Next.js 15 (App Router, `output: "standalone"` for Docker self-hosting & Vercel compatibility), React 19, TypeScript (strict).
- **Styling & Design System:** Tailwind CSS + Radix UI primitives + Lucide React + Recharts, implementing a cohesive **Bdentist-inspired** visual design system (`#F4F6F9` canvas, `#FFFFFF` surfaces, `#1570EF` cobalt primary, `#181A20` ink anchor, `Plus Jakarta Sans` + `Inter`).
- **Database & ORM:** PostgreSQL 17 + Prisma ORM (`@prisma/client`).
- **Authentication & Sessions:** Password hashing with `bcryptjs` (cost 12) + signed `HttpOnly; SameSite=Lax` JWT session cookies (`jose` HS256) backed by a database `Session` table for instant session revocation and clinic switching.
- **Odontogram:** `react-advanced-odontogram` v2.9.0 (MIT) wrapped in a strict `DentoraOdontogramAdapter` (`ssr: false`, zero `localStorage`, explicit reset + per-patient hydration + immutable `OdontogramRevision` history).
- **Calendar:** Custom MIT Chair & Doctor Resource Board (inspired by OpenDentist's operatory grid) paired with MIT `@fullcalendar/react` (`timegrid`, `daygrid`, `list`, `interaction`) for Week, Month, and Agenda views.
- **Testing:** Vitest (unit, integration, RBAC & cross-tenant security tests) + Playwright (E2E workflows A–H & responsive visual QA).

---

## 2. Key Architectural Decisions

### ADR-01: Multi-Tenant Isolation by Server-Derived `clinicId`
- Every tenant-owned table carries a non-null `clinicId` foreign key with composite indexes (`[clinicId, ...]`).
- `requireTenantPermission(permission)` resolves `clinicId` exclusively from the authenticated server session + verified active `ClinicMembership` row. Client-supplied `clinicId` parameters are never trusted.
- Every query, mutation, file download, and CSV export scopes strictly by `session.clinicId`.

### ADR-02: Integer Minor-Unit Monetary Arithmetic
- All prices, fees, discounts, invoice totals, and payments are stored in Postgres as `Int` minor units (e.g., `10000` = `100.00 BAM` in feninga/cents) to eliminate IEEE-754 floating-point rounding defects.

### ADR-03: Clinical Record Integrity & Explicit Unknown States
- `PatientMedicalHistory` models allergies, medications, conditions, surgical history, and dental history with explicit `AssessmentStatus` (`NOT_ASSESSED`, `NONE_REPORTED`, `KNOWN`) so unassessed fields are never misinterpreted as "no condition".
- `ClinicalNote` supports `DRAFT` and `FINALIZED` states. Finalized notes cannot be edited or deleted; corrections append immutable `ClinicalNoteAmendment` rows.
- `Odontogram` stores immutable `OdontogramRevision` snapshots authored by an authorized clinician with timestamps and optional encounter linkage.

### ADR-04: Private Document Storage
- Patient documents and medical images are stored outside `public/` in `STORAGE_ROOT` with UUID keys, MIME + magic-byte validation, size limits, and authorized streaming via `/api/documents/[id]/download` with `X-Content-Type-Options: nosniff`. No permanent public URLs are exposed.

### ADR-05: Localization (`bs` Default, `en` Secondary)
- Built-in dictionary-based i18n (`bs` & `en`) using authentic Bosnian clinical terminology (*Pregled*, *Termini*, *Pacijenti*, *Anamneza*, *Odontogram*, *Plan terapije*, *Naplata*, *Stomatološka stolica*).
