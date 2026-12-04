import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { validateAppointmentSlot } from "@/lib/scheduling/overlap";
import { recordAuditLog } from "@/lib/audit/logger";

const scheduleSchema = z.object({
  dentistId: z.string().min(1),
  chairId: z.string().min(1),
  startTime: z.string().min(1),
  durationMinutes: z.number().int().min(10).max(480).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ itemId: string }> },
) {
  try {
    const ctx = await requireTenantPermission("appointments:write");
    const { itemId } = await context.params;

    const item = await prisma.treatmentItem.findFirst({
      where: { id: itemId, clinicId: ctx.clinicId },
    });
    if (!item) {
      return NextResponse.json({ error: "Treatment item not found" }, { status: 404 });
    }

    const parsed = scheduleSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid schedule payload" }, { status: 400 });
    }

    const duration = parsed.data.durationMinutes ?? item.estimatedDurationMinutes;
    const startTime = new Date(parsed.data.startTime);
    const endTime = new Date(startTime.getTime() + duration * 60000);

    const slotCheck = await validateAppointmentSlot({
      clinicId: ctx.clinicId,
      dentistId: parsed.data.dentistId,
      chairId: parsed.data.chairId,
      startTime,
      endTime,
    });

    if (!slotCheck.ok) {
      return NextResponse.json(
        { error: slotCheck.conflicts[0]?.message || "Scheduling conflict", conflicts: slotCheck.conflicts },
        { status: 409 },
      );
    }

    const appointment = await prisma.$transaction(async (tx) => {
      const appt = await tx.appointment.create({
        data: {
          clinicId: ctx.clinicId,
          patientId: item.patientId,
          dentistId: parsed.data.dentistId,
          chairId: parsed.data.chairId,
          serviceId: item.serviceId,
          startTime,
          endTime,
          durationMinutes: duration,
          status: "SCHEDULED",
          internalNote: item.toothFdi
            ? `${item.procedureName} (Zub ${item.toothFdi})`
            : item.procedureName,
          createdById: ctx.userId,
          updatedById: ctx.userId,
          statusHistory: {
            create: {
              clinicId: ctx.clinicId,
              toStatus: "SCHEDULED",
              changedById: ctx.userId,
            },
          },
        },
      });

      await tx.treatmentItem.update({
        where: { id: item.id },
        data: {
          status: "SCHEDULED",
          linkedAppointmentId: appt.id,
        },
      });

      return appt;
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "TREATMENT_ITEM_SCHEDULE",
      resourceType: "Appointment",
      resourceId: appointment.id,
      metadata: { treatmentItemId: item.id, patientId: item.patientId },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
