import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hasPermission } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

const createPatientSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  dateOfBirth: z.string().optional().nullable(),
  phone: z.string().min(3).max(50),
  email: z.string().email().optional().nullable().or(z.literal("")),
  address: z.string().max(250).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  preferredLanguage: z.enum(["bs", "en"]).optional(),
  emergencyContactName: z.string().max(150).optional().nullable(),
  emergencyContactPhone: z.string().max(50).optional().nullable(),
  assignedDentistId: z.string().optional().nullable(),
  communicationPrefs: z
    .object({
      sms: z.boolean(),
      email: z.boolean(),
      whatsapp: z.boolean(),
    })
    .optional(),
  administrativeNotes: z.string().max(1000).optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("patients:read");
    const clinicId = ctx.clinicId;

    const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
    const status = req.nextUrl.searchParams.get("status") || "ACTIVE";
    const dentistId = req.nextUrl.searchParams.get("dentistId");
    const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || "1"));
    const pageSize = Math.min(100, Math.max(5, Number(req.nextUrl.searchParams.get("pageSize") || "20")));
    const sort = req.nextUrl.searchParams.get("sort") || "lastName";
    const compact = req.nextUrl.searchParams.get("compact") === "1";

    const canSeeBilling = hasPermission(ctx.clinicRole, "billing:read", ctx.permissions);

    const where = {
      clinicId,
      ...(status === "ALL" ? {} : { status: status as never }),
      ...(dentistId ? { assignedDentistId: dentistId } : {}),
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: "insensitive" as const } },
              { lastName: { contains: q, mode: "insensitive" as const } },
              { patientNumber: { contains: q, mode: "insensitive" as const } },
              { phone: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const orderBy =
      sort === "createdAt"
        ? ({ createdAt: "desc" } as const)
        : sort === "patientNumber"
          ? ({ patientNumber: "asc" } as const)
          : ([{ lastName: "asc" }, { firstName: "asc" }] as const);

    if (compact) {
      const patients = await prisma.patient.findMany({
        where,
        select: {
          id: true,
          patientNumber: true,
          firstName: true,
          lastName: true,
          phone: true,
        },
        orderBy: orderBy as never,
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      return NextResponse.json({
        patients,
        pagination: {
          page,
          pageSize,
          total: patients.length,
          totalPages: 1,
        },
      });
    }

    const [total, patients] = await Promise.all([
      prisma.patient.count({ where }),
      prisma.patient.findMany({
        where,
        select: {
          id: true,
          patientNumber: true,
          firstName: true,
          lastName: true,
          dateOfBirth: true,
          phone: true,
          email: true,
          city: true,
          status: true,
          preferredLanguage: true,
          assignedDentist: { select: { id: true, fullName: true } },
        },
        orderBy: orderBy as never,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const patientIds = patients.map((p) => p.id);
    const nowDate = new Date();

    const [lastVisits, nextAppointments, invoiceBalances] = patientIds.length
      ? await Promise.all([
          prisma.appointment.groupBy({
            by: ["patientId"],
            where: {
              clinicId,
              patientId: { in: patientIds },
              status: "COMPLETED",
              startTime: { lte: nowDate },
            },
            _max: { startTime: true },
          }),
          prisma.appointment.groupBy({
            by: ["patientId"],
            where: {
              clinicId,
              patientId: { in: patientIds },
              startTime: { gte: nowDate },
              status: { notIn: ["CANCELLED", "NO_SHOW"] },
            },
            _min: { startTime: true },
          }),
          canSeeBilling
            ? prisma.invoice.groupBy({
                by: ["patientId"],
                where: {
                  clinicId,
                  patientId: { in: patientIds },
                  balanceMinor: { gt: 0 },
                  status: { not: "VOID" },
                },
                _sum: { balanceMinor: true },
              })
            : Promise.resolve([]),
        ])
      : [[], [], []];

    const lastVisitMap = new Map(lastVisits.map((r) => [r.patientId, r._max.startTime]));
    const nextApptMap = new Map(nextAppointments.map((r) => [r.patientId, r._min.startTime]));
    const balanceMap = new Map(
      invoiceBalances.map((r) => [r.patientId, r._sum.balanceMinor ?? 0]),
    );

    const mapped = patients.map((p) => ({
      id: p.id,
      patientNumber: p.patientNumber,
      firstName: p.firstName,
      lastName: p.lastName,
      dateOfBirth: p.dateOfBirth,
      phone: p.phone,
      email: p.email,
      city: p.city,
      status: p.status,
      preferredLanguage: p.preferredLanguage,
      assignedDentist: p.assignedDentist,
      lastVisitAt: lastVisitMap.get(p.id) ?? null,
      nextAppointmentAt: nextApptMap.get(p.id) ?? null,
      outstandingBalanceMinor: canSeeBilling ? (balanceMap.get(p.id) ?? 0) : null,
    }));

    return NextResponse.json({
      patients: mapped,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("patients:write");
    const clinicId = ctx.clinicId;

    const parsed = createPatientSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid patient data", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    if (d.assignedDentistId) {
      const member = await prisma.clinicMembership.findFirst({
        where: { clinicId, userId: d.assignedDentistId, isActive: true },
      });
      if (!member) {
        return NextResponse.json({ error: "Assigned dentist not found in clinic" }, { status: 400 });
      }
    }

    const patient = await prisma.$transaction(async (tx) => {
      const count = await tx.patient.count({ where: { clinicId } });
      let candidate = `P-${String(1001 + count)}`;
      const exists = await tx.patient.findUnique({
        where: { clinicId_patientNumber: { clinicId, patientNumber: candidate } },
      });
      if (exists) {
        candidate = `P-${Date.now().toString().slice(-6)}`;
      }

      return tx.patient.create({
        data: {
          clinicId,
          patientNumber: candidate,
          firstName: d.firstName.trim(),
          lastName: d.lastName.trim(),
          dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth) : null,
          phone: d.phone.trim(),
          email: d.email ? d.email.trim() : null,
          address: d.address ?? null,
          city: d.city ?? null,
          preferredLanguage: d.preferredLanguage ?? "bs",
          emergencyContactName: d.emergencyContactName ?? null,
          emergencyContactPhone: d.emergencyContactPhone ?? null,
          assignedDentistId: d.assignedDentistId || null,
          communicationPrefs: d.communicationPrefs ?? { sms: true, email: true, whatsapp: false },
          administrativeNotes: d.administrativeNotes ?? null,
          medicalHistory: {
            create: {
              clinicId,
              updatedById: ctx.userId,
            },
          },
        },
      });
    });

    await recordAuditLog({
      clinicId,
      actorId: ctx.userId,
      action: "PATIENT_CREATE",
      resourceType: "Patient",
      resourceId: patient.id,
      metadata: { patientNumber: patient.patientNumber },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ patient }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
