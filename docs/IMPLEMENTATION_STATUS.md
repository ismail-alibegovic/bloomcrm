# Implementation Status — Dentora

This document strictly distinguishes implemented, tested, partially implemented, planned, and blocked items.

| Module / Capability | Status | Notes / Evidence |
|---|---|---|
| Repository Evaluation & ADR | **Implemented** | `docs/research/REPOSITORY_EVALUATION.md`, `ARCHITECTURE_DECISION.md`, `THIRD_PARTY_NOTICES.md` |
| PostgreSQL Multi-Tenant Schema & Migrations | **Implemented & Tested** | `prisma/schema.prisma`, `prisma/migrations/20261204082048_init` |
| Auth, DB Sessions & Rate Limiting | **Implemented & Tested** | `bcryptjs`, `jose` HS256 JWT, revocable `Session` table, IP rate limit |
| RBAC & Cross-Tenant Isolation | **Implemented & Tested** | 6 clinic roles + Platform Admin; verified via Vitest integration security tests |
| Bdentist Design System & `bs`/`en` i18n | **Implemented & Tested** | `globals.css`, `src/components/ui/*`, `bs.ts`, `en.ts`; verified in Playwright |
| Dashboard Command Center (`/`) | **Implemented & Tested** | Real Prisma/SQL KPIs, Recharts trends, today's schedule, next patient, pending actions |
| Calendar & Appointments (`/calendar`) | **Implemented & Tested** | Chair Board, Doctor Board, FullCalendar Week/Month/Agenda, Drawer, overlap validation |
| Patient Directory & Profile (`/patients`, `/patients/[id]`) | **Implemented & Tested** | Search, pagination, duplicate detection, CSV export, 8-tab workspace |
| Medical History (`Anamneza`) | **Implemented & Tested** | Explicit `NOT_ASSESSED`/`NONE_REPORTED`/`KNOWN` states + audit metadata |
| Interactive FDI Odontogram | **Implemented & Tested** | `DentoraOdontogramAdapter` wrapping MIT `react-advanced-odontogram` v2.9.0; zero `localStorage`; versioned revisions |
| Clinical Encounters & Immutable Notes | **Implemented & Tested** | Draft -> Finalize -> Append-only `ClinicalNoteAmendment` |
| Treatment Plans & Printable Estimate | **Implemented & Tested** | Integer BAM minor-unit totals, calendar scheduling, printable view (`/print`) |
| Private Document Storage | **Implemented & Tested** | Local filesystem private storage + magic-byte check + authorized download. **Partially implemented for prod:** malware/antivirus daemon & S3 adapter needed for serverless/prod |
| Billing, Payments & Statements | **Implemented & Tested** | Integer minor units, partial payments, adjustments, printable statement (non-fiscal demo) |
| Team, Settings & Platform Admin | **Implemented & Tested** | Staff CRUD, chairs/services catalog, zero-PHI `/admin` clinic provisioning |
| Docker Packaging & Deployment Docs | **Implemented** | `Dockerfile`, `docker-compose.yml`, `DEPLOYMENT.md`, `BACKUP_RESTORE.md` |
| Cloud / Live Preview Deployment | **Blocked (No Auth)** | Local production server verified; Vercel CLI & GitHub CLI not signed in / no cloud credentials configured |
| Legal / Fiscal / Dentist Clinical Review | **Planned (Pre-Pilot)** | Required before processing real patient data (`PRODUCTION_READINESS.md`) |
