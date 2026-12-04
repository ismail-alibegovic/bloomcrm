import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

const chairSchema = z.object({
  name: z.string().min(1).max(80),
  color: z.string().min(4).max(20).default("#1570EF"),
  locationId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  try {
    const ctx = await requireTenantPermission("settings:read");
    const chairs = await prisma.dentalChair.findMany({
      where: { clinicId: ctx.clinicId },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ chairs });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("settings:manage");
    const parsed = chairSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid chair data" }, { status: 400 });
    }
    const count = await prisma.dentalChair.count({ where: { clinicId: ctx.clinicId } });
    const chair = await prisma.dentalChair.create({
      data: {
        clinicId: ctx.clinicId,
        name: parsed.data.name.trim(),
        color: parsed.data.color,
        locationId: parsed.data.locationId ?? null,
        sortOrder: count + 1,
      },
    });
    return NextResponse.json({ chair }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("settings:manage");
    const body = (await req.json()) as { id?: string; name?: string; color?: string; isActive?: boolean };
    if (!body.id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const existing = await prisma.dentalChair.findFirst({
      where: { id: body.id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Chair not found" }, { status: 404 });
    }
    const chair = await prisma.dentalChair.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined ? { name: body.name.trim() } : {}),
        ...(body.color !== undefined ? { color: body.color } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
    });
    return NextResponse.json({ chair });
  } catch (err) {
    return authErrorResponse(err);
  }
}
