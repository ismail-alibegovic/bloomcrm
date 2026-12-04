import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { normalizeOdontogramSnapshot } from "@/lib/odontogram/snapshot";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string; revId: string }> },
) {
  try {
    const ctx = await requireTenantPermission("odontogram:read");
    const { id: patientId, revId } = await context.params;

    const revision = await prisma.odontogramRevision.findFirst({
      where: { id: revId, patientId, clinicId: ctx.clinicId },
      include: { author: { select: { id: true, fullName: true } } },
    });

    if (!revision) {
      return NextResponse.json({ error: "Odontogram revision not found" }, { status: 404 });
    }

    return NextResponse.json({
      revision: {
        ...revision,
        snapshot: normalizeOdontogramSnapshot(revision.snapshot),
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
