import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("clinical_notes:finalize");
    const { id } = await context.params;

    const existing = await prisma.clinicalNote.findFirst({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Clinical note not found" }, { status: 404 });
    }
    if (existing.status === "FINALIZED") {
      return NextResponse.json({ note: existing });
    }

    const updated = await prisma.clinicalNote.update({
      where: { id: existing.id },
      data: {
        status: "FINALIZED",
        finalizedAt: new Date(),
        finalizedById: ctx.userId,
      },
      include: {
        author: { select: { id: true, fullName: true } },
        finalizedBy: { select: { id: true, fullName: true } },
        amendments: {
          include: { author: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "CLINICAL_NOTE_FINALIZE",
      resourceType: "ClinicalNote",
      resourceId: existing.id,
      metadata: { patientId: existing.patientId },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ note: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
