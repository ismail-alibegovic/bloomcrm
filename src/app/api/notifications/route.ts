import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

export async function GET() {
  try {
    const ctx = await requireTenantPermission("dashboard:read");
    const notifications = await prisma.notification.findMany({
      where: {
        clinicId: ctx.clinicId,
        OR: [{ userId: null }, { userId: ctx.userId }],
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return NextResponse.json({ notifications });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("dashboard:read");
    const body = (await req.json().catch(() => ({}))) as { id?: string };

    if (body.id) {
      await prisma.notification.updateMany({
        where: {
          id: body.id,
          clinicId: ctx.clinicId,
          OR: [{ userId: null }, { userId: ctx.userId }],
        },
        data: { readAt: new Date() },
      });
    } else {
      await prisma.notification.updateMany({
        where: {
          clinicId: ctx.clinicId,
          OR: [{ userId: null }, { userId: ctx.userId }],
          readAt: null,
        },
        data: { readAt: new Date() },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
