import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

const updateClinicSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  address: z.string().max(250).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  phone: z.string().max(60).nullable().optional(),
  email: z.string().email().nullable().optional().or(z.literal("")),
  website: z.string().max(200).nullable().optional().or(z.literal("")),
  timezone: z.string().min(2).max(80).optional(),
  currency: z.string().min(3).max(5).optional(),
  defaultLocale: z.enum(["bs", "en"]).optional(),
  workingHours: z.record(z.unknown()).optional(),
  holidays: z.array(z.string()).optional(),
  documentHeader: z.string().max(500).nullable().optional(),
  documentFooter: z.string().max(500).nullable().optional(),
});

export async function GET() {
  try {
    const ctx = await requireTenantPermission("settings:read");
    const clinicId = ctx.clinicId;

    const [clinic, locations, chairs, services, dentists] = await Promise.all([
      prisma.clinic.findUnique({ where: { id: clinicId } }),
      prisma.clinicLocation.findMany({ where: { clinicId }, orderBy: { createdAt: "asc" } }),
      prisma.dentalChair.findMany({ where: { clinicId }, orderBy: { sortOrder: "asc" } }),
      prisma.service.findMany({ where: { clinicId }, orderBy: { sortOrder: "asc" } }),
      prisma.clinicMembership.findMany({
        where: {
          clinicId,
          isActive: true,
          role: { in: ["OWNER", "DENTIST"] },
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              staffProfiles: { where: { clinicId }, take: 1 },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return NextResponse.json({
      clinic,
      locations,
      chairs,
      services,
      dentists: dentists.map((m) => ({
        id: m.user.id,
        fullName: m.user.fullName,
        email: m.user.email,
        role: m.role,
        color: m.user.staffProfiles[0]?.color ?? "#65744D",
        title: m.user.staffProfiles[0]?.title ?? null,
      })),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("settings:manage");
    const parsed = updateClinicSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid clinic settings" }, { status: 400 });
    }

    const d = parsed.data;
    const updated = await prisma.clinic.update({
      where: { id: ctx.clinicId },
      data: {
        ...(d.name !== undefined ? { name: d.name.trim() } : {}),
        ...(d.address !== undefined ? { address: d.address } : {}),
        ...(d.city !== undefined ? { city: d.city } : {}),
        ...(d.phone !== undefined ? { phone: d.phone } : {}),
        ...(d.email !== undefined ? { email: d.email || null } : {}),
        ...(d.website !== undefined ? { website: d.website?.trim() || null } : {}),
        ...(d.timezone !== undefined ? { timezone: d.timezone } : {}),
        ...(d.currency !== undefined ? { currency: d.currency.toUpperCase() } : {}),
        ...(d.defaultLocale !== undefined ? { defaultLocale: d.defaultLocale } : {}),
        ...(d.workingHours !== undefined ? { workingHours: d.workingHours as never } : {}),
        ...(d.holidays !== undefined ? { holidays: d.holidays as never } : {}),
        ...(d.documentHeader !== undefined ? { documentHeader: d.documentHeader } : {}),
        ...(d.documentFooter !== undefined ? { documentFooter: d.documentFooter } : {}),
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "CLINIC_SETTINGS_UPDATE",
      resourceType: "Clinic",
      resourceId: ctx.clinicId,
      metadata: { fields: Object.keys(d) },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ clinic: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
