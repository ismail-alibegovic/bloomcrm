# Threat Model — Dentora

| Threat ID | Threat / Attack Vector | Impact | Implemented Mitigation | Verification |
|---|---|---|---|---|
| TM-01 | **Cross-Tenant IDOR** (Clinic B staff requests Clinic A patient/odontogram/invoice/doc ID) | Critical PHI breach | Server-side `ctx.clinicId` enforced on every Prisma `where` clause; `switch-clinic` checks active membership | `tests/integration/security-and-workflows.test.ts` (Workflow G) |
| TM-02 | **Privilege Escalation / Horizontal Role Bypass** (Receptionist or Accountant reads medical history or odontogram) | Unauthorized PHI exposure | `requireTenantPermission(perm)` checked on every route handler; UI tabs also hidden | `tests/unit/rbac.test.ts` & Workflow F integration tests |
| TM-03 | **Odontogram Cross-Patient State Contamination** (shared module DOM state or `localStorage`) | Wrong clinical chart shown on another patient | `disablePersistence()`, `clearPersistedState()`, `resetMouth()`, keyed React mount | Playwright Workflow H & `localStorage` assertion |
| TM-04 | **Silent Alteration of Finalized Clinical Records** | Clinical/legal integrity loss | `FINALIZED` clinical notes reject `PATCH` (409); corrections require `ClinicalNoteAmendment` | Integration test Workflow C |
| TM-05 | **Malicious File Upload / Public Medical File Leak** | Stored XSS or unauthenticated PHI access | Files stored outside `public/`, magic-byte check, SVG blocked, `nosniff`, authorized stream | `tests/unit/private-storage.test.ts` & Workflow G |
| TM-06 | **Concurrent Double-Booking** | Operational chair/doctor collision | Server-side `validateAppointmentSlot()` checks dentist, chair, working hours, holidays, blocked time | Unit `scheduling.test.ts` & integration overlap 409 test |
| TM-07 | **Floating-Point Billing Drift** | Incorrect balances/invoices | All money stored & computed in integer minor units (`Int` feninga/cents) | `tests/unit/money.test.ts` & Workflow E |
| TM-08 | **Brute-Force Login / Session Hijack** | Account takeover | Sliding-window rate limit, `bcryptjs` cost 12, `HttpOnly` cookie, DB-backed revocable sessions | Login rate limiter + logout session revocation |
