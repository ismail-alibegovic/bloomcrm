import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAuth, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const switchSchema = z.object({
  clinicId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth();
    const parsed = switchSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "clinicId is required" }, { status: 400 });
    }

    const membership = await prisma.clinicMembership.findFirst({
      where: {
        userId: ctx.userId,
        clinicId: parsed.data.clinicId,
        isActive: true,
        clinic: { status: { in: ["ACTIVE", "TRIAL"] } },
      },
      include: { clinic: { select: { id: true, name: true } } },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "Not authorized for the requested clinic" },
        { status: 403 },
      );
    }

    await prisma.session.update({
      where: { id: ctx.sessionId },
      data: { activeClinicId: membership.clinicId },
    });

    await recordAuditLog({
      clinicId: membership.clinicId,
      actorId: ctx.userId,
      action: "CLINIC_SWITCH",
      resourceType: "Clinic",
      resourceId: membership.clinicId,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({
      ok: true,
      clinicId: membership.clinic.id,
      clinicName: membership.clinic.name,
      role: membership.role,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
