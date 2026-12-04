import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const updateMemberSchema = z.object({
  role: z.enum(["OWNER", "ADMIN", "DENTIST", "ASSISTANT", "RECEPTIONIST", "ACCOUNTANT"]).optional(),
  isActive: z.boolean().optional(),
  customPermissions: z.array(z.string()).optional(),
  title: z.string().max(100).nullable().optional(),
  specialty: z.string().max(160).nullable().optional(),
  color: z.string().max(20).optional(),
  isBookable: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ membershipId: string }> },
) {
  try {
    const ctx = await requireTenantPermission("team:manage");
    const { membershipId } = await context.params;

    const existing = await prisma.clinicMembership.findFirst({
      where: { id: membershipId, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Staff membership not found" }, { status: 404 });
    }

    const parsed = updateMemberSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    const d = parsed.data;
    if (existing.userId === ctx.userId && d.isActive === false) {
      return NextResponse.json({ error: "Cannot deactivate your own account" }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const m = await tx.clinicMembership.update({
        where: { id: existing.id },
        data: {
          ...(d.role !== undefined ? { role: d.role } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.customPermissions !== undefined ? { customPermissions: d.customPermissions } : {}),
        },
      });

      if (
        d.title !== undefined ||
        d.specialty !== undefined ||
        d.color !== undefined ||
        d.isBookable !== undefined
      ) {
        await tx.staffProfile.upsert({
          where: { clinicId_userId: { clinicId: ctx.clinicId, userId: existing.userId } },
          create: {
            clinicId: ctx.clinicId,
            userId: existing.userId,
            title: d.title ?? null,
            specialty: d.specialty ?? null,
            color: d.color ?? "#1570EF",
            isBookable: d.isBookable ?? (m.role === "OWNER" || m.role === "DENTIST"),
          },
          update: {
            ...(d.title !== undefined ? { title: d.title } : {}),
            ...(d.specialty !== undefined ? { specialty: d.specialty } : {}),
            ...(d.color !== undefined ? { color: d.color } : {}),
            ...(d.isBookable !== undefined ? { isBookable: d.isBookable } : {}),
          },
        });
      }

      return m;
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "STAFF_MEMBER_UPDATE",
      resourceType: "ClinicMembership",
      resourceId: existing.id,
      metadata: { role: updated.role, isActive: updated.isActive },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ membership: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
