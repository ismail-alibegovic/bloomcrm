import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const createEncounterSchema = z.object({
  patientId: z.string().min(1),
  appointmentId: z.string().optional().nullable(),
  dentistId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("clinical_notes:write");
    const parsed = createEncounterSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "patientId is required" }, { status: 400 });
    }

    const d = parsed.data;
    const patient = await prisma.patient.findFirst({
      where: { id: d.patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    if (d.appointmentId) {
      const existingByAppt = await prisma.clinicalEncounter.findFirst({
        where: { appointmentId: d.appointmentId, clinicId: ctx.clinicId },
      });
      if (existingByAppt) {
        return NextResponse.json({ encounter: existingByAppt });
      }
      const appt = await prisma.appointment.findFirst({
        where: { id: d.appointmentId, clinicId: ctx.clinicId },
      });
      if (!appt) {
        return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
      }
      await prisma.appointment.update({
        where: { id: appt.id },
        data: {
          status: "IN_PROGRESS",
          updatedById: ctx.userId,
          statusHistory: {
            create: {
              clinicId: ctx.clinicId,
              fromStatus: appt.status,
              toStatus: "IN_PROGRESS",
              changedById: ctx.userId,
            },
          },
        },
      });
    }

    const encounter = await prisma.clinicalEncounter.create({
      data: {
        clinicId: ctx.clinicId,
        patientId: d.patientId,
        appointmentId: d.appointmentId ?? null,
        dentistId: d.dentistId ?? ctx.userId,
        status: "OPEN",
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "ENCOUNTER_START",
      resourceType: "ClinicalEncounter",
      resourceId: encounter.id,
      metadata: { patientId: d.patientId, appointmentId: d.appointmentId ?? null },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ encounter }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
