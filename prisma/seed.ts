import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { PrismaClient, ClinicRole, AssessmentStatus, AppointmentStatus, TreatmentPlanStatus, TreatmentItemStatus, InvoiceStatus, PaymentMethod, DocumentCategory } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { computeLineTotalMinor, computeTreatmentPlanTotals, computeInvoiceFinancials } from "../src/lib/money";

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || "DentoraDemo2026!";

const BOSNIAN_FIRST_NAMES_F = [
  "Amina", "Lejla", "Emina", "Selma", "Hana", "Nejra", "Amra", "Lamija",
  "Ajla", "Sara", "Melisa", "Merjem", "Esma", "Naida", "Adna", "Zejneb",
  "Belma", "Dina", "Jasmina", "Azra", "Edina", "Maja", "Ivana", "Marija",
];
const BOSNIAN_FIRST_NAMES_M = [
  "Tarik", "Amar", "Emir", "Haris", "Adnan", "Mirza", "Kenan", "Faris",
  "Daris", "Edin", "Senad", "Nermin", "Bakir", "Vedad", "Nedim", "Almir",
  "Damir", "Aldin", "Marko", "Luka", "Ivan", "Denis", "Samir", "Jasmin",
];
const BOSNIAN_LAST_NAMES = [
  "Hadžić", "Kovačević", "Begić", "Delić", "Suljić", "Hodžić", "Mujić",
  "Bašić", "Smajić", "Imamović", "Halilović", "Karić", "Spahić", "Avdić",
  "Čaušević", "Muminović", "Ramić", "Omerović", "Salihović", "Jašarević",
  "Petrović", "Marković", "Kraljević", "Babić", "Tomić", "Kovačević",
];
const BOSNIAN_CITIES = [
  "Sarajevo", "Sarajevo", "Sarajevo", "Ilidža", "Vogošća", "Zenica", "Tuzla", "Mostar",
];

function createMinimalPngBuffer(): Buffer {
  // Valid 1x1 transparent PNG
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
}

function createMinimalPdfBuffer(title: string): Buffer {
  const safeTitle = title.replace(/[^\x20-\x7E]/g, "");
  const body = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 400 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${44 + safeTitle.length} >> stream
BT /F1 12 Tf 30 100 Td (${safeTitle}) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000340 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
410
%%EOF`;
  return Buffer.from(body, "utf8");
}

function makeUtcDateAtSarajevoTime(dayOffset: number, hour: number, minute: number): Date {
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + dayOffset, hour - 1, minute, 0, 0));
  return base;
}

async function main() {
  const existing = await prisma.clinic.findUnique({ where: { slug: "osmijeh-sarajevo" } });
  if (existing) {
    console.log("Seed data already exists (osmijeh-sarajevo). Skipping duplicate seed.");
    return;
  }

  console.log("Seeding Dentora demo database...");
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  // ── 1. Platform Admin ────────────────────────────────────────────────
  await prisma.user.create({
    data: {
      email: "admin@dentora.demo",
      passwordHash,
      fullName: "Platform Administrator",
      preferredLocale: "en",
      isPlatformAdmin: true,
    },
  });

  // ── 2. Clinic 1: Stomatološka ordinacija Osmijeh (Sarajevo) ──────────
  const clinic1 = await prisma.clinic.create({
    data: {
      name: "Stomatološka ordinacija Osmijeh",
      slug: "osmijeh-sarajevo",
      address: "Zmaja od Bosne 44",
      city: "Sarajevo",
      phone: "+387 33 555 120",
      email: "info@osmijeh.demo",
      timezone: "Europe/Sarajevo",
      currency: "BAM",
      defaultLocale: "bs",
      documentHeader: "Stomatološka ordinacija Osmijeh · Zmaja od Bosne 44, Sarajevo",
      documentFooter: "Informativni dokument / predračun. Konačni plan zavisi od kliničkog nalaza.",
      status: "ACTIVE",
      subscription: {
        create: {
          plan: "PROFESSIONAL",
          status: "ACTIVE",
          maxSeats: 20,
          maxChairs: 8,
        },
      },
    },
  });

  const location1 = await prisma.clinicLocation.create({
    data: {
      clinicId: clinic1.id,
      name: "Centrala — Novo Sarajevo",
      address: "Zmaja od Bosne 44",
      phone: "+387 33 555 120",
      isPrimary: true,
    },
  });

  const chairDefs = [
    { name: "Stolica 1 — Plava", color: "#1570EF", sortOrder: 1 },
    { name: "Stolica 2 — Zelena", color: "#0D9488", sortOrder: 2 },
    { name: "Stolica 3 — Hirurgija", color: "#6366F1", sortOrder: 3 },
  ];
  const chairs = await Promise.all(
    chairDefs.map((c) =>
      prisma.dentalChair.create({
        data: {
          clinicId: clinic1.id,
          locationId: location1.id,
          name: c.name,
          color: c.color,
          sortOrder: c.sortOrder,
        },
      }),
    ),
  );

  // Staff for Clinic 1: 4 dentists, 2 assistants, 2 receptionists, 1 accountant
  const staffDefs: Array<{
    email: string;
    fullName: string;
    role: ClinicRole;
    title: string;
    specialty: string;
    color: string;
    isBookable: boolean;
  }> = [
    { email: "emina.hadzic@osmijeh.demo", fullName: "Dr. Emina Hadžić", role: "OWNER", title: "Dr. med. dent.", specialty: "Restaurativna stomatologija i endodoncija", color: "#1570EF", isBookable: true },
    { email: "tarik.kovacevic@osmijeh.demo", fullName: "Dr. Tarik Kovačević", role: "DENTIST", title: "Spec. oralne hirurgije", specialty: "Oralna hirurgija i implantologija", color: "#0D9488", isBookable: true },
    { email: "lejla.begic@osmijeh.demo", fullName: "Dr. Lejla Begić", role: "DENTIST", title: "Spec. ortodoncije", specialty: "Ortodoncija i estetska stomatologija", color: "#7C3AED", isBookable: true },
    { email: "amar.delic@osmijeh.demo", fullName: "Dr. Amar Delić", role: "DENTIST", title: "Dr. med. dent.", specialty: "Protetika i parodontologija", color: "#D97706", isBookable: true },
    { email: "amina.suljic@osmijeh.demo", fullName: "Amina Suljić", role: "ASSISTANT", title: "Stomatološka sestra", specialty: "Asistencija i sterilizacija", color: "#64748B", isBookable: false },
    { email: "nejra.hodzic@osmijeh.demo", fullName: "Nejra Hodžić", role: "ASSISTANT", title: "Stomatološka asistentica", specialty: "RTG i asistencija", color: "#64748B", isBookable: false },
    { email: "selma.mujic@osmijeh.demo", fullName: "Selma Mujić", role: "RECEPTIONIST", title: "Koordinator recepcije", specialty: "Prijem pacijenata", color: "#EC4899", isBookable: false },
    { email: "hana.basic@osmijeh.demo", fullName: "Hana Bašić", role: "RECEPTIONIST", title: "Recepcionist", specialty: "Zakazivanje termina", color: "#EC4899", isBookable: false },
    { email: "adnan.smajic@osmijeh.demo", fullName: "Adnan Smajić", role: "ACCOUNTANT", title: "Finansijski saradnik", specialty: "Fakturisanje i izvještaji", color: "#475569", isBookable: false },
  ];

  const createdStaff: Array<{ userId: string; role: ClinicRole; fullName: string }> = [];
  for (const s of staffDefs) {
    const user = await prisma.user.create({
      data: {
        email: s.email,
        passwordHash,
        fullName: s.fullName,
        preferredLocale: "bs",
      },
    });
    await prisma.clinicMembership.create({
      data: {
        clinicId: clinic1.id,
        userId: user.id,
        role: s.role,
      },
    });
    await prisma.staffProfile.create({
      data: {
        clinicId: clinic1.id,
        userId: user.id,
        title: s.title,
        specialty: s.specialty,
        color: s.color,
        isBookable: s.isBookable,
      },
    });
    createdStaff.push({ userId: user.id, role: s.role, fullName: s.fullName });
  }

  const dentists = createdStaff.filter((s) => s.role === "OWNER" || s.role === "DENTIST");
  const assistants = createdStaff.filter((s) => s.role === "ASSISTANT");
  const receptionist = createdStaff.find((s) => s.role === "RECEPTIONIST")!;

  // ── 3. Services Catalog (Illustrative BAM prices in minor units) ─────
  const serviceDefs = [
    { code: "KONS", nameBs: "Konsultacija i planiranje", nameEn: "Consultation & Planning", category: "Dijagnostika", duration: 30, price: 4000, color: "#1570EF" },
    { code: "PREG", nameBs: "Stomatološki pregled", nameEn: "Dental Examination", category: "Dijagnostika", duration: 30, price: 3500, color: "#0284C7" },
    { code: "CISC", nameBs: "Profesionalno čišćenje i poliranje", nameEn: "Professional Cleaning & Polishing", category: "Preventiva", duration: 45, price: 8000, color: "#0D9488" },
    { code: "PLOM-1", nameBs: "Kompozitni ispun (jedna površina)", nameEn: "Composite Filling (1 Surface)", category: "Restaurativa", duration: 45, price: 9000, color: "#2563EB" },
    { code: "PLOM-2", nameBs: "Kompozitni ispun (više površina)", nameEn: "Composite Filling (Multi-Surface)", category: "Restaurativa", duration: 60, price: 12000, color: "#1D4ED8" },
    { code: "ENDO-1", nameBs: "Endodontski tretman (jednokanalni)", nameEn: "Root Canal Treatment (Single Canal)", category: "Endodoncija", duration: 60, price: 18000, color: "#7C3AED" },
    { code: "ENDO-3", nameBs: "Endodontski tretman (višekanalni)", nameEn: "Root Canal Treatment (Multi-Canal)", category: "Endodoncija", duration: 90, price: 28000, color: "#6D28D9" },
    { code: "EKST", nameBs: "Jednostavna ekstrakcija zuba", nameEn: "Simple Tooth Extraction", category: "Hirurgija", duration: 30, price: 7000, color: "#DC2626" },
    { code: "KRUN-Z", nameBs: "Cirkon-keramička krunica", nameEn: "Zirconia Ceramic Crown", category: "Protetika", duration: 60, price: 55000, color: "#D97706" },
    { code: "IMPL-K", nameBs: "Implantološka konsultacija i CBCT plan", nameEn: "Implant Consultation & Planning", category: "Implantologija", duration: 45, price: 6000, color: "#0F766E" },
    { code: "ORTO-K", nameBs: "Ortodonska konsultacija", nameEn: "Orthodontic Consultation", category: "Ortodoncija", duration: 45, price: 5000, color: "#9333EA" },
    { code: "KONT", nameBs: "Kontrolni pregled", nameEn: "Follow-up Visit", category: "Dijagnostika", duration: 20, price: 2500, color: "#475569" },
  ];

  const services = await Promise.all(
    serviceDefs.map((sv, idx) =>
      prisma.service.create({
        data: {
          clinicId: clinic1.id,
          code: sv.code,
          nameBs: sv.nameBs,
          nameEn: sv.nameEn,
          category: sv.category,
          defaultDurationMinutes: sv.duration,
          defaultPriceMinor: sv.price,
          color: sv.color,
          internalDescription: "Ilustrativna demo cijena",
          sortOrder: idx + 1,
        },
      }),
    ),
  );

  // ── 4. 84 Synthetic Bosnian Patients + Medical Histories ─────────────
  const patients = [];
  for (let i = 1; i <= 84; i++) {
    const isFemale = i % 2 === 1;
    const firstName = isFemale
      ? BOSNIAN_FIRST_NAMES_F[(i - 1) % BOSNIAN_FIRST_NAMES_F.length]
      : BOSNIAN_FIRST_NAMES_M[(i - 1) % BOSNIAN_FIRST_NAMES_M.length];
    const lastName = BOSNIAN_LAST_NAMES[(i * 3) % BOSNIAN_LAST_NAMES.length];
    const year = 1958 + ((i * 7) % 48);
    const month = ((i * 5) % 12);
    const day = 1 + ((i * 3) % 27);
    const assignedDentist = dentists[i % dentists.length];
    const patientNumber = `OS-${String(1000 + i)}`;
    const city = BOSNIAN_CITIES[i % BOSNIAN_CITIES.length];

    const patient = await prisma.patient.create({
      data: {
        clinicId: clinic1.id,
        patientNumber,
        firstName,
        lastName,
        dateOfBirth: new Date(Date.UTC(year, month, day)),
        phone: `+387 61 ${String(100 + ((i * 17) % 899)).padStart(3, "0")} ${String(100 + ((i * 31) % 899)).padStart(3, "0")}`,
        email: `pacijent.${i}@demo.dentora.ba`,
        address: `Ulica ${BOSNIAN_LAST_NAMES[i % BOSNIAN_LAST_NAMES.length]} br. ${10 + i}`,
        city,
        preferredLanguage: i % 10 === 0 ? "en" : "bs",
        assignedDentistId: assignedDentist.userId,
        status: i > 80 ? "INACTIVE" : "ACTIVE",
        administrativeNotes: i % 5 === 0 ? "Preferira jutarnje termine." : null,
      },
    });

    const allergyAlert =
      i % 7 === 0 ? ["Penicilin"] : i % 13 === 0 ? ["Lidokain (oprez)", "Lateks"] : [];
    const medList =
      i % 6 === 0 ? ["Metformin 500mg"] : i % 9 === 0 ? ["Enalapril 10mg"] : [];
    const condList =
      i % 6 === 0 ? ["Dijabetes tip 2"] : i % 9 === 0 ? ["Hipertenzija"] : [];

    await prisma.patientMedicalHistory.create({
      data: {
        clinicId: clinic1.id,
        patientId: patient.id,
        allergiesStatus:
          i % 4 === 0
            ? AssessmentStatus.NOT_ASSESSED
            : allergyAlert.length > 0
              ? AssessmentStatus.KNOWN
              : AssessmentStatus.NONE_REPORTED,
        allergies: allergyAlert,
        medicationsStatus:
          i % 4 === 0
            ? AssessmentStatus.NOT_ASSESSED
            : medList.length > 0
              ? AssessmentStatus.KNOWN
              : AssessmentStatus.NONE_REPORTED,
        medications: medList,
        chronicConditionsStatus:
          i % 4 === 0
            ? AssessmentStatus.NOT_ASSESSED
            : condList.length > 0
              ? AssessmentStatus.KNOWN
              : AssessmentStatus.NONE_REPORTED,
        chronicConditions: condList,
        surgicalHistoryStatus: i % 4 === 0 ? AssessmentStatus.NOT_ASSESSED : AssessmentStatus.NONE_REPORTED,
        bleedingDisorder: i % 4 === 0 ? AssessmentStatus.NOT_ASSESSED : AssessmentStatus.NONE_REPORTED,
        smokingStatus: i % 5 === 0 ? "former" : i % 8 === 0 ? "current" : "never",
        pregnancyStatus: isFemale && i % 15 === 0 ? "not_pregnant" : "not_assessed",
        clinicalAlertBanner:
          allergyAlert.length > 0 ? `Alergija: ${allergyAlert.join(", ")}` : null,
        updatedById: assignedDentist.userId,
      },
    });

    patients.push(patient);
  }

  // ── 5. Odontogram Snapshots for First 22 Patients ────────────────────
  const sampleSnapshots = [
    {
      version: "2.20",
      globals: {},
      teeth: {
        "16": { toothSelection: "tooth-base", caries: ["caries-occlusal"], fillingSurfaceMaterials: { mesial: "composite" } },
        "26": { toothSelection: "tooth-base", restorationType: "crown", restorationMaterial: "zircon", toothSubstrate: "crownprep" },
        "36": { toothSelection: "implant", prosthesis: "crown" },
        "46": { toothSelection: "none" },
      },
    },
    {
      version: "2.20",
      globals: {},
      teeth: {
        "11": { toothSelection: "tooth-base", restorationType: "veneer", restorationMaterial: "emax" },
        "24": { toothSelection: "tooth-base", caries: ["caries-distal", "caries-occlusal"] },
        "47": { toothSelection: "tooth-base", fillingSurfaceMaterials: { occlusal: "amalgam" } },
      },
    },
    {
      version: "2.20",
      globals: {},
      teeth: {
        "14": { toothSelection: "tooth-base", pulpCondition: "rct" },
        "25": { toothSelection: "tooth-base", caries: ["caries-mesial"] },
        "38": { toothSelection: "none" },
        "48": { toothSelection: "none" },
      },
    },
  ];

  for (let i = 0; i < 22; i++) {
    const patient = patients[i];
    const dentist = dentists[i % dentists.length];
    const snap = sampleSnapshots[i % sampleSnapshots.length];
    const odon = await prisma.odontogram.create({
      data: {
        clinicId: clinic1.id,
        patientId: patient.id,
        numberingSystem: "FDI",
      },
    });
    const rev1 = await prisma.odontogramRevision.create({
      data: {
        clinicId: clinic1.id,
        patientId: patient.id,
        odontogramId: odon.id,
        revisionNumber: 1,
        numberingSystem: "FDI",
        snapshot: snap,
        clinicalContext: "Početni klinički status (sintetički demo)",
        authorId: dentist.userId,
      },
    });
    await prisma.odontogram.update({
      where: { id: odon.id },
      data: { currentRevisionId: rev1.id },
    });
  }

  // ── 6. Appointments (Past, Today across 3 chairs, Future 14 days) ────
  const appointments: Array<{ id: string; patientId: string; dentistId: string; serviceId: string; status: AppointmentStatus; startTime: Date }> = [];

  // Today's rich schedule across 3 chairs and 4 dentists
  const todaySlots: Array<{ chairIdx: number; dentistIdx: number; hour: number; min: number; duration: number; svcIdx: number; patientIdx: number; status: AppointmentStatus }> = [
    { chairIdx: 0, dentistIdx: 0, hour: 8, min: 30, duration: 45, svcIdx: 3, patientIdx: 0, status: "COMPLETED" },
    { chairIdx: 0, dentistIdx: 0, hour: 9, min: 30, duration: 60, svcIdx: 4, patientIdx: 1, status: "IN_PROGRESS" },
    { chairIdx: 0, dentistIdx: 0, hour: 11, min: 0, duration: 30, svcIdx: 0, patientIdx: 2, status: "ARRIVED" },
    { chairIdx: 0, dentistIdx: 0, hour: 12, min: 30, duration: 45, svcIdx: 2, patientIdx: 3, status: "CONFIRMED" },
    { chairIdx: 0, dentistIdx: 0, hour: 14, min: 0, duration: 60, svcIdx: 5, patientIdx: 4, status: "SCHEDULED" },
    { chairIdx: 0, dentistIdx: 0, hour: 15, min: 30, duration: 30, svcIdx: 11, patientIdx: 5, status: "SCHEDULED" },

    { chairIdx: 1, dentistIdx: 1, hour: 9, min: 0, duration: 45, svcIdx: 9, patientIdx: 6, status: "COMPLETED" },
    { chairIdx: 1, dentistIdx: 2, hour: 10, min: 0, duration: 45, svcIdx: 10, patientIdx: 7, status: "CONFIRMED" },
    { chairIdx: 1, dentistIdx: 2, hour: 11, min: 30, duration: 30, svcIdx: 1, patientIdx: 8, status: "SCHEDULED" },
    { chairIdx: 1, dentistIdx: 3, hour: 13, min: 30, duration: 60, svcIdx: 8, patientIdx: 9, status: "CONFIRMED" },
    { chairIdx: 1, dentistIdx: 3, hour: 15, min: 0, duration: 45, svcIdx: 2, patientIdx: 10, status: "SCHEDULED" },

    { chairIdx: 2, dentistIdx: 1, hour: 8, min: 30, duration: 30, svcIdx: 7, patientIdx: 11, status: "COMPLETED" },
    { chairIdx: 2, dentistIdx: 1, hour: 10, min: 30, duration: 90, svcIdx: 6, patientIdx: 12, status: "CONFIRMED" },
    { chairIdx: 2, dentistIdx: 3, hour: 14, min: 0, duration: 45, svcIdx: 3, patientIdx: 13, status: "SCHEDULED" },
  ];

  for (const slot of todaySlots) {
    const startTime = makeUtcDateAtSarajevoTime(0, slot.hour, slot.min);
    const endTime = new Date(startTime.getTime() + slot.duration * 60000);
    const svc = services[slot.svcIdx];
    const dentist = dentists[slot.dentistIdx];
    const chair = chairs[slot.chairIdx];
    const patient = patients[slot.patientIdx];

    const appt = await prisma.appointment.create({
      data: {
        clinicId: clinic1.id,
        patientId: patient.id,
        dentistId: dentist.userId,
        assistantId: assistants[slot.chairIdx % assistants.length].userId,
        locationId: location1.id,
        chairId: chair.id,
        serviceId: svc.id,
        startTime,
        endTime,
        durationMinutes: slot.duration,
        status: slot.status,
        internalNote: `Demo termin — ${svc.nameBs}`,
        createdById: receptionist.userId,
        updatedById: receptionist.userId,
        statusHistory: {
          create: {
            clinicId: clinic1.id,
            toStatus: slot.status,
            changedById: receptionist.userId,
          },
        },
      },
    });
    appointments.push({
      id: appt.id,
      patientId: patient.id,
      dentistId: dentist.userId,
      serviceId: svc.id,
      status: slot.status,
      startTime,
    });
  }

  // Historical appointments (-28 days to -1 day) and upcoming (+1 to +12 days)
  const pastStatuses: AppointmentStatus[] = ["COMPLETED", "COMPLETED", "COMPLETED", "CANCELLED", "NO_SHOW"];
  for (let d = -28; d <= 12; d++) {
    if (d === 0) continue;
    const countPerDay = d < 0 ? 3 : 4;
    for (let k = 0; k < countPerDay; k++) {
      const chair = chairs[k % chairs.length];
      const dentist = dentists[(Math.abs(d) + k) % dentists.length];
      const svc = services[(Math.abs(d) * 2 + k) % services.length];
      const patient = patients[(Math.abs(d) * 3 + k + 14) % patients.length];
      const hour = 9 + k * 2;
      const startTime = makeUtcDateAtSarajevoTime(d, hour, 0);
      const endTime = new Date(startTime.getTime() + svc.defaultDurationMinutes * 60000);
      const status: AppointmentStatus =
        d < 0
          ? pastStatuses[(Math.abs(d) + k) % pastStatuses.length]
          : k % 2 === 0
            ? "CONFIRMED"
            : "SCHEDULED";

      const appt = await prisma.appointment.create({
        data: {
          clinicId: clinic1.id,
          patientId: patient.id,
          dentistId: dentist.userId,
          locationId: location1.id,
          chairId: chair.id,
          serviceId: svc.id,
          startTime,
          endTime,
          durationMinutes: svc.defaultDurationMinutes,
          status,
          cancellationReason: status === "CANCELLED" ? "Pacijent otkazao telefonom" : null,
          createdById: receptionist.userId,
          statusHistory: {
            create: {
              clinicId: clinic1.id,
              toStatus: status,
              changedById: receptionist.userId,
            },
          },
        },
      });
      appointments.push({
        id: appt.id,
        patientId: patient.id,
        dentistId: dentist.userId,
        serviceId: svc.id,
        status,
        startTime,
      });
    }
  }

  // Add a sample BlockedTime (staff lunch / meeting tomorrow)
  await prisma.blockedTime.create({
    data: {
      clinicId: clinic1.id,
      title: "Timski klinički sastanak",
      reason: "Sedmični kolegij ordinacije",
      startTime: makeUtcDateAtSarajevoTime(1, 13, 0),
      endTime: makeUtcDateAtSarajevoTime(1, 14, 0),
      createdById: dentists[0].userId,
    },
  });

  // ── 7. Clinical Encounters & Notes (Draft + Finalized + Amendments) ──
  const completedAppts = appointments.filter((a) => a.status === "COMPLETED").slice(0, 26);
  for (let i = 0; i < completedAppts.length; i++) {
    const appt = completedAppts[i];
    const encounter = await prisma.clinicalEncounter.create({
      data: {
        clinicId: clinic1.id,
        patientId: appt.patientId,
        appointmentId: appt.id,
        dentistId: appt.dentistId,
        status: "COMPLETED",
        startedAt: appt.startTime,
        completedAt: new Date(appt.startTime.getTime() + 40 * 60000),
      },
    });
    const isDraft = i >= 22;
    const note = await prisma.clinicalNote.create({
      data: {
        clinicId: clinic1.id,
        patientId: appt.patientId,
        encounterId: encounter.id,
        authorId: appt.dentistId,
        visitDate: appt.startTime,
        status: isDraft ? "DRAFT" : "FINALIZED",
        chiefComplaint: "Kontrola i osjetljivost u gornjem desnom kvadrantu",
        clinicalFindings: "Zub 16: okluzalni karijes bez perkutorne osjetljivosti. Gingiva mirna.",
        assessment: "Caries dentini occlusalis d. 16",
        proceduresPerformed: "Lokalna infiltraciona anestezija, uklanjanje karijesa, kompozitni ispun.",
        treatmentPlanSummary: "Kontrola za 6 mjeseci i profesionalno čišćenje.",
        followUpRecommendation: "Izbjegavati tvrdu hranu 2 sata.",
        finalizedAt: isDraft ? null : new Date(appt.startTime.getTime() + 45 * 60000),
        finalizedById: isDraft ? null : appt.dentistId,
      },
    });
    if (!isDraft && i < 3) {
      await prisma.clinicalNoteAmendment.create({
        data: {
          clinicId: clinic1.id,
          clinicalNoteId: note.id,
          authorId: appt.dentistId,
          reason: "Dopuna zapisa o upotrijebljenom materijalu",
          amendmentText: "Korišten nanohibridni kompozit nijanse A2 sa selektivnim jetkanjem.",
        },
      });
    }
  }

  // ── 8. Treatment Plans & Items ───────────────────────────────────────
  for (let i = 0; i < 25; i++) {
    const patient = patients[i];
    const dentist = dentists[i % dentists.length];
    const svc1 = services[3 + (i % 5)];
    const svc2 = services[2];
    const item1Status: TreatmentItemStatus =
      i < 8 ? "COMPLETED" : i < 16 ? "ACCEPTED" : "PROPOSED";
    const item2Status: TreatmentItemStatus = i < 5 ? "COMPLETED" : "PROPOSED";

    const itemsData = [
      {
        clinicId: clinic1.id,
        patientId: patient.id,
        serviceId: svc1.id,
        procedureName: svc1.nameBs,
        toothFdi: String(14 + (i % 4)),
        surfaces: ["O", "M"],
        quantity: 1,
        unitPriceMinor: svc1.defaultPriceMinor,
        discountMinor: 0,
        totalMinor: computeLineTotalMinor(1, svc1.defaultPriceMinor, 0),
        estimatedDurationMinutes: svc1.defaultDurationMinutes,
        priority: 1,
        stage: 1,
        status: item1Status,
        assignedDentistId: dentist.userId,
        completedAt: item1Status === "COMPLETED" ? makeUtcDateAtSarajevoTime(-i - 1, 10, 0) : null,
        sortOrder: 1,
      },
      {
        clinicId: clinic1.id,
        patientId: patient.id,
        serviceId: svc2.id,
        procedureName: svc2.nameBs,
        toothFdi: null,
        surfaces: [],
        quantity: 1,
        unitPriceMinor: svc2.defaultPriceMinor,
        discountMinor: 0,
        totalMinor: computeLineTotalMinor(1, svc2.defaultPriceMinor, 0),
        estimatedDurationMinutes: svc2.defaultDurationMinutes,
        priority: 2,
        stage: 2,
        status: item2Status,
        assignedDentistId: dentist.userId,
        completedAt: item2Status === "COMPLETED" ? makeUtcDateAtSarajevoTime(-i - 2, 11, 0) : null,
        sortOrder: 2,
      },
    ];

    const totals = computeTreatmentPlanTotals(itemsData);
    const planStatus: TreatmentPlanStatus =
      i < 5 ? "COMPLETED" : i < 12 ? "IN_PROGRESS" : i < 18 ? "ACCEPTED" : "PROPOSED";

    await prisma.treatmentPlan.create({
      data: {
        clinicId: clinic1.id,
        patientId: patient.id,
        responsibleDentistId: dentist.userId,
        name: `Plan terapije #${i + 1}`,
        status: planStatus,
        notes: "Procijenjene vrijednosti su informativne i podložne kliničkoj procjeni.",
        ...totals,
        items: { create: itemsData },
      },
    });
  }

  // ── 9. Invoices & Payments (Integer Minor Units in BAM) ──────────────
  const methods: PaymentMethod[] = ["CASH", "CARD", "BANK_TRANSFER"];
  for (let i = 0; i < 32; i++) {
    const patient = patients[i % 30];
    const svc = services[(i * 2) % services.length];
    const svc2 = services[(i * 3 + 1) % services.length];
    const line1 = computeLineTotalMinor(1, svc.defaultPriceMinor, 0);
    const line2 = i % 2 === 0 ? computeLineTotalMinor(1, svc2.defaultPriceMinor, 0) : 0;
    const itemInputs = [
      {
        clinicId: clinic1.id,
        serviceId: svc.id,
        description: svc.nameBs,
        toothFdi: String(11 + (i % 7)),
        quantity: 1,
        unitPriceMinor: svc.defaultPriceMinor,
        discountMinor: 0,
        totalMinor: line1,
        sortOrder: 1,
      },
      ...(line2 > 0
        ? [
            {
              clinicId: clinic1.id,
              serviceId: svc2.id,
              description: svc2.nameBs,
              toothFdi: null,
              quantity: 1,
              unitPriceMinor: svc2.defaultPriceMinor,
              discountMinor: 0,
              totalMinor: line2,
              sortOrder: 2,
            },
          ]
        : []),
    ];

    const totalBeforePay = itemInputs.reduce((s, it) => s + it.totalMinor, 0);
    const isPaid = i < 20;
    const isPartial = i >= 20 && i < 26;
    const paidMinor = isPaid
      ? totalBeforePay
      : isPartial
        ? Math.floor(totalBeforePay / 2)
        : 0;
    const fin = computeInvoiceFinancials({
      items: itemInputs,
      paidMinor,
    });

    const issuedAt = makeUtcDateAtSarajevoTime(-(i * 5), 12, 0);
    const inv = await prisma.invoice.create({
      data: {
        clinicId: clinic1.id,
        patientId: patient.id,
        invoiceNumber: `INV-2026-${String(1001 + i)}`,
        status: fin.status as InvoiceStatus,
        currency: "BAM",
        subtotalMinor: fin.subtotalMinor,
        discountMinor: fin.discountMinor,
        totalMinor: fin.totalMinor,
        paidMinor: fin.paidMinor,
        balanceMinor: fin.balanceMinor,
        issuedAt,
        notes: "Interni obračunski dokument (demo).",
        items: { create: itemInputs },
      },
    });

    if (paidMinor > 0) {
      await prisma.payment.create({
        data: {
          clinicId: clinic1.id,
          invoiceId: inv.id,
          amountMinor: paidMinor,
          method: methods[i % methods.length],
          reference: `UPL-${202600 + i}`,
          paidAt: issuedAt,
          recordedById: receptionist.userId,
        },
      });
    }
  }

  // ── 10. Sample Private Non-Sensitive Documents ───────────────────────
  const storageRoot = path.resolve(process.cwd(), process.env.STORAGE_ROOT || "./storage");
  const clinic1Storage = path.join(storageRoot, clinic1.id);
  await fs.mkdir(clinic1Storage, { recursive: true });

  const sampleDocs: Array<{ title: string; category: DocumentCategory; ext: string; mime: string; patientIdx: number }> = [
    { title: "Demo ortopan (sintetički uzorak)", category: "XRAY", ext: "png", mime: "image/png", patientIdx: 0 },
    { title: "Pristanak za endodontski zahvat (obrazac)", category: "CONSENT_FORM", ext: "pdf", mime: "application/pdf", patientIdx: 0 },
    { title: "Intraoralna fotografija (demo uzorak)", category: "CLINICAL_PHOTO", ext: "png", mime: "image/png", patientIdx: 1 },
    { title: "Uputnica za CBCT snimanje (obrazac)", category: "REFERRAL", ext: "pdf", mime: "application/pdf", patientIdx: 2 },
    { title: "Plan terapije — potpisana kopija (demo)", category: "TREATMENT_PLAN", ext: "pdf", mime: "application/pdf", patientIdx: 3 },
    { title: "Eksterni laboratorijski nalaz (demo)", category: "EXTERNAL_MEDICAL", ext: "pdf", mime: "application/pdf", patientIdx: 4 },
  ];

  for (const d of sampleDocs) {
    const key = `${clinic1.id}/${crypto.randomUUID()}.${d.ext}`;
    const buf = d.ext === "png" ? createMinimalPngBuffer() : createMinimalPdfBuffer(d.title);
    await fs.writeFile(path.join(storageRoot, key), buf);
    await prisma.patientDocument.create({
      data: {
        clinicId: clinic1.id,
        patientId: patients[d.patientIdx].id,
        category: d.category,
        title: d.title,
        notes: "Sintetički demo dokument — bez stvarnih podataka pacijenata.",
        fileName: `${d.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${d.ext}`,
        mimeType: d.mime,
        fileSize: buf.length,
        storageKey: key,
        scanStatus: "CLEAN",
        uploadedById: dentists[0].userId,
      },
    });
  }

  // ── 11. Clinic 2: Dental Centar Vrbas (Banja Luka) — Isolation Tenant ─
  const clinic2 = await prisma.clinic.create({
    data: {
      name: "Dental Centar Vrbas",
      slug: "vrbas-banja-luka",
      address: "Kralja Petra I Karađorđevića 82",
      city: "Banja Luka",
      phone: "+387 51 444 210",
      email: "kontakt@vrbas.demo",
      timezone: "Europe/Sarajevo",
      currency: "BAM",
      defaultLocale: "bs",
      status: "ACTIVE",
      subscription: {
        create: {
          plan: "STARTER",
          status: "ACTIVE",
          maxSeats: 5,
          maxChairs: 3,
        },
      },
    },
  });

  const owner2 = await prisma.user.create({
    data: {
      email: "marko.petrovic@vrbas.demo",
      passwordHash,
      fullName: "Dr. Marko Petrović",
      preferredLocale: "bs",
    },
  });

  await prisma.clinicMembership.create({
    data: {
      clinicId: clinic2.id,
      userId: owner2.id,
      role: "OWNER",
    },
  });

  await prisma.staffProfile.create({
    data: {
      clinicId: clinic2.id,
      userId: owner2.id,
      title: "Dr. med. dent.",
      specialty: "Opšta stomatologija",
      color: "#0F766E",
      isBookable: true,
    },
  });

  const chair2 = await prisma.dentalChair.create({
    data: {
      clinicId: clinic2.id,
      name: "Ordinacija 1",
      color: "#0F766E",
      sortOrder: 1,
    },
  });

  const svc2Clinic = await prisma.service.create({
    data: {
      clinicId: clinic2.id,
      code: "PREG",
      nameBs: "Stomatološki pregled",
      nameEn: "Dental Examination",
      category: "Dijagnostika",
      defaultDurationMinutes: 30,
      defaultPriceMinor: 3500,
      color: "#0F766E",
    },
  });

  for (let i = 1; i <= 10; i++) {
    const p2 = await prisma.patient.create({
      data: {
        clinicId: clinic2.id,
        patientNumber: `VR-${2000 + i}`,
        firstName: BOSNIAN_FIRST_NAMES_M[(i + 5) % BOSNIAN_FIRST_NAMES_M.length],
        lastName: BOSNIAN_LAST_NAMES[(i + 8) % BOSNIAN_LAST_NAMES.length],
        dateOfBirth: new Date(Date.UTC(1980 + i, i % 12, 10 + i)),
        phone: `+387 65 200 ${String(100 + i)}`,
        city: "Banja Luka",
        assignedDentistId: owner2.id,
      },
    });
    await prisma.patientMedicalHistory.create({
      data: {
        clinicId: clinic2.id,
        patientId: p2.id,
        allergiesStatus: "NONE_REPORTED",
        medicationsStatus: "NONE_REPORTED",
        chronicConditionsStatus: "NONE_REPORTED",
        updatedById: owner2.id,
      },
    });
    if (i <= 3) {
      const start = makeUtcDateAtSarajevoTime(0, 9 + i, 0);
      await prisma.appointment.create({
        data: {
          clinicId: clinic2.id,
          patientId: p2.id,
          dentistId: owner2.id,
          chairId: chair2.id,
          serviceId: svc2Clinic.id,
          startTime: start,
          endTime: new Date(start.getTime() + 30 * 60000),
          durationMinutes: 30,
          status: "CONFIRMED",
          createdById: owner2.id,
        },
      });
    }
  }

  // Initial audit entry
  await prisma.auditLog.create({
    data: {
      clinicId: clinic1.id,
      actorId: dentists[0].userId,
      action: "SYSTEM_SEED",
      resourceType: "Clinic",
      resourceId: clinic1.id,
      metadata: { patients: 84, appointments: appointments.length },
    },
  });

  console.log("Dentora seed complete!");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
