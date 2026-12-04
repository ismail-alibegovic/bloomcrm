# Dentora — Dental Practice Management SaaS

Dentora (configurable product name via `NEXT_PUBLIC_APP_NAME` / `APP_NAME`) is a multi-tenant, self-hostable Dental Practice Management & Electronic Dental Record (EHR) SaaS platform built with Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Prisma, and PostgreSQL.

## Key Capabilities (MVP)
- **Multi-Tenant Clinic Isolation:** Every clinic operates with strict server-derived `clinicId` isolation, role-based access control (`OWNER`, `ADMIN`, `DENTIST`, `ASSISTANT`, `RECEPTIONIST`, `ACCOUNTANT`), and a separate zero-PHI Platform Admin console (`/admin`).
- **Bdentist-Inspired Clinical UX:** Calm cobalt (`#1570EF`) & luminous neutral (`#F4F6F9`) design system across Dashboard, Calendar, Patient Directory, Patient Workspace, Billing, Reports, Team, and Settings.
- **Appointment Calendar:** Multi-chair Board (15-min drag-and-drop slots), Doctor Board, Week/Month/Agenda views (FullCalendar MIT), server-side overlap & working hours validation (`Europe/Sarajevo`), blocked time, and contextual slide-over drawer.
- **Electronic Dental Record & Odontogram:** Structured Anamnesis (`NOT_ASSESSED` / `NONE_REPORTED` / `KNOWN`), MIT `react-advanced-odontogram` v2.9.0 wrapped in a patient-isolated zero-`localStorage` adapter with immutable `OdontogramRevision` snapshots, draft/finalized clinical notes with append-only amendments, and private document storage.
- **Treatment Planning & Billing:** Integer minor-unit (`Int` feninga/cents) pricing in `BAM` (configurable), stage-based treatment plans with calendar scheduling, printable treatment plan estimates and payment statements.
- **Localization:** Bosnian (`bs`, default) and English (`en`).

---

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` and configure `DATABASE_URL` and `AUTH_SECRET`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run migrations and seed synthetic demo data:
   ```bash
   npx prisma migrate dev
   npm run db:seed
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000/login`.

### Synthetic Demo Accounts (Demo Mode Only)
Password for all demo accounts: `DentoraDemo2026!`

| Role | Clinic | Email |
|---|---|---|
| Owner / Dentist | Stomatološka ordinacija Osmijeh | `emina.hadzic@osmijeh.demo` |
| Dentist | Stomatološka ordinacija Osmijeh | `tarik.kovacevic@osmijeh.demo` |
| Dental Assistant | Stomatološka ordinacija Osmijeh | `amina.suljic@osmijeh.demo` |
| Receptionist | Stomatološka ordinacija Osmijeh | `selma.mujic@osmijeh.demo` |
| Accountant | Stomatološka ordinacija Osmijeh | `adnan.smajic@osmijeh.demo` |
| Owner (Isolation Tenant) | Dental Centar Vrbas | `marko.petrovic@vrbas.demo` |
| Platform Administrator | Platform (Zero PHI) | `admin@dentora.demo` |

---

## Documentation Index
- [Product Specification](PRODUCT_SPECIFICATION.md)
- [Third-Party Notices](THIRD_PARTY_NOTICES.md)
- [Repository Evaluation](docs/research/REPOSITORY_EVALUATION.md)
- [Architecture Decision Record](docs/research/ARCHITECTURE_DECISION.md)
- [Design System](docs/design/DESIGN_SYSTEM.md)
- [Security Architecture](docs/security/SECURITY_ARCHITECTURE.md)
- [Threat Model](docs/security/THREAT_MODEL.md)
- [Production Readiness](docs/security/PRODUCTION_READINESS.md)
- [Deployment Guide](docs/deployment/DEPLOYMENT.md)
- [Backup & Restore](docs/deployment/BACKUP_RESTORE.md)
- [Test Report](docs/testing/TEST_REPORT.md)
- [Pilot Checklist](docs/pilot/PILOT_CHECKLIST.md)
- [Roadmap](docs/ROADMAP.md)
- [Implementation Status](docs/IMPLEMENTATION_STATUS.md)
