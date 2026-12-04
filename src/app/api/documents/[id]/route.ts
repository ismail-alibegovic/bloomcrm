import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("documents:delete");
    const { id } = await context.params;

    const doc = await prisma.patientDocument.findFirst({
      where: { id, clinicId: ctx.clinicId, archivedAt: null },
    });
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    await prisma.patientDocument.update({
      where: { id: doc.id },
      data: { archivedAt: new Date() },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "DOCUMENT_ARCHIVE",
      resourceType: "PatientDocument",
      resourceId: doc.id,
      metadata: { patientId: doc.patientId },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
