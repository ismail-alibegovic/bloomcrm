import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePlatformAdmin, authErrorResponse } from "@/lib/tenant/context";
import { hashPassword } from "@/lib/auth/password";
import { recordAuditLog } from "@/lib/audit/logger";

const createClinicSchema = z.object({
  name: z.string().min(2).max(160),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  city: z.string().max(100).optional(),
  address: z.string().max(250).optional(),
  phone: z.string().max(50).optional(),
  email: z.string().email().optional(),
  plan: z.enum(["STARTER", "PROFESSIONAL", "ENTERPRISE"]).default("PROFESSIONAL"),
  ownerEmail: z.string().email(),
  ownerName: z.string().min(2).max(120),
  ownerPassword: z.string().min(8).default("DentoraClinic2026!"),
});

export async function GET() {
  try {
    await requirePlatformAdmin();

    // Aggregate operational metadata only — ZERO medical/PHI data
    const clinics = await prisma.clinic.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        city: true,
        status: true,
        currency: true,
        timezone: true,
        createdAt: true,
        subscription: true,
        _count: {
          select: {
            memberships: true,
            chairs: true,
            patients: true,
            appointments: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ clinics });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requirePlatformAdmin();
    const parsed = createClinicSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid clinic payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const existingSlug = await prisma.clinic.findUnique({ where: { slug: d.slug } });
    if (existingSlug) {
      return NextResponse.json({ error: "Clinic slug already exists" }, { status: 409 });
    }

    const passwordHash = await hashPassword(d.ownerPassword);
    const created = await prisma.$transaction(async (tx) => {
      const clinic = await tx.clinic.create({
        data: {
          name: d.name.trim(),
          slug: d.slug.trim().toLowerCase(),
          city: d.city ?? null,
          address: d.address ?? null,
          phone: d.phone ?? null,
          email: d.email ?? null,
          status: "ACTIVE",
          subscription: {
            create: {
              plan: d.plan,
              status: "ACTIVE",
              maxSeats: d.plan === "ENTERPRISE" ? 50 : d.plan === "PROFESSIONAL" ? 20 : 5,
              maxChairs: d.plan === "ENTERPRISE" ? 20 : d.plan === "PROFESSIONAL" ? 10 : 3,
            },
          },
          chairs: {
            create: {
              name: "Stolica 1",
              color: "#65744D",
              sortOrder: 1,
            },
          },
          services: {
            create: {
              code: "PREG",
              nameBs: "Stomatološki pregled",
              nameEn: "Dental Examination",
              category: "Dijagnostika",
              defaultDurationMinutes: 30,
              defaultPriceMinor: 3500,
              color: "#65744D",
            },
          },
        },
      });

      const ownerEmail = d.ownerEmail.trim().toLowerCase();
      let owner = await tx.user.findUnique({ where: { email: ownerEmail } });
      if (!owner) {
        owner = await tx.user.create({
          data: {
            email: ownerEmail,
            fullName: d.ownerName.trim(),
            passwordHash,
            preferredLocale: "bs",
          },
        });
      }

      await tx.clinicMembership.create({
        data: {
          clinicId: clinic.id,
          userId: owner.id,
          role: "OWNER",
          invitedById: ctx.userId,
        },
      });

      await tx.staffProfile.create({
        data: {
          clinicId: clinic.id,
          userId: owner.id,
          title: "Dr. med. dent.",
          color: "#65744D",
          isBookable: true,
        },
      });

      return clinic;
    });

    await recordAuditLog({
      clinicId: created.id,
      actorId: ctx.userId,
      action: "PLATFORM_CLINIC_CREATE",
      resourceType: "Clinic",
      resourceId: created.id,
      metadata: { slug: created.slug, plan: d.plan },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ clinic: created }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
