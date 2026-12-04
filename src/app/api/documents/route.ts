import { NextRequest, NextResponse } from "next/server";
import type { DocumentCategory } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";
import { savePrivateFile, validateUploadBuffer } from "@/lib/storage/private-storage";
import { recordAuditLog } from "@/lib/audit/logger";

const VALID_CATEGORIES = new Set<DocumentCategory>([
  "XRAY",
  "CLINICAL_PHOTO",
  "CONSENT_FORM",
  "REFERRAL",
  "TREATMENT_PLAN",
  "EXTERNAL_MEDICAL",
  "OTHER",
]);

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("documents:read");
    const patientId = req.nextUrl.searchParams.get("patientId");
    const category = req.nextUrl.searchParams.get("category");

    const documents = await prisma.patientDocument.findMany({
      where: {
        clinicId: ctx.clinicId,
        archivedAt: null,
        ...(patientId ? { patientId } : {}),
        ...(category && VALID_CATEGORIES.has(category as DocumentCategory)
          ? { category: category as DocumentCategory }
          : {}),
      },
      include: {
        patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true } },
        uploadedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ documents });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("documents:write");
    const formData = await req.formData();

    const file = formData.get("file");
    const patientId = String(formData.get("patientId") || "");
    const title = String(formData.get("title") || "").trim();
    const categoryRaw = String(formData.get("category") || "OTHER") as DocumentCategory;
    const notes = formData.get("notes") ? String(formData.get("notes")) : null;
    const encounterId = formData.get("encounterId") ? String(formData.get("encounterId")) : null;

    if (!(file instanceof File) || !patientId || !title) {
      return NextResponse.json(
        { error: "File, patientId, and title are required" },
        { status: 400 },
      );
    }

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId: ctx.clinicId },
      select: { id: true },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : "OTHER";
    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateUploadBuffer({
      buffer,
      declaredMimeType: file.type,
    });

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const ext =
      validation.mimeType === "application/pdf"
        ? "pdf"
        : validation.mimeType === "image/png"
          ? "png"
          : validation.mimeType === "image/webp"
            ? "webp"
            : "jpg";

    const storageKey = await savePrivateFile({
      clinicId: ctx.clinicId,
      buffer,
      extension: ext,
    });

    const doc = await prisma.patientDocument.create({
      data: {
        clinicId: ctx.clinicId,
        patientId,
        encounterId,
        category,
        title,
        notes,
        fileName: file.name.slice(0, 180),
        mimeType: validation.mimeType,
        fileSize: buffer.length,
        storageKey,
        scanStatus: "CLEAN",
        uploadedById: ctx.userId,
      },
      include: {
        patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true } },
        uploadedBy: { select: { id: true, fullName: true } },
      },
    });

    await recordAuditLog({
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action: "DOCUMENT_UPLOAD",
      resourceType: "PatientDocument",
      resourceId: doc.id,
      metadata: { patientId, category, mimeType: doc.mimeType, fileSize: doc.fileSize },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
