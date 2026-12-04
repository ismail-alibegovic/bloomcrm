# Product Roadmap — Dentora

## P0 — Initial MVP Release (Completed in Current Codebase)
- Authentication, revocable DB sessions, multi-clinic membership switching
- Strict server-derived tenant isolation & 6-role RBAC + Platform Admin console
- Bdentist-inspired design system & collapsible application shell
- Operational Dashboard with database-derived metrics
- Multi-chair & doctor Calendar + FullCalendar Week/Month/Agenda views
- Patient Directory & 8-tab Patient EHR Workspace
- Structured Medical History with explicit `NOT_ASSESSED` states
- Interactive FDI Odontogram (`react-advanced-odontogram` v2.9.0) with strict isolation & versioned snapshots
- Clinical Visits, Draft/Finalized Notes & Append-Only Amendments
- Treatment Plans with integer BAM totals, calendar scheduling & printable view
- Configurable Service Catalog & Dental Chairs
- Audit logging & Bosnian (`bs`) / English (`en`) localization
- Synthetic Bosnian clinic demo seed + automated unit, integration, security & E2E tests

## P1 — Clinical & Billing Extensions (Included in Current MVP Codebase, Ready for Hardening)
- Private Document Uploads & Authenticated Previews/Downloads (requires ClamAV/malware daemon before live PHI)
- Internal Billing, Partial/Full Payments, Refunds/Adjustments & Printable Payment Statements
- 30-day Clinic Reports & Chair Utilization Charts
- Staff Management & Clinic Settings

## P2 — Post-MVP Commercial Release (Planned)
- Online patient booking & patient portal
- SMS / Email / WhatsApp appointment reminders
- Electronic consent signatures & dental laboratory workflow tracking
- Inventory management & multi-location consolidated reporting
- Automated Stripe / local SaaS subscription billing & fiscal printer integration
- Full periodontal charting surface exposure & TOTP/WebAuthn MFA
