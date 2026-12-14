import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { getSessionSecretKey } from "./session-secret";

export const SESSION_COOKIE_NAME = "dentora_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export interface SessionJwtPayload {
  sid: string;
  sub: string;
}

export async function createSession(params: {
  userId: string;
  activeClinicId: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ token: string; sessionId: string; expiresAt: Date }> {
  const secretKey = getSessionSecretKey();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  const session = await prisma.session.create({
    data: {
      userId: params.userId,
      activeClinicId: params.activeClinicId,
      tokenHash,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      expiresAt,
    },
  });

  const jwt = await new SignJWT({
    sid: session.id,
    sub: params.userId,
    jti: rawToken,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(secretKey);

  return { token: jwt, sessionId: session.id, expiresAt };
}

export async function verifySessionJwt(
  jwtToken: string,
): Promise<{ sessionId: string; userId: string; rawJti: string } | null> {
  try {
    const { payload } = await jwtVerify(jwtToken, getSessionSecretKey(), { algorithms: ["HS256"] });
    if (
      typeof payload.sid !== "string" ||
      typeof payload.sub !== "string" ||
      typeof payload.jti !== "string"
    ) {
      return null;
    }
    return {
      sessionId: payload.sid,
      userId: payload.sub,
      rawJti: payload.jti,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function revokeSessionById(sessionId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
