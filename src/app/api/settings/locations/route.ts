import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

const locationSchema = z.object({
  name: z.string().min(1).max(120),
  address: z.string().max(250).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requireTenantPermission("settings:read");
    const locations = await prisma.clinicLocation.findMany({
      where: { clinicId: ctx.clinicId },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ locations });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("settings:manage");
    const parsed = locationSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid location payload" }, { status: 400 });
    }
    const location = await prisma.clinicLocation.create({
      data: {
        clinicId: ctx.clinicId,
        name: parsed.data.name.trim(),
        address: parsed.data.address ?? null,
        phone: parsed.data.phone ?? null,
      },
    });
    return NextResponse.json({ location }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
