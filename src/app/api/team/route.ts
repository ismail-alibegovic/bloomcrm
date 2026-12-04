import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hashPassword } from "@/lib/auth/password";
import { recordAuditLog } from "@/lib/audit/logger";

const createStaffSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2).max(120),
  password: z.string().min(8).max(128).optional(),
  role: z.enum(["OWNER", "ADMIN", "DENTIST", "ASSISTANT", "RECEPTIONIST", "ACCOUNTANT"]),
  title: z.string().max(100).optional().nullable(),
  specialty: z.string().max(160).optional().nullable(),
  color: z.string().max(20).optional(),
  phone: z.string().max(50).optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requireTenantPermission("team:read");
    const clinicId = ctx.clinicId;

    const memberships = await prisma.clinicMembership.findMany({
      where: { clinicId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            isActive: true,
            lastLoginAt: true,
            staffProfiles: { where: { clinicId }, take: 1 },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const team = memberships.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      email: m.user.email,
      fullName: m.user.fullName,
      phone: m.user.phone,
      role: m.role,
      customPermissions: m.customPermissions,
      isActive: m.isActive,
      lastLoginAt: m.user.lastLoginAt,
      profile: m.user.staffProfiles[0] ?? null,
    }));

    return NextResponse.json({ team });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("team:manage");
    const parsed = createStaffSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid staff payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const email = d.email.trim().toLowerCase();
    const initialPassword = d.password || "DentoraStaff2026!";

    const membership = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { email } });
      if (!user) {
        const passwordHash = await hashPassword(initialPassword);
        user = await tx.user.create({
          data: {
            email,
            fullName: d.fullName.trim(),
            phone: d.phone ?? null,
            passwordHash,
            preferredLocale: "bs",
          },
        });
      }

      const existingMembership = await tx.clinicMembership.findUnique({
        where: { clinicId_userId: { clinicId: ctx.clinicId, userId: user.id } },
      });
      if (existingMembership) {
        throw new Error("ALREADY_MEMBER");
      }

      const m = await tx.clinicMembership.create({
        data: {
          clinicId: ctx.clinicId,
          userId: user.id,
          role: d.role,
          invitedById: ctx.userId,
        },
      });

      await tx.staffProfile.create({
        data: {
          clinicId: ctx.clinicId,
          userId: user.id,
          title: d.title ?? null,
          specialty: d.specialty ?? null,
          color: d.color || "#65744D",
          isBookable: d.role === "OWNER" || d.role === "DENTIST",
        },
      });

      return { m, user };
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "STAFF_MEMBER_ADD",
      resourceType: "ClinicMembership",
      resourceId: membership.m.id,
      metadata: { role: d.role, email },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json(
      {
        member: {
          membershipId: membership.m.id,
          userId: membership.user.id,
          email: membership.user.email,
          fullName: membership.user.fullName,
          role: membership.m.role,
          isActive: membership.m.isActive,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof Error && err.message === "ALREADY_MEMBER") {
      return NextResponse.json({ error: "User is already a member of this clinic" }, { status: 409 });
    }
    return authErrorResponse(err);
  }
}
