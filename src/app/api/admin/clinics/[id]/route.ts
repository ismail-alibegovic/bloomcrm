import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePlatformAdmin, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const updateClinicAdminSchema = z.object({
  status: z.enum(["ACTIVE", "TRIAL", "SUSPENDED", "ARCHIVED"]).optional(),
  plan: z.enum(["STARTER", "PROFESSIONAL", "ENTERPRISE"]).optional(),
  subscriptionStatus: z.enum(["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"]).optional(),
  maxSeats: z.number().int().min(1).max(200).optional(),
  maxChairs: z.number().int().min(1).max(100).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requirePlatformAdmin();
    const { id } = await context.params;

    const existing = await prisma.clinic.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
    }

    const parsed = updateClinicAdminSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    const d = parsed.data;
    const clinic = await prisma.$transaction(async (tx) => {
      const updatedClinic = d.status
        ? await tx.clinic.update({
            where: { id },
            data: { status: d.status },
          })
        : existing;

      if (d.plan || d.subscriptionStatus || d.maxSeats || d.maxChairs) {
        await tx.subscription.upsert({
          where: { clinicId: id },
          create: {
            clinicId: id,
            plan: d.plan ?? "PROFESSIONAL",
            status: d.subscriptionStatus ?? "ACTIVE",
            maxSeats: d.maxSeats ?? 15,
            maxChairs: d.maxChairs ?? 10,
          },
          update: {
            ...(d.plan ? { plan: d.plan } : {}),
            ...(d.subscriptionStatus ? { status: d.subscriptionStatus } : {}),
            ...(d.maxSeats ? { maxSeats: d.maxSeats } : {}),
            ...(d.maxChairs ? { maxChairs: d.maxChairs } : {}),
          },
        });
      }

      return updatedClinic;
    });

    await recordAuditLog({
      clinicId: id,
      actorId: ctx.userId,
      action: "PLATFORM_CLINIC_UPDATE",
      resourceType: "Clinic",
      resourceId: id,
      metadata: d,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ clinic });
  } catch (err) {
    return authErrorResponse(err);
  }
}
