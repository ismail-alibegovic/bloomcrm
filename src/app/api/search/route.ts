import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hasPermission } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("patients:read");
    const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (q.length < 2) {
      return NextResponse.json({ patients: [], appointments: [] });
    }

    const canReadAppts = hasPermission(ctx.clinicRole, "appointments:read", ctx.permissions);

    const [patients, appointments] = await Promise.all([
      prisma.patient.findMany({
        where: {
          clinicId: ctx.clinicId,
          status: { not: "ARCHIVED" },
          OR: [
            { firstName: { contains: q, mode: "insensitive" } },
            { lastName: { contains: q, mode: "insensitive" } },
            { patientNumber: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          patientNumber: true,
          firstName: true,
          lastName: true,
          phone: true,
        },
        take: 8,
        orderBy: { lastName: "asc" },
      }),
      canReadAppts
        ? prisma.appointment.findMany({
            where: {
              clinicId: ctx.clinicId,
              patient: {
                OR: [
                  { firstName: { contains: q, mode: "insensitive" } },
                  { lastName: { contains: q, mode: "insensitive" } },
                ],
              },
            },
            include: {
              patient: { select: { id: true, firstName: true, lastName: true } },
              service: { select: { nameBs: true, nameEn: true } },
            },
            take: 6,
            orderBy: { startTime: "desc" },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({ patients, appointments });
  } catch (err) {
    return authErrorResponse(err);
  }
}
