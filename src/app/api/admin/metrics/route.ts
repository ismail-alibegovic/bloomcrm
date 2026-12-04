import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requirePlatformAdmin, authErrorResponse } from "@/lib/tenant/context";

export async function GET() {
  try {
    await requirePlatformAdmin();

    const [totalClinics, activeClinics, totalStaff, totalPatients, totalAppointments] =
      await Promise.all([
        prisma.clinic.count(),
        prisma.clinic.count({ where: { status: "ACTIVE" } }),
        prisma.clinicMembership.count({ where: { isActive: true } }),
        prisma.patient.count(),
        prisma.appointment.count(),
      ]);

    return NextResponse.json({
      metrics: {
        totalClinics,
        activeClinics,
        totalStaff,
        totalPatients,
        totalAppointments,
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
