import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hasPermission } from "@/lib/auth/rbac";
import { validateAppointmentSlot } from "@/lib/scheduling/overlap";
import { recordAuditLog } from "@/lib/audit/logger";

const updateAppointmentSchema = z.object({
  dentistId: z.string().optional(),
  assistantId: z.string().nullable().optional(),
  chairId: z.string().optional(),
  serviceId: z.string().nullable().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  status: z
    .enum(["SCHEDULED", "CONFIRMED", "ARRIVED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"])
    .optional(),
  internalNote: z.string().max(1000).nullable().optional(),
  cancellationReason: z.string().max(500).nullable().optional(),
  reminderPreference: z.enum(["sms", "email", "none"]).optional(),
  allowOverride: z.boolean().optional(),
  overrideReason: z.string().max(500).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("appointments:read");
    const { id } = await context.params;

    const appointment = await prisma.appointment.findFirst({
      where: { id, clinicId: ctx.clinicId },
      include: {
        patient: {
          select: {
            id: true,
            patientNumber: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            dateOfBirth: true,
          },
        },
        dentist: { select: { id: true, fullName: true } },
        chair: { select: { id: true, name: true, color: true } },
        service: { select: { id: true, code: true, nameBs: true, nameEn: true, color: true } },
        statusHistory: { orderBy: { changedAt: "desc" } },
        encounter: { select: { id: true, status: true } },
      },
    });

    if (!appointment) {
      return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    }

    return NextResponse.json({ appointment });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("appointments:write");
    const { id } = await context.params;

    const existing = await prisma.appointment.findFirst({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    }

    const parsed = updateAppointmentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const nextStart = d.startTime ? new Date(d.startTime) : existing.startTime;
    const nextEnd = d.endTime ? new Date(d.endTime) : existing.endTime;
    const nextDentistId = d.dentistId ?? existing.dentistId;
    const nextChairId = d.chairId ?? existing.chairId;
    const nextStatus = d.status ?? existing.status;

    if (nextEnd <= nextStart) {
      return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
    }

    // Validate time/resource changes unless moving to CANCELLED or NO_SHOW
    const isTimeOrResourceChanged =
      nextStart.getTime() !== existing.startTime.getTime() ||
      nextEnd.getTime() !== existing.endTime.getTime() ||
      nextDentistId !== existing.dentistId ||
      nextChairId !== existing.chairId;

    if (
      isTimeOrResourceChanged &&
      nextStatus !== "CANCELLED" &&
      nextStatus !== "NO_SHOW"
    ) {
      const canOverride = hasPermission(ctx.clinicRole, "appointments:override", ctx.permissions);
      const slotCheck = await validateAppointmentSlot({
        clinicId: ctx.clinicId,
        dentistId: nextDentistId,
        chairId: nextChairId,
        startTime: nextStart,
        endTime: nextEnd,
        excludeAppointmentId: existing.id,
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
    }

    const durationMinutes = Math.max(5, Math.round((nextEnd.getTime() - nextStart.getTime()) / 60000));

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.appointment.update({
        where: { id: existing.id },
        data: {
          dentistId: nextDentistId,
          assistantId: d.assistantId !== undefined ? d.assistantId : existing.assistantId,
          chairId: nextChairId,
          serviceId: d.serviceId !== undefined ? d.serviceId : existing.serviceId,
          startTime: nextStart,
          endTime: nextEnd,
          durationMinutes,
          status: nextStatus,
          internalNote: d.internalNote !== undefined ? d.internalNote : existing.internalNote,
          cancellationReason:
            d.cancellationReason !== undefined ? d.cancellationReason : existing.cancellationReason,
          reminderPreference: d.reminderPreference ?? existing.reminderPreference,
          updatedById: ctx.userId,
        },
        include: {
          patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true, phone: true } },
          dentist: { select: { id: true, fullName: true } },
          chair: { select: { id: true, name: true, color: true } },
          service: { select: { id: true, nameBs: true, nameEn: true, color: true } },
        },
      });

      if (d.status && d.status !== existing.status) {
        await tx.appointmentStatusHistory.create({
          data: {
            clinicId: ctx.clinicId,
            appointmentId: existing.id,
            fromStatus: existing.status,
            toStatus: d.status,
            reason: d.cancellationReason ?? null,
            changedById: ctx.userId,
          },
        });
      }

      return row;
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "APPOINTMENT_UPDATE",
      resourceType: "Appointment",
      resourceId: existing.id,
      metadata: {
        fromStatus: existing.status,
        toStatus: updated.status,
        rescheduled: isTimeOrResourceChanged,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ appointment: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("appointments:write");
    const { id } = await context.params;

    const existing = await prisma.appointment.findFirst({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    }

    await prisma.appointment.update({
      where: { id: existing.id },
      data: {
        status: "CANCELLED",
        cancellationReason: existing.cancellationReason || "Cancelled by staff",
        updatedById: ctx.userId,
        statusHistory: {
          create: {
            clinicId: ctx.clinicId,
            fromStatus: existing.status,
            toStatus: "CANCELLED",
            changedById: ctx.userId,
          },
        },
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "APPOINTMENT_CANCEL",
      resourceType: "Appointment",
      resourceId: existing.id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
