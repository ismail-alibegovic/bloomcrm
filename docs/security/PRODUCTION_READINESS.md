# Production Readiness & Regulatory Checklist — Dentora

> [!CAUTION]
> Passing MVP technical and automated security tests does **NOT** authorize processing real patient data. Complete all legal, clinical, hosting, and infrastructure requirements below before live clinic onboarding.

---

## 1. Bosnia & Herzegovina Legal, Privacy & Clinical Requirements
- **Personal Data Protection (ZZLP BiH / GDPR alignment):** Obtain formal legal review of patient consent notices, data processing agreements (DPAs) between Dentora operator and each dental practice, data subject access/correction procedures, and breach notification SLAs.
- **Healthcare Record Retention:** Confirm minimum statutory retention periods for dental charts, clinical notes, X-rays, and consent forms across Federation of BiH, Republika Srpska, and Brčko District health regulations before enabling automated purge jobs.
- **Fiscalization & Accounting:** Dentora MVP provides internal payment statements and non-fiscal demo records only. Do **NOT** represent invoices as fiscal receipts until integrated with certified fiscal printers/services required by local tax authorities.
- **Hosting & Data Residency:** Confirm clinic approval of hosting region (EU/BiH dedicated VPS or managed cloud) and execute vendor DPAs.

---

## 2. Security & Infrastructure Hardening Required Pre-Launch
- [ ] Set `NEXT_PUBLIC_DEMO_MODE="false"` and remove all demo seed credentials before production boot.
- [ ] Generate cryptographically random `AUTH_SECRET` (`openssl rand -hex 32`) and unique strong `POSTGRES_PASSWORD`.
- [ ] Enforce TLS 1.2+/HTTPS via reverse proxy (Caddy/Nginx) with HSTS enabled.
- [ ] Enable PostgreSQL encryption at rest (disk/volume encryption) and automated encrypted off-site backups (`docs/deployment/BACKUP_RESTORE.md`).
- [ ] Enable PostgreSQL Row-Level Security (RLS) defense-in-depth policies if hosting multi-tenant Postgres with direct query roles.
- [ ] Integrate an antivirus/malware scanner (e.g., ClamAV daemon) into `src/lib/storage/private-storage.ts` before accepting real clinical document uploads (scan status pipeline is pre-modeled via `ScanStatus`: `PENDING`, `CLEAN`, `QUARANTINED`).
- [ ] Implement MFA (TOTP/WebAuthn) enforcement for `OWNER`, `ADMIN`, and `PLATFORM_ADMIN` accounts (`User.mfaEnabled` column is pre-modeled).
- [ ] Move rate limiting (`src/lib/security/rate-limit.ts`) to Redis if scaling horizontally across multiple web instances.
- [ ] Conduct practicing dentist review of Bosnian clinical terminology (`bs.ts`) and medical history questionnaire fields.
