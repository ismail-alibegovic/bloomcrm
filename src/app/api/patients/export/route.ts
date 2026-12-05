import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { recordAuditLog } from "@/lib/audit/logger";
import { bsDictionary } from "@/lib/i18n/dictionaries/bs";
import { enDictionary } from "@/lib/i18n/dictionaries/en";
import { formatClinicDate } from "@/lib/i18n/format";

function escapeCsv(val: string | null | undefined): string {
  const s = (val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("patients:export");
    const reqLocale = req.nextUrl.searchParams.get("locale");
    const locale = reqLocale === "en" || reqLocale === "bs" ? reqLocale : ctx.preferredLocale;
    const dict = locale === "en" ? enDictionary : bsDictionary;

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
      dict.patients.patientNumber,
      dict.patients.firstName,
      dict.patients.lastName,
      dict.patients.dob,
      dict.patients.phone,
      dict.patients.email,
      dict.patients.city,
      dict.patients.status,
    ]
      .map(escapeCsv)
      .join(",");

    const lines = patients.map((p) =>
      [
        escapeCsv(p.patientNumber),
        escapeCsv(p.firstName),
        escapeCsv(p.lastName),
        escapeCsv(p.dateOfBirth ? formatClinicDate(p.dateOfBirth, locale, ctx.clinicTimezone) : ""),
        escapeCsv(p.phone),
        escapeCsv(p.email),
        escapeCsv(p.city),
        escapeCsv(dict.statusLabels[p.status as keyof typeof dict.statusLabels] ?? p.status),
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
