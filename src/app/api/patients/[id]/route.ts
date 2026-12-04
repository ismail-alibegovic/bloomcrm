import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { hasPermission } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

const updatePatientSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  dateOfBirth: z.string().nullable().optional(),
  phone: z.string().min(3).max(50).optional(),
  email: z.string().email().nullable().optional().or(z.literal("")),
  address: z.string().max(250).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  preferredLanguage: z.enum(["bs", "en"]).optional(),
  emergencyContactName: z.string().max(150).nullable().optional(),
  emergencyContactPhone: z.string().max(50).nullable().optional(),
  assignedDentistId: z.string().nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
  administrativeNotes: z.string().max(1000).nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("patients:read");
    const { id } = await context.params;
    const clinicId = ctx.clinicId;

    const canSeeMedical = hasPermission(ctx.clinicRole, "medical_history:read", ctx.permissions);
    const canSeeNotes = hasPermission(ctx.clinicRole, "clinical_notes:read", ctx.permissions);
    const canSeeBilling = hasPermission(ctx.clinicRole, "billing:read", ctx.permissions);
    const canSeeDocs = hasPermission(ctx.clinicRole, "documents:read", ctx.permissions);

    const patient = await prisma.patient.findFirst({
      where: { id, clinicId },
      include: {
        assignedDentist: { select: { id: true, fullName: true } },
        medicalHistory: canSeeMedical
          ? {
              include: {
                updatedBy: { select: { id: true, fullName: true } },
              },
            }
          : false,
        appointments: {
          include: {
            dentist: { select: { id: true, fullName: true } },
            chair: { select: { id: true, name: true, color: true } },
            service: { select: { id: true, nameBs: true, nameEn: true, color: true } },
          },
          orderBy: { startTime: "desc" },
          take: 25,
        },
        treatmentPlans: {
          include: {
            responsibleDentist: { select: { id: true, fullName: true } },
            items: {
              include: {
                service: { select: { id: true, code: true, nameBs: true, nameEn: true } },
              },
              orderBy: { sortOrder: "asc" },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        clinicalNotes: canSeeNotes
          ? {
              include: {
                author: { select: { id: true, fullName: true } },
                finalizedBy: { select: { id: true, fullName: true } },
                amendments: {
                  include: { author: { select: { id: true, fullName: true } } },
                  orderBy: { createdAt: "asc" },
                },
              },
              orderBy: { visitDate: "desc" },
            }
          : false,
        invoices: canSeeBilling
          ? {
              include: {
                items: { orderBy: { sortOrder: "asc" } },
                payments: { orderBy: { paidAt: "desc" } },
                adjustments: { orderBy: { createdAt: "desc" } },
              },
              orderBy: { issuedAt: "desc" },
            }
          : false,
        documents: canSeeDocs
          ? {
              where: { archivedAt: null },
              include: { uploadedBy: { select: { id: true, fullName: true } } },
              orderBy: { createdAt: "desc" },
            }
          : false,
      },
    });

    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    await recordAuditLog({
      clinicId,
      actorId: ctx.userId,
      action: "PATIENT_VIEW",
      resourceType: "Patient",
      resourceId: patient.id,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ patient });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireTenantPermission("patients:write");
    const { id } = await context.params;

    const existing = await prisma.patient.findFirst({
      where: { id, clinicId: ctx.clinicId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const parsed = updatePatientSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid patient update", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    if (d.status === "ARCHIVED" && !hasPermission(ctx.clinicRole, "patients:archive", ctx.permissions)) {
      return NextResponse.json({ error: "Missing patients:archive permission" }, { status: 403 });
    }

    const updated = await prisma.patient.update({
      where: { id: existing.id },
      data: {
        ...(d.firstName !== undefined ? { firstName: d.firstName.trim() } : {}),
        ...(d.lastName !== undefined ? { lastName: d.lastName.trim() } : {}),
        ...(d.dateOfBirth !== undefined
          ? { dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth) : null }
          : {}),
        ...(d.phone !== undefined ? { phone: d.phone.trim() } : {}),
        ...(d.email !== undefined ? { email: d.email ? d.email.trim() : null } : {}),
        ...(d.address !== undefined ? { address: d.address } : {}),
        ...(d.city !== undefined ? { city: d.city } : {}),
        ...(d.preferredLanguage !== undefined ? { preferredLanguage: d.preferredLanguage } : {}),
        ...(d.emergencyContactName !== undefined ? { emergencyContactName: d.emergencyContactName } : {}),
        ...(d.emergencyContactPhone !== undefined ? { emergencyContactPhone: d.emergencyContactPhone } : {}),
        ...(d.assignedDentistId !== undefined ? { assignedDentistId: d.assignedDentistId } : {}),
        ...(d.status !== undefined
          ? { status: d.status, archivedAt: d.status === "ARCHIVED" ? new Date() : null }
          : {}),
        ...(d.administrativeNotes !== undefined ? { administrativeNotes: d.administrativeNotes } : {}),
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "PATIENT_UPDATE",
      resourceType: "Patient",
      resourceId: existing.id,
      metadata: { fields: Object.keys(d) },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ patient: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
