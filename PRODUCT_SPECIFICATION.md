# Product Specification Summary — Dentora

- **Product Name:** Dentora (configurable via `NEXT_PUBLIC_APP_NAME` / `APP_NAME`)
- **Primary Market & Defaults:** Bosnia and Herzegovina (`bs` default language, `en` secondary; `BAM` default currency; `Europe/Sarajevo` default timezone)
- **Target Users:** Dental clinic owners, dentists, dental assistants, receptionists, clinic accountants, and SaaS platform administrators.

## Core Modules
1. **Operational Command Center (`/`)**: Real-time KPIs, financial snapshot, patient overview breakdown, today's schedule with direct status actions, next patient spotlight with authorized medical alert banner, chair/dentist utilization, and pending actions queue.
2. **Calendar & Appointments (`/calendar`)**: Multi-chair 15-min operatory board, doctor board, Week/Month/Agenda views, drag-and-drop rescheduling, overlap & working hours enforcement, blocked periods, inline new patient booking, and contextual appointment drawer.
3. **Patient Directory (`/patients`)**: Fast search, sorting, pagination, duplicate detection, archiving, and authorized CSV export.
4. **Patient EHR Workspace (`/patients/[id]`)**: Persistent header with 8 role-gated tabs (Overview, Medical History, Odontogram, Clinical History, Treatment Plans, Appointments, Documents, Billing).
5. **Practice Management & Admin (`/treatments`, `/billing`, `/documents`, `/reports`, `/team`, `/settings`, `/admin`)**: Clinic-wide trackers, private document previews/downloads, analytics charts, role permissions, chairs & services catalog, and zero-PHI multi-clinic SaaS provisioning.
