import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

const serviceSchema = z.object({
  code: z.string().min(1).max(30),
  nameBs: z.string().min(1).max(160),
  nameEn: z.string().min(1).max(160),
  category: z.string().min(1).max(80),
  defaultDurationMinutes: z.number().int().min(5).max(480).default(30),
  defaultPriceMinor: z.number().int().min(0).default(0),
  color: z.string().min(4).max(20).default("#1570EF"),
  internalDescription: z.string().max(400).optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  try {
    const ctx = await requireTenantPermission("settings:read");
    const services = await prisma.service.findMany({
      where: { clinicId: ctx.clinicId },
      orderBy: [{ sortOrder: "asc" }, { nameBs: "asc" }],
    });
    return NextResponse.json({ services });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("settings:manage");
    const parsed = serviceSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid service payload" }, { status: 400 });
    }
    const count = await prisma.service.count({ where: { clinicId: ctx.clinicId } });
    const service = await prisma.service.create({
      data: {
        clinicId: ctx.clinicId,
        ...parsed.data,
        code: parsed.data.code.trim().toUpperCase(),
        sortOrder: count + 1,
      },
    });
    return NextResponse.json({ service }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("settings:manage");
    const body = (await req.json()) as { id?: string } & Partial<z.infer<typeof serviceSchema>>;
    if (!body.id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const existing = await prisma.service.findFirst({
      where: { id: body.id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }
    const service = await prisma.service.update({
      where: { id: existing.id },
      data: {
        ...(body.code !== undefined ? { code: body.code.trim().toUpperCase() } : {}),
        ...(body.nameBs !== undefined ? { nameBs: body.nameBs.trim() } : {}),
        ...(body.nameEn !== undefined ? { nameEn: body.nameEn.trim() } : {}),
        ...(body.category !== undefined ? { category: body.category.trim() } : {}),
        ...(body.defaultDurationMinutes !== undefined ? { defaultDurationMinutes: body.defaultDurationMinutes } : {}),
        ...(body.defaultPriceMinor !== undefined ? { defaultPriceMinor: body.defaultPriceMinor } : {}),
        ...(body.color !== undefined ? { color: body.color } : {}),
        ...(body.internalDescription !== undefined ? { internalDescription: body.internalDescription } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
    });
    return NextResponse.json({ service });
  } catch (err) {
    return authErrorResponse(err);
  }
}
