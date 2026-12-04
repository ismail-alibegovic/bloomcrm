import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { getEffectivePermissions } from "@/lib/auth/rbac";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/audit/logger";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  const limit = checkRateLimit({
    key: `login:${ip}`,
    limit: 25,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again shortly." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid email and password are required" },
      { status: 400 },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      fullName: true,
      preferredLocale: true,
      isPlatformAdmin: true,
      isActive: true,
      passwordHash: true,
      memberships: {
        where: {
          isActive: true,
          clinic: { status: { in: ["ACTIVE", "TRIAL"] } },
        },
        select: {
          role: true,
          customPermissions: true,
          clinic: {
            select: {
              id: true,
              name: true,
              slug: true,
              timezone: true,
              currency: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user || !user.isActive) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  const passwordValid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!passwordValid) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  const activeMembership = user.memberships[0] ?? null;
  const defaultClinicId = activeMembership?.clinic.id ?? null;
  const userAgent = req.headers.get("user-agent");

  const { token, expiresAt } = await createSession({
    userId: user.id,
    activeClinicId: defaultClinicId,
    ipAddress: ip,
    userAgent,
  });

  await Promise.all([
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
    setSessionCookie(token, expiresAt),
    recordAuditLog({
      clinicId: defaultClinicId,
      actorId: user.id,
      action: "USER_LOGIN",
      resourceType: "User",
      resourceId: user.id,
      ipAddress: ip,
      userAgent,
    }),
  ]);

  const preferredLocale = user.preferredLocale === "en" ? "en" : "bs";

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      preferredLocale,
      isPlatformAdmin: user.isPlatformAdmin,
      activeClinicId: defaultClinicId,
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
      memberships: user.memberships.map((m) => ({
        clinicId: m.clinic.id,
        clinicName: m.clinic.name,
        clinicSlug: m.clinic.slug,
        role: m.role,
      })),
    },
  });
}
