import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hasPermission } from "@/lib/auth/rbac";
import { validateAppointmentSlot } from "@/lib/scheduling/overlap";
import { recordAuditLog } from "@/lib/audit/logger";

const createAppointmentSchema = z.object({
  patientId: z.string().optional(),
  inlinePatient: z
    .object({
      firstName: z.string().min(1).max(100),
      lastName: z.string().min(1).max(100),
      phone: z.string().min(3).max(40),
      dateOfBirth: z.string().optional().nullable(),
      email: z.string().email().optional().nullable().or(z.literal("")),
    })
    .optional(),
  dentistId: z.string().min(1),
  assistantId: z.string().optional().nullable(),
  chairId: z.string().min(1),
  serviceId: z.string().optional().nullable(),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  status: z
    .enum(["SCHEDULED", "CONFIRMED", "ARRIVED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"])
    .optional(),
  internalNote: z.string().max(1000).optional().nullable(),
  reminderPreference: z.enum(["sms", "email", "none"]).optional(),
  allowOverride: z.boolean().optional(),
  overrideReason: z.string().max(500).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("appointments:read");
    const clinicId = ctx.clinicId;

    const startParam = req.nextUrl.searchParams.get("start");
    const endParam = req.nextUrl.searchParams.get("end");
    const dentistId = req.nextUrl.searchParams.get("dentistId");
    const chairId = req.nextUrl.searchParams.get("chairId");
    const status = req.nextUrl.searchParams.get("status");
    const serviceId = req.nextUrl.searchParams.get("serviceId");
    const q = req.nextUrl.searchParams.get("q")?.trim();

    const start = startParam ? new Date(startParam) : new Date(Date.now() - 7 * 86400_000);
    const end = endParam ? new Date(endParam) : new Date(Date.now() + 14 * 86400_000);

    const [appointments, blockedTimes] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          clinicId,
          startTime: { lt: end },
          endTime: { gt: start },
          ...(dentistId ? { dentistId } : {}),
          ...(chairId ? { chairId } : {}),
          ...(status ? { status: status as never } : {}),
          ...(serviceId ? { serviceId } : {}),
          ...(q
            ? {
                patient: {
                  OR: [
                    { firstName: { contains: q, mode: "insensitive" } },
                    { lastName: { contains: q, mode: "insensitive" } },
                    { patientNumber: { contains: q, mode: "insensitive" } },
                    { phone: { contains: q, mode: "insensitive" } },
                  ],
                },
              }
            : {}),
        },
        include: {
          patient: {
            select: {
              id: true,
              patientNumber: true,
              firstName: true,
              lastName: true,
              phone: true,
              dateOfBirth: true,
            },
          },
          dentist: { select: { id: true, fullName: true } },
          chair: { select: { id: true, name: true, color: true } },
          service: {
            select: {
              id: true,
              code: true,
              nameBs: true,
              nameEn: true,
              color: true,
              defaultDurationMinutes: true,
            },
          },
          encounter: { select: { id: true, status: true } },
        },
        orderBy: { startTime: "asc" },
      }),
      prisma.blockedTime.findMany({
        where: {
          clinicId,
          startTime: { lt: end },
          endTime: { gt: start },
        },
        orderBy: { startTime: "asc" },
      }),
    ]);

    return NextResponse.json({ appointments, blockedTimes });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("appointments:write");
    const clinicId = ctx.clinicId;

    const parsed = createAppointmentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid appointment data", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const startTime = new Date(d.startTime);
    const endTime = new Date(d.endTime);
    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || endTime <= startTime) {
      return NextResponse.json({ error: "Invalid start or end time" }, { status: 400 });
    }

    // Verify dentist & chair belong to this clinic
    const [dentistMembership, chair] = await Promise.all([
      prisma.clinicMembership.findFirst({
        where: { clinicId, userId: d.dentistId, isActive: true },
      }),
      prisma.dentalChair.findFirst({
        where: { id: d.chairId, clinicId, isActive: true },
      }),
    ]);

    if (!dentistMembership) {
      return NextResponse.json({ error: "Selected dentist does not belong to clinic" }, { status: 400 });
    }
    if (!chair) {
      return NextResponse.json({ error: "Selected dental chair not found in clinic" }, { status: 400 });
    }

    if (d.serviceId) {
      const svc = await prisma.service.findFirst({ where: { id: d.serviceId, clinicId } });
      if (!svc) {
        return NextResponse.json({ error: "Selected service not found in clinic" }, { status: 400 });
      }
    }

    const canOverride = hasPermission(ctx.clinicRole, "appointments:override", ctx.permissions);
    const slotCheck = await validateAppointmentSlot({
      clinicId,
      dentistId: d.dentistId,
      chairId: d.chairId,
      startTime,
      endTime,
      allowOverride: Boolean(d.allowOverride && canOverride),
      overrideReason: d.overrideReason,
    });

    if (!slotCheck.ok) {
      return NextResponse.json(
        {
          error: slotCheck.conflicts[0]?.message || "Scheduling conflict",
          code: "SCHEDULING_CONFLICT",
          conflicts: slotCheck.conflicts,
        },
        { status: 409 },
      );
    }

    const durationMinutes = Math.max(5, Math.round((endTime.getTime() - startTime.getTime()) / 60000));

    const created = await prisma.$transaction(async (tx) => {
      let resolvedPatientId = d.patientId;
      if (!resolvedPatientId && d.inlinePatient) {
        const count = await tx.patient.count({ where: { clinicId } });
        const patientNumber = `P-${String(1001 + count + Math.floor(Math.random() * 90))}`;
        const newPatient = await tx.patient.create({
          data: {
            clinicId,
            patientNumber,
            firstName: d.inlinePatient.firstName.trim(),
            lastName: d.inlinePatient.lastName.trim(),
            phone: d.inlinePatient.phone.trim(),
            email: d.inlinePatient.email ? d.inlinePatient.email.trim() : null,
            dateOfBirth: d.inlinePatient.dateOfBirth ? new Date(d.inlinePatient.dateOfBirth) : null,
            assignedDentistId: d.dentistId,
            medicalHistory: {
              create: {
                clinicId,
                updatedById: ctx.userId,
              },
            },
          },
        });
        resolvedPatientId = newPatient.id;
      }

      if (!resolvedPatientId) {
        throw new Error("MISSING_PATIENT");
      }

      const existingPatient = await tx.patient.findFirst({
        where: { id: resolvedPatientId, clinicId },
      });
      if (!existingPatient) {
        throw new Error("PATIENT_NOT_FOUND");
      }

      const appt = await tx.appointment.create({
        data: {
          clinicId,
          patientId: resolvedPatientId,
          dentistId: d.dentistId,
          assistantId: d.assistantId ?? null,
          chairId: d.chairId,
          serviceId: d.serviceId ?? null,
          startTime,
          endTime,
          durationMinutes,
          status: d.status ?? "SCHEDULED",
          internalNote: d.internalNote ?? null,
          reminderPreference: d.reminderPreference ?? "sms",
          overrideReason: d.allowOverride ? d.overrideReason ?? null : null,
          createdById: ctx.userId,
          updatedById: ctx.userId,
          statusHistory: {
            create: {
              clinicId,
              toStatus: d.status ?? "SCHEDULED",
              changedById: ctx.userId,
            },
          },
        },
        include: {
          patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true, phone: true } },
          dentist: { select: { id: true, fullName: true } },
          chair: { select: { id: true, name: true, color: true } },
          service: { select: { id: true, nameBs: true, nameEn: true, color: true } },
        },
      });

      return appt;
    });

    await recordAuditLog({
      clinicId,
      actorId: ctx.userId,
      action: "APPOINTMENT_CREATE",
      resourceType: "Appointment",
      resourceId: created.id,
      metadata: {
        status: created.status,
        dentistId: created.dentistId,
        chairId: created.chairId,
        startTime: created.startTime.toISOString(),
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ appointment: created }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "MISSING_PATIENT") {
      return NextResponse.json({ error: "Patient is required" }, { status: 400 });
    }
    if (err instanceof Error && err.message === "PATIENT_NOT_FOUND") {
      return NextResponse.json({ error: "Patient not found in clinic" }, { status: 404 });
    }
    return authErrorResponse(err);
  }
}
