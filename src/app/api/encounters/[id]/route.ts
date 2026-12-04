import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const updateEncounterSchema = z.object({
  status: z.enum(["OPEN", "COMPLETED", "CANCELLED"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("clinical_notes:write");
    const { id } = await context.params;

    const existing = await prisma.clinicalEncounter.findFirst({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Encounter not found" }, { status: 404 });
    }

    const parsed = updateEncounterSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid encounter status" }, { status: 400 });
    }

    const encounter = await prisma.$transaction(async (tx) => {
      const updated = await tx.clinicalEncounter.update({
        where: { id: existing.id },
        data: {
          status: parsed.data.status,
          completedAt: parsed.data.status === "COMPLETED" ? new Date() : null,
        },
      });

      if (parsed.data.status === "COMPLETED" && existing.appointmentId) {
        await tx.appointment.updateMany({
          where: { id: existing.appointmentId, clinicId: ctx.clinicId },
          data: { status: "COMPLETED", updatedById: ctx.userId },
        });
        await tx.appointmentStatusHistory.create({
          data: {
            clinicId: ctx.clinicId,
            appointmentId: existing.appointmentId,
            toStatus: "COMPLETED",
            changedById: ctx.userId,
          },
        });
      }

      return updated;
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "ENCOUNTER_UPDATE",
      resourceType: "ClinicalEncounter",
      resourceId: existing.id,
      metadata: { status: encounter.status },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ encounter });
  } catch (err) {
    return authErrorResponse(err);
  }
}
