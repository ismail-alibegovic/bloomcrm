import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";

function escapeCsv(val: string | null | undefined): string {
  const s = (val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET() {
  try {
    const ctx = await requireTenantPermission("patients:export");
    const patients = await prisma.patient.findMany({
      where: { clinicId: ctx.clinicId, status: { not: "ARCHIVED" } },
      select: {
        patientNumber: true,
        firstName: true,
        lastName: true,
        dateOfBirth: true,
        phone: true,
        email: true,
        city: true,
        status: true,
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });

    const header = [
      "PatientNumber",
      "FirstName",
      "LastName",
      "DateOfBirth",
      "Phone",
      "Email",
      "City",
      "Status",
    ].join(",");

    const lines = patients.map((p) =>
      [
        escapeCsv(p.patientNumber),
        escapeCsv(p.firstName),
        escapeCsv(p.lastName),
        escapeCsv(p.dateOfBirth ? p.dateOfBirth.toISOString().slice(0, 10) : ""),
        escapeCsv(p.phone),
        escapeCsv(p.email),
        escapeCsv(p.city),
        escapeCsv(p.status),
      ].join(","),
    );

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "PATIENT_EXPORT_CSV",
      resourceType: "Patient",
      resourceId: ctx.clinicId,
      metadata: { exportedCount: patients.length },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    const csv = [header, ...lines].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="patients-${ctx.clinicId}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
