import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { readPrivateFile } from "@/lib/storage/private-storage";
import { recordAuditLog } from "@/lib/audit/logger";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("documents:read");
    const { id } = await context.params;
    const inline = req.nextUrl.searchParams.get("inline") === "1";

    const doc = await prisma.patientDocument.findFirst({
      where: { id, clinicId: ctx.clinicId, archivedAt: null },
    });
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    if (doc.scanStatus === "QUARANTINED") {
      return NextResponse.json({ error: "Document is quarantined" }, { status: 403 });
    }

    const buffer = await readPrivateFile(doc.storageKey);

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "DOCUMENT_ACCESS",
      resourceType: "PatientDocument",
      resourceId: doc.id,
      metadata: { patientId: doc.patientId, inline },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    const safeFileName = doc.fileName.replace(/[^\w.\- ]+/g, "_");
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeFileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
