import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hasPermission } from "@/lib/auth/rbac";

export async function GET() {
  try {
    const ctx = await requireTenantPermission("dashboard:read");
    const clinicId = ctx.clinicId;
    const canSeeMedicalAlerts = hasPermission(ctx.clinicRole, "medical_history:read", ctx.permissions);
    const canSeeBilling = hasPermission(ctx.clinicRole, "billing:read", ctx.permissions);
    const canSeeClinicalNotes = hasPermission(ctx.clinicRole, "clinical_notes:read", ctx.permissions);

    const now = new Date();
    const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0));
    const endOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    const startOfWeek = new Date(startOfToday.getTime() - ((now.getUTCDay() + 6) % 7) * 86400_000);
    const endOfWeek = new Date(startOfWeek.getTime() + 7 * 86400_000);
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0));
    const startOfPrevMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1, 0, 0, 0));
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1, 0, 0, 0));

    const [
      todayAppointments,
      appointmentsThisWeek,
      completedProceduresAppts,
      completedTreatmentItems,
      totalPatients,
      activePatients,
      newPatientsThisMonth,
      treatedPatientGroups,
      chairsCount,
      dentistsCount,
      monthInvoices,
      prevMonthInvoices,
      unpaidInvoices,
      draftNotesCount,
      pendingPlansCount,
      recentAppts,
      recentInvoicesForMonths,
      treatmentDist,
    ] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          clinicId,
          startTime: { gte: startOfToday, lte: endOfToday },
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
          startTime: { gte: startOfWeek, lt: endOfWeek },
          status: { not: "CANCELLED" },
        },
      }),
      prisma.appointment.count({
        where: { clinicId, status: "COMPLETED", startTime: { gte: thirtyDaysAgo } },
      }),
      prisma.treatmentItem.count({
        where: { clinicId, status: "COMPLETED" },
      }),
      prisma.patient.count({ where: { clinicId, status: { not: "ARCHIVED" } } }),
      prisma.patient.count({ where: { clinicId, status: "ACTIVE" } }),
      prisma.patient.count({
        where: { clinicId, createdAt: { gte: startOfMonth }, status: { not: "ARCHIVED" } },
      }),
      prisma.appointment.groupBy({
        by: ["patientId"],
        where: { clinicId, status: "COMPLETED" },
      }),
      prisma.dentalChair.count({ where: { clinicId, isActive: true } }),
      prisma.clinicMembership.count({
        where: { clinicId, isActive: true, role: { in: ["OWNER", "DENTIST"] } },
      }),
      canSeeBilling
        ? prisma.invoice.aggregate({
            where: { clinicId, issuedAt: { gte: startOfMonth }, status: { not: "VOID" } },
            _sum: { totalMinor: true, paidMinor: true, balanceMinor: true },
          })
        : Promise.resolve({ _sum: { totalMinor: 0, paidMinor: 0, balanceMinor: 0 } }),
      canSeeBilling
        ? prisma.invoice.aggregate({
            where: {
              clinicId,
              issuedAt: { gte: startOfPrevMonth, lt: startOfMonth },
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
      prisma.appointment.findMany({
        where: { clinicId, startTime: { gte: thirtyDaysAgo } },
        select: { status: true, startTime: true, durationMinutes: true },
      }),
      canSeeBilling
        ? prisma.invoice.findMany({
            where: { clinicId, issuedAt: { gte: sixMonthsAgo }, status: { not: "VOID" } },
            select: { issuedAt: true, totalMinor: true, paidMinor: true },
          })
        : Promise.resolve([]),
      prisma.appointment.groupBy({
        by: ["serviceId"],
        where: { clinicId, startTime: { gte: thirtyDaysAgo }, serviceId: { not: null } },
        _count: { _all: true },
      }),
    ]);

    const todayTotal = todayAppointments.filter((a) => a.status !== "CANCELLED").length;
    const todayCompleted = todayAppointments.filter((a) => a.status === "COMPLETED").length;
    const canceledAppointments = recentAppts.filter(
      (a) => a.status === "CANCELLED" || a.status === "NO_SHOW",
    ).length;
    const proceduresCompleted = completedProceduresAppts + completedTreatmentItems;

    const bookedMinutesToday = todayAppointments
      .filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW")
      .reduce((sum, a) => sum + a.durationMinutes, 0);
    const totalChairCapacityMinutes = Math.max(1, chairsCount) * 8 * 60;
    const chairUtilizationPct = Math.min(
      100,
      Math.round((bookedMinutesToday / totalChairCapacityMinutes) * 100),
    );
    const activeDentistsToday = new Set(
      todayAppointments
        .filter((a) => a.status !== "CANCELLED")
        .map((a) => a.dentistId),
    ).size;
    const dentistUtilizationPct = Math.min(
      100,
      Math.round((activeDentistsToday / Math.max(1, dentistsCount)) * 100),
    );

    const nextPatientAppt =
      todayAppointments.find((a) =>
        ["IN_PROGRESS", "ARRIVED", "CONFIRMED", "SCHEDULED"].includes(a.status),
      ) ?? null;

    // Monthly revenue trend (6 months)
    const monthBuckets = new Map<string, { revenueMinor: number; paidMinor: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      monthBuckets.set(key, { revenueMinor: 0, paidMinor: 0 });
    }
    for (const inv of recentInvoicesForMonths) {
      const d = inv.issuedAt;
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const b = monthBuckets.get(key);
      if (b) {
        b.revenueMinor += inv.totalMinor;
        b.paidMinor += inv.paidMinor;
      }
    }
    const revenueTrend = Array.from(monthBuckets.entries()).map(([monthKey, vals]) => ({
      month: monthKey,
      revenueMinor: vals.revenueMinor,
      paidMinor: vals.paidMinor,
    }));

    const totalSixMonthRevenueMinor = revenueTrend.reduce((s, r) => s + r.revenueMinor, 0);
    const totalSixMonthPaidMinor = revenueTrend.reduce((s, r) => s + r.paidMinor, 0);
    const currRev = monthInvoices._sum.totalMinor ?? 0;
    const prevRev = prevMonthInvoices._sum.totalMinor ?? 0;
    const monthGrowthPct =
      prevRev > 0 ? Math.round(((currRev - prevRev) / prevRev) * 1000) / 10 : 0;

    // Appointment completion & trend last 7 days
    const apptDayMap = new Map<string, { scheduled: number; completed: number; cancelled: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
      const key = d.toISOString().slice(0, 10);
      apptDayMap.set(key, { scheduled: 0, completed: 0, cancelled: 0 });
    }
    for (const a of recentAppts) {
      const key = a.startTime.toISOString().slice(0, 10);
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
          color: svc?.color ?? "#0A66FF",
          count: t._count._all,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const unconfirmedAppointments = todayAppointments.filter(
      (a) => a.status === "SCHEDULED",
    );

    const totalCompleted30d = recentAppts.filter((a) => a.status === "COMPLETED").length;
    const totalNonCancelled30d = recentAppts.filter((a) => a.status !== "CANCELLED").length;
    const completionRatePct =
      totalNonCancelled30d > 0
        ? Math.round((totalCompleted30d / totalNonCancelled30d) * 100)
        : 0;

    const treatedPatientsCount = treatedPatientGroups.length;
    const returningPatientsCount = Math.max(0, activePatients - treatedPatientsCount - newPatientsThisMonth);

    return NextResponse.json({
      kpis: {
        todayAppointments: todayTotal,
        appointmentsThisWeek,
        canceledAppointments,
        proceduresCompleted,
        completedToday: todayCompleted,
        totalVisits30d: recentAppts.length,
        newPatientsThisMonth,
        totalPatients,
        activePatients,
        treatedPatients: treatedPatientsCount,
        returningPatients: returningPatientsCount > 0 ? returningPatientsCount : Math.max(0, totalPatients - treatedPatientsCount),
        chairUtilizationPct,
        dentistUtilizationPct,
        completionRatePct,
        monthGrowthPct,
        monthRevenueMinor: canSeeBilling ? totalSixMonthRevenueMinor : null,
        monthPaidMinor: canSeeBilling ? totalSixMonthPaidMinor : null,
        outstandingMinor: canSeeBilling
          ? Math.max(0, totalSixMonthRevenueMinor - totalSixMonthPaidMinor)
          : null,
      },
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
        serviceColor: a.service?.color ?? "#0A66FF",
      })),
      nextPatient: nextPatientAppt
        ? {
            appointmentId: nextPatientAppt.id,
            patientId: nextPatientAppt.patient.id,
            patientName: `${nextPatientAppt.patient.firstName} ${nextPatientAppt.patient.lastName}`,
            patientNumber: nextPatientAppt.patient.patientNumber,
            startTime: nextPatientAppt.startTime,
            status: nextPatientAppt.status,
            serviceNameBs: nextPatientAppt.service?.nameBs ?? "Pregled",
            serviceNameEn: nextPatientAppt.service?.nameEn ?? "Visit",
            dentistName: nextPatientAppt.dentist.fullName,
            chairName: nextPatientAppt.chair.name,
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
