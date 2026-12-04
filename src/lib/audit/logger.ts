import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface AuditLogInput {
  clinicId?: string | null;
  actorId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Records an immutable audit trail entry.
 * Callers must pass only non-PHI metadata (IDs, field names, statuses, amounts).
 */
export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        clinicId: input.clinicId ?? null,
        actorId: input.actorId ?? null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        metadata: input.metadata ?? undefined,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  } catch (err) {
    console.error(
      "Failed to write audit log:",
      err instanceof Error ? err.message : "unknown",
    );
  }
}
