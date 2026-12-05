import { describe, it, expect, beforeAll } from "vitest";
import { PrismaClient } from "@prisma/client";

const BASE_URL = process.env.INTEGRATION_BASE_URL || "http://127.0.0.1:3000";
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || "DentoraDemo2026!";

const prisma = new PrismaClient();

async function loginAs(email: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  expect(res.status).toBe(200);
  const rawSetCookie = res.headers.get("set-cookie") || "";
  const match = rawSetCookie.match(/dentora_session=([^;]+)/);
  expect(match?.[1]).toBeTruthy();
  return `dentora_session=${match![1]}`;
}

async function api(
  path: string,
  cookie?: string,
  init: RequestInit = {},
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<{ status: number; json: Record<string, any> | null }> {
  const headers = new Headers(init.headers || {});
  if (cookie) headers.set("cookie", cookie);
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let json: Record<string, any> | null = null;
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    json = await res.json();
  }
  return { status: res.status, json };
}

describe("Dentora Integration, Workflows A-H & Security Isolation", () => {
  let ownerCookie = "";
  let dentistCookie = "";
  let receptionistCookie = "";
  let accountantCookie = "";
  let assistantCookie = "";
  let clinic2Cookie = "";
  let platformAdminCookie = "";

  let clinic1ChairId = "";
  let clinic1DentistId = "";
  let clinic1ServiceId = "";
  let clinic1DocId = "";

  let createdPatientAId = "";
  let createdPatientBId = "";
  let createdApptId = "";
  let createdNoteId = "";
  let createdPlanId = "";
  let createdPlanItemId = "";
  let createdInvoiceId = "";
  // Unique future week per test run so repeated runs against a seeded DB never collide on slots
  const runWeekOffsetDays = 35 + (Math.floor(Date.now() / 1000) % 150) * 7;

  beforeAll(async () => {
    const health = await fetch(`${BASE_URL}/api/health`);
    expect(health.status).toBe(200);

    ownerCookie = await loginAs("haris.efovic@bloomdent.ba");
    dentistCookie = await loginAs("tarik.kovacevic@bloomdent.ba");
    receptionistCookie = await loginAs("selma.mujic@bloomdent.ba");
    accountantCookie = await loginAs("adnan.smajic@bloomdent.ba");
    assistantCookie = await loginAs("amina.suljic@bloomdent.ba");
    clinic2Cookie = await loginAs("marko.petrovic@vrbas.demo");
    platformAdminCookie = await loginAs("admin@dentora.demo");

    const settings = await api("/api/settings/clinic", ownerCookie);
    expect(settings.status).toBe(200);
    clinic1ChairId = settings.json!.chairs[0].id;
    clinic1DentistId = settings.json!.dentists[0].id;
    clinic1ServiceId = settings.json!.services[0].id;

    const docs = await api("/api/documents", ownerCookie);
    expect(docs.status).toBe(200);
    clinic1DocId = docs.json!.documents[0].id;
  });

  it("blocks unauthenticated requests with 401", async () => {
    expect((await api("/api/patients")).status).toBe(401);
    expect((await api("/api/appointments")).status).toBe(401);
    expect((await api("/api/invoices")).status).toBe(401);
    expect((await api("/api/admin/clinics")).status).toBe(401);
  });

  it("Workflow A & B: creates patients, checks duplicates, creates & reschedules appointment, rejects overlap", async () => {
    const pA = await api("/api/patients", ownerCookie, {
      method: "POST",
      body: JSON.stringify({
        firstName: "Amina",
        lastName: "Testović",
        phone: "+387 61 999 111",
        assignedDentistId: clinic1DentistId,
      }),
    });
    expect(pA.status).toBe(201);
    createdPatientAId = pA.json!.patient.id;

    const pB = await api("/api/patients", ownerCookie, {
      method: "POST",
      body: JSON.stringify({
        firstName: "Berin",
        lastName: "Testović",
        phone: "+387 61 999 222",
        assignedDentistId: clinic1DentistId,
      }),
    });
    expect(pB.status).toBe(201);
    createdPatientBId = pB.json!.patient.id;

    // Duplicate check
    const dup = await api("/api/patients/check-duplicate", ownerCookie, {
      method: "POST",
      body: JSON.stringify({ firstName: "Amina", lastName: "Testović" }),
    });
    expect(dup.status).toBe(200);
    expect(dup.json!.duplicates.length).toBeGreaterThanOrEqual(1);

    // Update medical history
    const mh = await api(`/api/patients/${createdPatientAId}/medical-history`, dentistCookie, {
      method: "PUT",
      body: JSON.stringify({
        allergiesStatus: "KNOWN",
        allergies: ["Penicilin"],
        medicationsStatus: "NONE_REPORTED",
        medications: [],
        chronicConditionsStatus: "NONE_REPORTED",
        chronicConditions: [],
        surgicalHistoryStatus: "NONE_REPORTED",
        bleedingDisorder: "NONE_REPORTED",
        smokingStatus: "never",
        pregnancyStatus: "not_pregnant",
        clinicalAlertBanner: "Alergija: Penicilin",
      }),
    });
    expect(mh.status).toBe(200);
    expect(mh.json!.medicalHistory.allergies).toEqual(["Penicilin"]);

    // Find an unused Monday weeks out at 09:00 UTC (10:00 Sarajevo)
    const now = new Date();
    const daysUntilMon = ((8 - now.getUTCDay()) % 7) || 7;
    const mon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilMon + runWeekOffsetDays, 9, 0, 0));
    const monEnd = new Date(mon.getTime() + 30 * 60000);

    const appt = await api("/api/appointments", receptionistCookie, {
      method: "POST",
      body: JSON.stringify({
        patientId: createdPatientAId,
        dentistId: clinic1DentistId,
        chairId: clinic1ChairId,
        serviceId: clinic1ServiceId,
        startTime: mon.toISOString(),
        endTime: monEnd.toISOString(),
      }),
    });
    expect(appt.status).toBe(201);
    createdApptId = appt.json!.appointment.id;

    // Overlapping appointment must fail with 409
    const overlap = await api("/api/appointments", receptionistCookie, {
      method: "POST",
      body: JSON.stringify({
        patientId: createdPatientBId,
        dentistId: clinic1DentistId,
        chairId: clinic1ChairId,
        startTime: new Date(mon.getTime() + 15 * 60000).toISOString(),
        endTime: new Date(mon.getTime() + 45 * 60000).toISOString(),
      }),
    });
    expect(overlap.status).toBe(409);

    // Reschedule +1 hour and confirm
    const resched = await api(`/api/appointments/${createdApptId}`, receptionistCookie, {
      method: "PATCH",
      body: JSON.stringify({
        status: "CONFIRMED",
        startTime: new Date(mon.getTime() + 60 * 60000).toISOString(),
        endTime: new Date(mon.getTime() + 90 * 60000).toISOString(),
      }),
    });
    expect(resched.status).toBe(200);
    expect(resched.json!.appointment.status).toBe("CONFIRMED");
  });

  it("Workflow C & H: clinical encounter, immutable finalized note + amendment, and patient-isolated odontograms", async () => {
    const enc = await api("/api/encounters", dentistCookie, {
      method: "POST",
      body: JSON.stringify({
        patientId: createdPatientAId,
        appointmentId: createdApptId,
      }),
    });
    expect(enc.status).toBe(201);

    // Draft note -> assistant cannot finalize -> dentist finalizes -> immutable on PATCH -> amendment succeeds
    const draft = await api(`/api/patients/${createdPatientAId}/clinical-notes`, assistantCookie, {
      method: "POST",
      body: JSON.stringify({
        encounterId: enc.json!.encounter.id,
        status: "DRAFT",
        chiefComplaint: "Bol zuba 16",
        clinicalFindings: "Duboki karijes",
      }),
    });
    expect(draft.status).toBe(201);
    createdNoteId = draft.json!.note.id;

    const assistantFinalize = await api(`/api/clinical-notes/${createdNoteId}/finalize`, assistantCookie, {
      method: "POST",
    });
    expect(assistantFinalize.status).toBe(403);

    const finalized = await api(`/api/clinical-notes/${createdNoteId}/finalize`, dentistCookie, {
      method: "POST",
    });
    expect(finalized.status).toBe(200);
    expect(finalized.json!.note.status).toBe("FINALIZED");

    const mutateFinalized = await api(`/api/clinical-notes/${createdNoteId}`, dentistCookie, {
      method: "PATCH",
      body: JSON.stringify({ clinicalFindings: "Tampered" }),
    });
    expect(mutateFinalized.status).toBe(409);

    const amend = await api(`/api/clinical-notes/${createdNoteId}/amendments`, dentistCookie, {
      method: "POST",
      body: JSON.stringify({
        reason: "Dodatni nalaz",
        amendmentText: "Urađen RTG snimak.",
      }),
    });
    expect(amend.status).toBe(201);

    // Odontogram isolation (Workflow H)
    const saveA = await api(`/api/patients/${createdPatientAId}/odontogram`, dentistCookie, {
      method: "POST",
      body: JSON.stringify({
        numberingSystem: "FDI",
        snapshot: { version: "2.20", globals: {}, teeth: { "16": { toothSelection: "tooth-base", caries: ["caries-occlusal"] } } },
        clinicalContext: "Patient A revision",
      }),
    });
    expect(saveA.status).toBe(201);

    const saveB = await api(`/api/patients/${createdPatientBId}/odontogram`, dentistCookie, {
      method: "POST",
      body: JSON.stringify({
        numberingSystem: "FDI",
        snapshot: { version: "2.20", globals: {}, teeth: { "36": { toothSelection: "implant" } } },
        clinicalContext: "Patient B revision",
      }),
    });
    expect(saveB.status).toBe(201);

    const getA = await api(`/api/patients/${createdPatientAId}/odontogram`, dentistCookie);
    const getB = await api(`/api/patients/${createdPatientBId}/odontogram`, dentistCookie);
    expect(getA.json!.odontogram.snapshot.teeth["16"]).toBeDefined();
    expect(getA.json!.odontogram.snapshot.teeth["36"]).toBeUndefined();
    expect(getB.json!.odontogram.snapshot.teeth["36"]).toBeDefined();
    expect(getB.json!.odontogram.snapshot.teeth["16"]).toBeUndefined();
  });

  it("Workflow D & E: treatment plan totals, calendar scheduling, invoice & partial/full BAM payments", async () => {
    const plan = await api("/api/treatment-plans", dentistCookie, {
      method: "POST",
      body: JSON.stringify({
        patientId: createdPatientAId,
        name: "Test Terapija",
        items: [
          {
            serviceId: clinic1ServiceId,
            procedureName: "Kompozitni ispun",
            toothFdi: "16",
            quantity: 1,
            unitPriceMinor: 12000,
            discountMinor: 2000,
          },
        ],
      }),
    });
    expect(plan.status).toBe(201);
    expect(plan.json!.treatmentPlan.estimatedTotalMinor).toBe(10000);
    createdPlanId = plan.json!.treatmentPlan.id;
    createdPlanItemId = plan.json!.treatmentPlan.items[0].id;

    // Schedule treatment item on an unused Tuesday weeks out
    const now = new Date();
    const daysUntilTue = ((9 - now.getUTCDay()) % 7) || 7;
    const tue = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilTue + runWeekOffsetDays, 10, 0, 0));

    const sched = await api(`/api/treatment-items/${createdPlanItemId}/schedule`, receptionistCookie, {
      method: "POST",
      body: JSON.stringify({
        dentistId: clinic1DentistId,
        chairId: clinic1ChairId,
        startTime: tue.toISOString(),
      }),
    });
    expect(sched.status).toBe(201);

    // Billing workflow E
    const inv = await api("/api/invoices", receptionistCookie, {
      method: "POST",
      body: JSON.stringify({
        patientId: createdPatientAId,
        items: [
          {
            treatmentItemId: createdPlanItemId,
            description: "Kompozitni ispun",
            quantity: 1,
            unitPriceMinor: 10000,
          },
        ],
      }),
    });
    expect(inv.status).toBe(201);
    createdInvoiceId = inv.json!.invoice.id;
    expect(inv.json!.invoice.balanceMinor).toBe(10000);

    const p1 = await api(`/api/invoices/${createdInvoiceId}/payments`, receptionistCookie, {
      method: "POST",
      body: JSON.stringify({ amountMinor: 4000, method: "CASH" }),
    });
    expect(p1.status).toBe(201);
    expect(p1.json!.invoice.status).toBe("PARTIALLY_PAID");
    expect(p1.json!.invoice.balanceMinor).toBe(6000);

    const p2 = await api(`/api/invoices/${createdInvoiceId}/payments`, accountantCookie, {
      method: "POST",
      body: JSON.stringify({ amountMinor: 6000, method: "CARD" }),
    });
    expect(p2.status).toBe(201);
    expect(p2.json!.invoice.status).toBe("PAID");
    expect(p2.json!.invoice.balanceMinor).toBe(0);
  });

  it("Workflow F: enforces strict RBAC permissions across roles", async () => {
    // Receptionist denied medical history, odontogram, clinical notes, documents
    expect((await api(`/api/patients/${createdPatientAId}/medical-history`, receptionistCookie)).status).toBe(403);
    expect((await api(`/api/patients/${createdPatientAId}/odontogram`, receptionistCookie)).status).toBe(403);
    expect((await api(`/api/patients/${createdPatientAId}/clinical-notes`, receptionistCookie)).status).toBe(403);
    expect((await api(`/api/documents`, receptionistCookie)).status).toBe(403);

    // Accountant denied medical history, odontogram, clinical notes, documents
    expect((await api(`/api/patients/${createdPatientAId}/medical-history`, accountantCookie)).status).toBe(403);
    expect((await api(`/api/patients/${createdPatientAId}/odontogram`, accountantCookie)).status).toBe(403);
    expect((await api(`/api/documents`, accountantCookie)).status).toBe(403);
    expect((await api(`/api/invoices`, accountantCookie)).status).toBe(200);

    // Platform Admin denied patient PHI routes, allowed /api/admin/clinics
    expect((await api(`/api/patients`, platformAdminCookie)).status).toBe(403);
    const adminClinics = await api(`/api/admin/clinics`, platformAdminCookie);
    expect(adminClinics.status).toBe(200);
    expect(JSON.stringify(adminClinics.json)).not.toContain("Testović");
  });

  it("Workflow G: prevents ALL cross-tenant access from Clinic 2 to Clinic 1", async () => {
    expect(createdPatientAId).toBeTruthy();
    expect(createdApptId).toBeTruthy();
    expect(createdPlanId).toBeTruthy();
    expect(createdInvoiceId).toBeTruthy();
    expect(clinic1DocId).toBeTruthy();

    expect((await api(`/api/patients/${createdPatientAId}`, clinic2Cookie)).status).toBe(404);
    expect((await api(`/api/patients/${createdPatientAId}/medical-history`, clinic2Cookie)).status).toBe(404);
    expect((await api(`/api/patients/${createdPatientAId}/odontogram`, clinic2Cookie)).status).toBe(404);
    expect((await api(`/api/patients/${createdPatientAId}/clinical-notes`, clinic2Cookie)).status).toBe(404);
    expect((await api(`/api/appointments/${createdApptId}`, clinic2Cookie)).status).toBe(404);
    expect((await api(`/api/treatment-plans/${createdPlanId}`, clinic2Cookie)).status).toBe(404);
    expect((await api(`/api/invoices/${createdInvoiceId}`, clinic2Cookie)).status).toBe(404);
    expect((await api(`/api/documents/${clinic1DocId}/download`, clinic2Cookie)).status).toBe(404);

    // Verify Clinic 2 cannot switch to Clinic 1
    const clinic1 = await prisma.clinic.findUnique({ where: { slug: "bloomdent-sarajevo" } });
    const switchAttempt = await api("/api/auth/switch-clinic", clinic2Cookie, {
      method: "POST",
      body: JSON.stringify({ clinicId: clinic1!.id }),
    });
    expect(switchAttempt.status).toBe(403);
  });

  it("records audit logs without leaking clinical narrative", async () => {
    const logs = await prisma.auditLog.findMany({
      where: { resourceId: createdNoteId },
    });
    expect(logs.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(logs)).not.toContain("Duboki karijes");
  });
});
