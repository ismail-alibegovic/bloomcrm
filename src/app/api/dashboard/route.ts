import { NextResponse } from "next/server";
import { toZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hasPermission } from "@/lib/auth/rbac";
import {
  computeClinicDateWindows,
  computeDailyShiftMinutes,
  computeRevenueComparison,
  computeUtilizationMetrics,
  getMetricDeltaTone,
  selectNextRelevantAppointment,
} from "@/lib/analytics/dashboard-metrics";

export async function GET() {
  try {
    const ctx = await requireTenantPermission("dashboard:read");
    const clinicId = ctx.clinicId;
    const canSeeMedicalAlerts = hasPermission(ctx.clinicRole, "medical_history:read", ctx.permissions);
    const canSeeBilling = hasPermission(ctx.clinicRole, "billing:read", ctx.permissions);
    const canSeeClinicalNotes = hasPermission(ctx.clinicRole, "clinical_notes:read", ctx.permissions);

    const clinicRecord = await prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { timezone: true, workingHours: true },
    });
    const clinicTimezone = clinicRecord?.timezone || "Europe/Sarajevo";

    const now = new Date();
    const windows = computeClinicDateWindows(now, clinicTimezone);

    const [
      todayAppointments,
      appointmentsThisWeek,
      completedProceduresAppts,
      completedTreatmentItems,
      patientCountsRows,
      completedVisitBucketsRows,
      chairsCount,
      dentistsCount,
      currentMonthMtdInvoices,
      prevMonthSamePointInvoices,
      unpaidInvoices,
      draftNotesCount,
      pendingPlansCount,
      recentApptStatusCounts,
      recent7dAppts,
      prev30dCanceledCount,
      monthlyInvoiceBucketsRows,
      treatmentDist,
    ] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          clinicId,
          startTime: { gte: windows.startOfToday, lte: windows.endOfToday },
        },
        include: {
          patient: {
            select: {
              id: true,
              patientNumber: true,
              firstName: true,
              lastName: true,
              phone: true,
              medicalHistory: canSeeMedicalAlerts
                ? { select: { clinicalAlertBanner: true, allergiesStatus: true, allergies: true } }
                : false,
            },
          },
          dentist: { select: { id: true, fullName: true } },
          chair: { select: { id: true, name: true, color: true } },
          service: { select: { id: true, nameBs: true, nameEn: true, color: true } },
        },
        orderBy: { startTime: "asc" },
      }),
      prisma.appointment.count({
        where: {
          clinicId,
          startTime: { gte: windows.startOfWeek, lt: windows.endOfWeek },
          status: { not: "CANCELLED" },
        },
      }),
      prisma.appointment.count({
        where: { clinicId, status: "COMPLETED", startTime: { gte: windows.thirtyDaysAgo } },
      }),
      prisma.treatmentItem.count({
        where: { clinicId, status: "COMPLETED", updatedAt: { gte: windows.thirtyDaysAgo } },
      }),
      prisma.$queryRaw<
        Array<{
          totalPatients: bigint;
          activePatients: bigint;
          newPatientsThisMonth: bigint;
          newPatients30d: bigint;
        }>
      >`
        SELECT
          COUNT(*) FILTER (WHERE "status" <> 'ARCHIVED') AS "totalPatients",
          COUNT(*) FILTER (WHERE "status" = 'ACTIVE') AS "activePatients",
          COUNT(*) FILTER (WHERE "status" <> 'ARCHIVED' AND "createdAt" >= ${windows.startOfMonth}) AS "newPatientsThisMonth",
          COUNT(*) FILTER (WHERE "status" <> 'ARCHIVED' AND "createdAt" >= ${windows.thirtyDaysAgo}) AS "newPatients30d"
        FROM "Patient"
        WHERE "clinicId" = ${clinicId}
      `,
      prisma.$queryRaw<
        Array<{
          returningPatientsCount: bigint;
          singleVisitPatientsCount: bigint;
        }>
      >`
        SELECT
          COUNT(*) FILTER (WHERE cnt >= 2) AS "returningPatientsCount",
          COUNT(*) FILTER (WHERE cnt = 1) AS "singleVisitPatientsCount"
        FROM (
          SELECT COUNT(*) AS cnt
          FROM "Appointment"
          WHERE "clinicId" = ${clinicId} AND "status" = 'COMPLETED'
          GROUP BY "patientId"
        ) sub
      `,
      prisma.dentalChair.count({ where: { clinicId, isActive: true } }),
      prisma.clinicMembership.count({
        where: { clinicId, isActive: true, role: { in: ["OWNER", "DENTIST"] } },
      }),
      canSeeBilling
        ? prisma.invoice.aggregate({
            where: { clinicId, issuedAt: { gte: windows.startOfMonth, lte: now }, status: { not: "VOID" } },
            _sum: { totalMinor: true, paidMinor: true, balanceMinor: true },
          })
        : Promise.resolve({ _sum: { totalMinor: 0, paidMinor: 0, balanceMinor: 0 } }),
      canSeeBilling
        ? prisma.invoice.aggregate({
            where: {
              clinicId,
              issuedAt: { gte: windows.startOfPrevMonth, lte: windows.prevMonthSamePoint },
              status: { not: "VOID" },
            },
            _sum: { totalMinor: true },
          })
        : Promise.resolve({ _sum: { totalMinor: 0 } }),
      canSeeBilling
        ? prisma.invoice.findMany({
            where: { clinicId, balanceMinor: { gt: 0 }, status: { in: ["ISSUED", "PARTIALLY_PAID"] } },
            include: { patient: { select: { id: true, firstName: true, lastName: true } } },
            orderBy: { issuedAt: "desc" },
            take: 5,
          })
        : Promise.resolve([]),
      canSeeClinicalNotes
        ? prisma.clinicalNote.count({ where: { clinicId, status: "DRAFT" } })
        : Promise.resolve(0),
      prisma.treatmentPlan.count({
        where: { clinicId, status: { in: ["PROPOSED", "ACCEPTED"] } },
      }),
      prisma.appointment.groupBy({
        by: ["status"],
        where: { clinicId, startTime: { gte: windows.thirtyDaysAgo, lte: now } },
        _count: { _all: true },
      }),
      prisma.appointment.findMany({
        where: {
          clinicId,
          startTime: {
            gte: new Date(now.getTime() - 8 * 86400_000),
            lte: now,
          },
        },
        select: { status: true, startTime: true },
      }),
      prisma.appointment.count({
        where: {
          clinicId,
          startTime: { gte: windows.sixtyDaysAgo, lt: windows.thirtyDaysAgo },
          status: { in: ["CANCELLED", "NO_SHOW"] },
        },
      }),
      canSeeBilling
        ? prisma.$queryRaw<
            Array<{
              month: string;
              revenueMinor: bigint;
              paidMinor: bigint;
            }>
          >`
            SELECT
              to_char(("issuedAt" AT TIME ZONE ${clinicTimezone}), 'YYYY-MM') AS month,
              COALESCE(SUM("totalMinor"), 0) AS "revenueMinor",
              COALESCE(SUM("paidMinor"), 0) AS "paidMinor"
            FROM "Invoice"
            WHERE "clinicId" = ${clinicId}
              AND "issuedAt" >= ${windows.sixMonthsAgo}
              AND "status" <> 'VOID'
            GROUP BY 1
          `
        : Promise.resolve([]),
      prisma.appointment.groupBy({
        by: ["serviceId"],
        where: { clinicId, startTime: { gte: windows.thirtyDaysAgo, lte: now }, serviceId: { not: null } },
        _count: { _all: true },
      }),
    ]);

    const patientCounts = patientCountsRows[0];
    const totalPatients = Number(patientCounts?.totalPatients ?? 0);
    const activePatients = Number(patientCounts?.activePatients ?? 0);
    const newPatientsThisMonth = Number(patientCounts?.newPatientsThisMonth ?? 0);
    const newPatients30d = Number(patientCounts?.newPatients30d ?? 0);

    const returningPatientsCount = Number(completedVisitBucketsRows[0]?.returningPatientsCount ?? 0);
    const singleVisitPatientsCount = Number(completedVisitBucketsRows[0]?.singleVisitPatientsCount ?? 0);

    let totalVisits30d = 0;
    let totalCompleted30d = 0;
    let canceledAppointments = 0;
    let totalNonCancelled30d = 0;
    for (const row of recentApptStatusCounts) {
      const count = row._count._all;
      totalVisits30d += count;
      if (row.status === "COMPLETED") totalCompleted30d += count;
      if (row.status === "CANCELLED" || row.status === "NO_SHOW") canceledAppointments += count;
      if (row.status !== "CANCELLED") totalNonCancelled30d += count;
    }

    const todayTotal = todayAppointments.filter((a) => a.status !== "CANCELLED").length;
    const todayCompleted = todayAppointments.filter((a) => a.status === "COMPLETED").length;
    const canceledDeltaPct =
      prev30dCanceledCount > 0
        ? Math.round(((canceledAppointments - prev30dCanceledCount) / prev30dCanceledCount) * 1000) / 10
        : null;
    const canceledTone = getMetricDeltaTone(canceledDeltaPct, false);

    const proceduresCompleted = completedProceduresAppts + completedTreatmentItems;

    const bookedMinutesToday = todayAppointments
      .filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW")
      .reduce((sum, a) => sum + a.durationMinutes, 0);
    const activeDentistsToday = new Set(
      todayAppointments
        .filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW")
        .map((a) => a.dentistId),
    ).size;

    const dailyShiftMinutes = computeDailyShiftMinutes(clinicRecord?.workingHours, windows.weekdayKey);
    const utilization = computeUtilizationMetrics({
      bookedMinutesToday,
      activeChairsCount: chairsCount,
      activeDentistsCount: dentistsCount,
      scheduledDentistsToday: activeDentistsToday,
      dailyShiftMinutes,
    });

    const nextSelection = selectNextRelevantAppointment(todayAppointments, now);
    const nextPatientAppt = nextSelection?.appointment ?? null;

    // Monthly revenue trend (6 months anchored in clinic TZ)
    const zNow = toZonedTime(now, clinicTimezone);
    const monthBuckets = new Map<string, { revenueMinor: number; paidMinor: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(zNow.getFullYear(), zNow.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      monthBuckets.set(key, { revenueMinor: 0, paidMinor: 0 });
    }
    for (const row of monthlyInvoiceBucketsRows) {
      const b = monthBuckets.get(row.month);
      if (b) {
        b.revenueMinor += Number(row.revenueMinor);
        b.paidMinor += Number(row.paidMinor);
      }
    }
    const revenueTrend = Array.from(monthBuckets.entries()).map(([monthKey, vals]) => ({
      month: monthKey,
      revenueMinor: vals.revenueMinor,
      paidMinor: vals.paidMinor,
    }));

    const totalSixMonthRevenueMinor = revenueTrend.reduce((s, r) => s + r.revenueMinor, 0);
    const totalSixMonthPaidMinor = revenueTrend.reduce((s, r) => s + r.paidMinor, 0);
    const financialComparison = computeRevenueComparison(
      currentMonthMtdInvoices._sum.totalMinor ?? 0,
      prevMonthSamePointInvoices._sum.totalMinor ?? 0,
    );

    const apptDayMap = new Map<string, { scheduled: number; completed: number; cancelled: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(zNow.getFullYear(), zNow.getMonth(), zNow.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      apptDayMap.set(key, { scheduled: 0, completed: 0, cancelled: 0 });
    }
    for (const a of recent7dAppts) {
      const zd = toZonedTime(a.startTime, clinicTimezone);
      const key = `${zd.getFullYear()}-${String(zd.getMonth() + 1).padStart(2, "0")}-${String(zd.getDate()).padStart(2, "0")}`;
      const b = apptDayMap.get(key);
      if (b) {
        b.scheduled += 1;
        if (a.status === "COMPLETED") b.completed += 1;
        if (a.status === "CANCELLED" || a.status === "NO_SHOW") b.cancelled += 1;
      }
    }

    const serviceIds = treatmentDist
      .map((t) => t.serviceId)
      .filter((id): id is string => Boolean(id));
    const serviceRecords = serviceIds.length
      ? await prisma.service.findMany({
          where: { clinicId, id: { in: serviceIds } },
          select: { id: true, nameBs: true, nameEn: true, color: true },
        })
      : [];
    const serviceById = new Map(serviceRecords.map((s) => [s.id, s]));
    const treatmentDistribution = treatmentDist
      .map((t) => {
        const svc = t.serviceId ? serviceById.get(t.serviceId) : null;
        return {
          serviceId: t.serviceId,
          nameBs: svc?.nameBs ?? "Ostalo",
          nameEn: svc?.nameEn ?? "Other",
          color: svc?.color ?? "#65744D",
          count: t._count._all,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const unconfirmedAppointments = todayAppointments.filter(
      (a) => a.status === "SCHEDULED",
    );

    const completionRatePct =
      totalNonCancelled30d > 0
        ? Math.round((totalCompleted30d / totalNonCancelled30d) * 100)
        : 0;

    // Mutually exclusive patient breakdown summing cleanly to totalPatients
    const noCompletedVisitPatientsCount = Math.max(
      0,
      totalPatients - returningPatientsCount - singleVisitPatientsCount,
    );

    return NextResponse.json({
      clinicTimezone,
      kpis: {
        todayAppointments: todayTotal,
        appointmentsThisWeek,
        canceledAppointments,
        canceledDeltaPct,
        canceledTone,
        proceduresCompleted,
        completedToday: todayCompleted,
        totalVisits30d,
        totalCompleted30d,
        totalNonCancelled30d,
        newPatientsThisMonth,
        newPatients30d,
        totalPatients,
        activePatients,
        treatedPatients: returningPatientsCount + singleVisitPatientsCount,
        returningPatients: returningPatientsCount,
        singleVisitPatients: singleVisitPatientsCount,
        noCompletedVisitPatients: noCompletedVisitPatientsCount,
        chairUtilizationPct: utilization.chair.pct,
        dentistUtilizationPct: utilization.dentist.pct,
        completionRatePct,
        monthGrowthPct: financialComparison.pct ?? 0,
        monthRevenueMinor: canSeeBilling ? totalSixMonthRevenueMinor : null,
        monthPaidMinor: canSeeBilling ? totalSixMonthPaidMinor : null,
        outstandingMinor: canSeeBilling
          ? Math.max(0, totalSixMonthRevenueMinor - totalSixMonthPaidMinor)
          : null,
      },
      utilization,
      financialComparison: canSeeBilling
        ? financialComparison
        : { currentMtdMinor: 0, prevMtdMinor: 0, pct: null, tone: "neutral", hasBaseline: false },
      todaySchedule: todayAppointments.map((a) => ({
        id: a.id,
        startTime: a.startTime,
        endTime: a.endTime,
        durationMinutes: a.durationMinutes,
        status: a.status,
        patientId: a.patientId,
        patientName: `${a.patient.firstName} ${a.patient.lastName}`,
        patientNumber: a.patient.patientNumber,
        dentistName: a.dentist.fullName,
        chairName: a.chair.name,
        chairColor: a.chair.color,
        serviceNameBs: a.service?.nameBs ?? "Termin",
        serviceNameEn: a.service?.nameEn ?? "Appointment",
        serviceColor: a.service?.color ?? "#65744D",
      })),
      nextPatient: nextPatientAppt && nextSelection
        ? {
            appointmentId: nextPatientAppt.id,
            relation: nextSelection.relation,
            patientId: nextPatientAppt.patient.id,
            patientName: `${nextPatientAppt.patient.firstName} ${nextPatientAppt.patient.lastName}`,
            patientNumber: nextPatientAppt.patient.patientNumber,
            startTime: nextPatientAppt.startTime,
            endTime: nextPatientAppt.endTime,
            status: nextPatientAppt.status,
            serviceNameBs: nextPatientAppt.service?.nameBs ?? "Pregled",
            serviceNameEn: nextPatientAppt.service?.nameEn ?? "Visit",
            dentistName: nextPatientAppt.dentist.fullName,
            chairName: nextPatientAppt.chair.name,
            chairColor: nextPatientAppt.chair.color,
            clinicalAlertBanner: canSeeMedicalAlerts
              ? (nextPatientAppt.patient.medicalHistory as { clinicalAlertBanner?: string | null } | null)
                  ?.clinicalAlertBanner ?? null
              : null,
          }
        : null,
      analytics: {
        revenueTrend,
        appointmentTrend: Array.from(apptDayMap.entries()).map(([date, counts]) => ({
          date,
          ...counts,
        })),
        treatmentDistribution,
      },
      pendingActions: {
        unconfirmedAppointments: unconfirmedAppointments.slice(0, 5).map((a) => ({
          id: a.id,
          patientId: a.patientId,
          patientName: `${a.patient.firstName} ${a.patient.lastName}`,
          startTime: a.startTime,
        })),
        unpaidInvoices: unpaidInvoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          patientId: inv.patientId,
          patientName: `${inv.patient.firstName} ${inv.patient.lastName}`,
          balanceMinor: inv.balanceMinor,
          currency: inv.currency,
        })),
        draftNotesCount,
        pendingPlansCount,
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
