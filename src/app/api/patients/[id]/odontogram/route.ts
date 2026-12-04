import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";
import {
  createEmptyOdontogramSnapshot,
  isValidOdontogramSnapshot,
  normalizeOdontogramSnapshot,
  summarizeOdontogramSnapshot,
} from "@/lib/odontogram/snapshot";

const saveOdontogramSchema = z.object({
  numberingSystem: z.enum(["FDI", "Universal", "Palmer"]).default("FDI"),
  snapshot: z.unknown(),
  clinicalContext: z.string().max(400).optional().nullable(),
  encounterId: z.string().optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("odontogram:read");
    const { id: patientId } = await context.params;

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const odontogram = await prisma.odontogram.findFirst({
      where: { patientId, clinicId: ctx.clinicId },
      include: {
        revisions: {
          include: {
            author: { select: { id: true, fullName: true } },
          },
          orderBy: { revisionNumber: "desc" },
        },
      },
    });

    if (!odontogram || odontogram.revisions.length === 0) {
      return NextResponse.json({
        odontogram: {
          id: odontogram?.id ?? null,
          patientId,
          numberingSystem: "FDI",
          currentRevision: null,
          snapshot: createEmptyOdontogramSnapshot(),
          revisions: [],
        },
      });
    }

    const latest = odontogram.revisions[0];
    return NextResponse.json({
      odontogram: {
        id: odontogram.id,
        patientId,
        numberingSystem: odontogram.numberingSystem,
        currentRevision: latest,
        snapshot: normalizeOdontogramSnapshot(latest.snapshot),
        revisions: odontogram.revisions.map((r) => ({
          id: r.id,
          revisionNumber: r.revisionNumber,
          numberingSystem: r.numberingSystem,
          clinicalContext: r.clinicalContext,
          summary: r.summary,
          author: r.author,
          createdAt: r.createdAt,
        })),
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("odontogram:write");
    const { id: patientId } = await context.params;

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const parsed = saveOdontogramSchema.safeParse(await req.json());
    if (!parsed.success || !isValidOdontogramSnapshot(parsed.data.snapshot)) {
      return NextResponse.json({ error: "Invalid odontogram snapshot" }, { status: 400 });
    }

    const normalized = normalizeOdontogramSnapshot(parsed.data.snapshot);
    const summary = summarizeOdontogramSnapshot(normalized);

    const revision = await prisma.$transaction(async (tx) => {
      let odon = await tx.odontogram.findFirst({
        where: { patientId, clinicId: ctx.clinicId },
      });

      if (!odon) {
        odon = await tx.odontogram.create({
          data: {
            clinicId: ctx.clinicId,
            patientId,
            numberingSystem: parsed.data.numberingSystem,
          },
        });
      }

      const lastRev = await tx.odontogramRevision.findFirst({
        where: { odontogramId: odon.id },
        orderBy: { revisionNumber: "desc" },
        select: { revisionNumber: true },
      });

      const nextRevNumber = (lastRev?.revisionNumber ?? 0) + 1;

      const createdRev = await tx.odontogramRevision.create({
        data: {
          clinicId: ctx.clinicId,
          patientId,
          odontogramId: odon.id,
          encounterId: parsed.data.encounterId ?? null,
          revisionNumber: nextRevNumber,
          numberingSystem: parsed.data.numberingSystem,
          snapshot: normalized as never,
          summary: summary as never,
          clinicalContext: parsed.data.clinicalContext ?? null,
          authorId: ctx.userId,
        },
        include: {
          author: { select: { id: true, fullName: true } },
        },
      });

      await tx.odontogram.update({
        where: { id: odon.id },
        data: {
          currentRevisionId: createdRev.id,
          numberingSystem: parsed.data.numberingSystem,
        },
      });

      return createdRev;
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "ODONTOGRAM_REVISION_CREATE",
      resourceType: "OdontogramRevision",
      resourceId: revision.id,
      metadata: {
        patientId,
        revisionNumber: revision.revisionNumber,
        chartedTeethCount: summary.chartedTeethCount,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ revision }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
