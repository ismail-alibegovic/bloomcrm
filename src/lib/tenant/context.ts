import { cache } from "react";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import type { ClinicRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  hasPermission,
  getEffectivePermissions,
  type Permission,
} from "@/lib/auth/rbac";
import {
  SESSION_COOKIE_NAME,
  hashToken,
  verifySessionJwt,
} from "@/lib/auth/session";

export interface AuthenticatedContext {
  sessionId: string;
  userId: string;
  email: string;
  fullName: string;
  preferredLocale: "bs" | "en";
  isPlatformAdmin: boolean;
  clinicId: string | null;
  clinicName: string | null;
  clinicTimezone: string;
  clinicCurrency: string;
  clinicRole: ClinicRole | null;
  permissions: Permission[];
  memberships: Array<{
    clinicId: string;
    clinicName: string;
    clinicSlug: string;
    role: ClinicRole;
  }>;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface TenantContext extends AuthenticatedContext {
  clinicId: string;
  clinicName: string;
  clinicRole: ClinicRole;
}

export class AuthError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 401, code = "UNAUTHORIZED") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function authErrorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status },
    );
  }
  console.error("Unhandled API error:", err instanceof Error ? err.message : "unknown");
  return NextResponse.json(
    { error: "Internal server error", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}

async function resolveSessionContext(
  token: string,
): Promise<AuthenticatedContext | null> {
  const verified = await verifySessionJwt(token);
  if (!verified) return null;

  const tokenHash = hashToken(verified.rawJti);
  const session = await prisma.session.findUnique({
    where: { id: verified.sessionId },
    select: {
      id: true,
      revokedAt: true,
      expiresAt: true,
      tokenHash: true,
      activeClinicId: true,
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          preferredLocale: true,
          isPlatformAdmin: true,
          isActive: true,
          memberships: {
            where: {
              isActive: true,
              clinic: { status: { in: ["ACTIVE", "TRIAL"] } },
            },
            select: {
              clinicId: true,
              role: true,
              customPermissions: true,
              clinic: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  timezone: true,
                  currency: true,
                  defaultLocale: true,
                },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });

  if (
    !session ||
    session.revokedAt !== null ||
    session.expiresAt.getTime() <= Date.now() ||
    session.tokenHash !== tokenHash ||
    !session.user.isActive
  ) {
    return null;
  }

  const memberships = session.user.memberships;
  const activeMembership =
    memberships.find((m) => m.clinicId === session.activeClinicId) ??
    memberships[0] ??
    null;

  const hdrs = await headers().catch(() => null);
  const ipAddress =
    hdrs?.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs?.get("x-real-ip") ||
    null;
  const userAgent = hdrs?.get("user-agent") || null;

  const preferredLocale =
    session.user.preferredLocale === "en" ? "en" : "bs";

  return {
    sessionId: session.id,
    userId: session.user.id,
    email: session.user.email,
    fullName: session.user.fullName,
    preferredLocale,
    isPlatformAdmin: session.user.isPlatformAdmin,
    clinicId: activeMembership?.clinic.id ?? null,
    clinicName: activeMembership?.clinic.name ?? null,
    clinicTimezone: activeMembership?.clinic.timezone ?? "Europe/Sarajevo",
    clinicCurrency: activeMembership?.clinic.currency ?? "BAM",
    clinicRole: activeMembership?.role ?? null,
    permissions: activeMembership
      ? getEffectivePermissions(
          activeMembership.role,
          activeMembership.customPermissions,
        )
      : [],
    memberships: memberships.map((m) => ({
      clinicId: m.clinic.id,
      clinicName: m.clinic.name,
      clinicSlug: m.clinic.slug,
      role: m.role,
    })),
    ipAddress,
    userAgent,
  };
}

const getSessionFromCookieCached = cache(async (): Promise<AuthenticatedContext | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return resolveSessionContext(token);
});

export async function getSessionContext(
  explicitToken?: string,
): Promise<AuthenticatedContext | null> {
  if (explicitToken) {
    return resolveSessionContext(explicitToken);
  }
  return getSessionFromCookieCached();
}

export async function requireAuth(
  explicitToken?: string,
): Promise<AuthenticatedContext> {
  const ctx = await getSessionContext(explicitToken);
  if (!ctx) {
    throw new AuthError("Authentication required", 401, "UNAUTHORIZED");
  }
  return ctx;
}

export async function requireTenantPermission(
  permission: Permission,
  explicitToken?: string,
): Promise<TenantContext> {
  const ctx = await requireAuth(explicitToken);
  if (!ctx.clinicId || !ctx.clinicName || !ctx.clinicRole) {
    throw new AuthError(
      "Active clinic membership required",
      403,
      "NO_ACTIVE_CLINIC",
    );
  }
  if (!hasPermission(ctx.clinicRole, permission, ctx.permissions)) {
    throw new AuthError(
      `Missing permission: ${permission}`,
      403,
      "FORBIDDEN",
    );
  }
  return ctx as TenantContext;
}

export async function requirePlatformAdmin(
  explicitToken?: string,
): Promise<AuthenticatedContext> {
  const ctx = await requireAuth(explicitToken);
  if (!ctx.isPlatformAdmin) {
    throw new AuthError(
      "Platform administrator access required",
      403,
      "FORBIDDEN_PLATFORM_ADMIN",
    );
  }
  return ctx;
}
