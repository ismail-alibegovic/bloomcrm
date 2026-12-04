# Security Architecture — Dentora

**Classification:** Healthcare / Sensitive Personal & Clinical Data Platform  
**Status:** MVP Security Controls Implemented; External Legal & Clinical Review Required Before Live Patient Processing

---

## 1. Authentication & Session Lifecycle
- Passwords hashed with `bcryptjs` (cost factor 12).
- Sessions issue signed HS256 JWTs (`jose`) stored in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies (`dentora_session`).
- Every JWT maps to a persisted PostgreSQL `Session` row storing a SHA-256 `tokenHash`, `activeClinicId`, `expiresAt` (12h), and `revokedAt`.
- Logout (`POST /api/auth/logout`) immediately revokes the database session row and clears the cookie.
- Login endpoint (`POST /api/auth/login`) enforces sliding-window IP rate limiting (`25/min`).

---

## 2. Multi-Tenant Isolation
- Every tenant-owned table includes a non-null `clinicId` foreign key with composite indexes `[clinicId, ...]`.
- `requireTenantPermission()` (`src/lib/tenant/context.ts`) resolves `clinicId` **exclusively** from the authenticated server session + verified active `ClinicMembership` row (`isActive = true`, `clinic.status IN ('ACTIVE', 'TRIAL')`).
- Client-supplied `clinicId` query/body fields are never trusted.
- Switching clinics (`POST /api/auth/switch-clinic`) verifies an active `ClinicMembership` for the target clinic before updating `Session.activeClinicId`.
- Every API query, update, delete, CSV export, and file download explicitly filters by `clinicId: ctx.clinicId`.

---

## 3. Role-Based Access Control (`src/lib/auth/rbac.ts`)
- Six clinic roles: `OWNER`, `ADMIN`, `DENTIST`, `ASSISTANT`, `RECEPTIONIST`, `ACCOUNTANT`, plus `PLATFORM_ADMIN` (`isPlatformAdmin`).
- Least-privilege separation:
  - `RECEPTIONIST` cannot access `medical_history:*`, `odontogram:*`, `clinical_notes:*`, or `documents:*`.
  - `ACCOUNTANT` cannot access clinical EHR modules (`medical_history`, `odontogram`, `clinical_notes`, `documents`).
  - `ASSISTANT` cannot finalize clinical notes (`clinical_notes:finalize`) or manage team/settings.
  - `PLATFORM_ADMIN` accesses `/api/admin/*` aggregate metrics and clinic provisioning only — `NO_ACTIVE_CLINIC` blocks access to clinic PHI routes by default.

---

## 4. Clinical Record Integrity & Odontogram Isolation
- `ClinicalNote` transitions from `DRAFT` to `FINALIZED`. Finalized notes return HTTP `409 Conflict` on direct `PATCH`; corrections append immutable `ClinicalNoteAmendment` records.
- `Odontogram` stores immutable `OdontogramRevision` snapshots authored by authorized clinicians.
- `DentoraOdontogramAdapter` explicitly calls `disablePersistence()` and `clearPersistedState()`, keys React instances by `${clinicId}:${patientId}:${revisionId}`, and runs `resetMouth()` + `clearSelection()` on mount/unmount to eliminate cross-patient state contamination.

---

## 5. Private Document Storage & Transport Headers
- Patient documents are stored outside `public/` under `STORAGE_ROOT/<clinicId>/<uuid>.<ext>`.
- Uploads validate declared MIME type (`image/png`, `image/jpeg`, `image/webp`, `application/pdf`), verify binary magic bytes (`detectMimeByMagicBytes`), and enforce a 15 MB size limit.
- Downloads stream through authorized `GET /api/documents/[id]/download` with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.
- `next.config.ts` sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and Content-Security-Policy headers.

---

## 6. Audit Logging & Log Hygiene
- `AuditLog` captures authentication, clinic switches, patient views/updates/exports, medical history updates, odontogram revisions, clinical note creation/finalization/amendments, appointment changes, document uploads/access/archives, invoice/payment/adjustment events, team changes, and platform admin actions.
- Audit log metadata intentionally excludes clinical narrative text (chief complaint, findings, diagnoses).
