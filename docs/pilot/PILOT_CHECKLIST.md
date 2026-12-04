# Pilot Readiness Checklist — Dentora MVP

## Technical & Functional Verification
- [x] Multi-tenant clinic isolation verified across API & database
- [x] Role-based access control (`OWNER`, `ADMIN`, `DENTIST`, `ASSISTANT`, `RECEPTIONIST`, `ACCOUNTANT`, `PLATFORM_ADMIN`) enforced
- [x] Operational dashboard reflecting real database aggregations
- [x] Multi-chair & doctor calendar with overlap/working-hours checks
- [x] Patient directory, duplicate detection, and 8-tab patient EHR workspace
- [x] Patient-isolated interactive FDI odontogram with immutable revisions
- [x] Draft/Finalized clinical notes with append-only amendments
- [x] Treatment planning with integer BAM totals & printable estimate
- [x] Internal billing, payments, adjustments & printable statement
- [x] Bosnian (`bs`) and English (`en`) localization

## Required Pilot Clinic Validation Before Real Patient Data
- [ ] Practicing dentist review of Bosnian clinical labels (`src/lib/i18n/dictionaries/bs.ts`) and medical anamnesis fields
- [ ] Legal review of ZZLP BiH / GDPR data processing agreements and patient consent forms
- [ ] Local hosting & encrypted backup drill on target infrastructure
- [ ] Antivirus/malware scanning daemon wired into private document upload pipeline
- [ ] MFA enabled for clinic owner, administrator, and platform admin accounts
- [ ] `NEXT_PUBLIC_DEMO_MODE="false"` verified and demo seed removed
