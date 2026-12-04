import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

const createBlockedSchema = z.object({
  title: z.string().min(1).max(160),
  reason: z.string().max(400).optional().nullable(),
  dentistId: z.string().optional().nullable(),
  chairId: z.string().optional().nullable(),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("appointments:read");
    const startParam = req.nextUrl.searchParams.get("start");
    const endParam = req.nextUrl.searchParams.get("end");

    const blockedTimes = await prisma.blockedTime.findMany({
      where: {
        clinicId: ctx.clinicId,
        ...(startParam && endParam
          ? {
              startTime: { lt: new Date(endParam) },
              endTime: { gt: new Date(startParam) },
            }
          : {}),
      },
      orderBy: { startTime: "asc" },
    });

    return NextResponse.json({ blockedTimes });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("appointments:write");
    const parsed = createBlockedSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid blocked time payload" }, { status: 400 });
    }
    const startTime = new Date(parsed.data.startTime);
    const endTime = new Date(parsed.data.endTime);
    if (endTime <= startTime) {
      return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
    }

    const blocked = await prisma.blockedTime.create({
      data: {
        clinicId: ctx.clinicId,
        title: parsed.data.title.trim(),
        reason: parsed.data.reason ?? null,
        dentistId: parsed.data.dentistId || null,
        chairId: parsed.data.chairId || null,
        startTime,
        endTime,
        createdById: ctx.userId,
      },
    });

    return NextResponse.json({ blockedTime: blocked }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("appointments:write");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const deleted = await prisma.blockedTime.deleteMany({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!deleted.count) {
      return NextResponse.json({ error: "Blocked time not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
