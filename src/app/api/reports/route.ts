import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("reports:read");
    const clinicId = ctx.clinicId;

    const fromParam = req.nextUrl.searchParams.get("from");
    const toParam = req.nextUrl.searchParams.get("to");

    const toDate = toParam ? new Date(toParam) : new Date();
    const fromDate = fromParam
      ? new Date(fromParam)
      : new Date(toDate.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [appointments, invoices, payments, chairs, services, dentists] = await Promise.all([
      prisma.appointment.findMany({
        where: { clinicId, startTime: { gte: fromDate, lte: toDate } },
        select: {
          status: true,
          durationMinutes: true,
          chairId: true,
          dentistId: true,
          serviceId: true,
          startTime: true,
        },
      }),
      prisma.invoice.findMany({
        where: { clinicId, issuedAt: { gte: fromDate, lte: toDate }, status: { not: "VOID" } },
        select: { totalMinor: true, paidMinor: true, balanceMinor: true, issuedAt: true },
      }),
      prisma.payment.findMany({
        where: { clinicId, paidAt: { gte: fromDate, lte: toDate } },
        select: { amountMinor: true, method: true, paidAt: true },
      }),
      prisma.dentalChair.findMany({
        where: { clinicId, isActive: true },
        select: { id: true, name: true, color: true },
      }),
      prisma.service.findMany({
        where: { clinicId },
        select: { id: true, nameBs: true, nameEn: true, color: true },
      }),
      prisma.clinicMembership.findMany({
        where: { clinicId, isActive: true, role: { in: ["OWNER", "DENTIST"] } },
        include: { user: { select: { id: true, fullName: true } } },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const a of appointments) {
      statusCounts[a.status] = (statusCounts[a.status] ?? 0) + 1;
    }

    const chairMap = new Map(chairs.map((c) => [c.id, { name: c.name, color: c.color, minutes: 0, count: 0 }]));
    const svcMap = new Map(services.map((s) => [s.id, { nameBs: s.nameBs, nameEn: s.nameEn, color: s.color, count: 0 }]));
    const dentistMap = new Map(dentists.map((d) => [d.user.id, { name: d.user.fullName, count: 0, completed: 0 }]));

    for (const a of appointments) {
      if (a.status !== "CANCELLED") {
        const ch = chairMap.get(a.chairId);
        if (ch) {
          ch.minutes += a.durationMinutes;
          ch.count += 1;
        }
      }
      if (a.serviceId) {
        const sv = svcMap.get(a.serviceId);
        if (sv) sv.count += 1;
      }
      const dt = dentistMap.get(a.dentistId);
      if (dt) {
        dt.count += 1;
        if (a.status === "COMPLETED") dt.completed += 1;
      }
    }

    const paymentByMethod: Record<string, number> = {};
    for (const p of payments) {
      paymentByMethod[p.method] = (paymentByMethod[p.method] ?? 0) + p.amountMinor;
    }

    return NextResponse.json({
      range: { from: fromDate.toISOString(), to: toDate.toISOString() },
      appointmentsSummary: {
        total: appointments.length,
        byStatus: statusCounts,
      },
      financialSummary: {
        billedMinor: invoices.reduce((s, i) => s + i.totalMinor, 0),
        collectedMinor: invoices.reduce((s, i) => s + i.paidMinor, 0),
        outstandingMinor: invoices.reduce((s, i) => s + i.balanceMinor, 0),
        paymentsByMethod: paymentByMethod,
      },
      chairUtilization: Array.from(chairMap.values()),
      dentistActivity: Array.from(dentistMap.values()),
      serviceBreakdown: Array.from(svcMap.values())
        .filter((s) => s.count > 0)
        .sort((a, b) => b.count - a.count),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
