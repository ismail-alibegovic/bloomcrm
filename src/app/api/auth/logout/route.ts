import { NextResponse } from "next/server";
import { getSessionContext, authErrorResponse } from "@/lib/tenant/context";
import { clearSessionCookie, revokeSessionById } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/logger";

export async function POST() {
  try {
    const ctx = await getSessionContext();
    if (ctx) {
      await revokeSessionById(ctx.sessionId);
      await recordAuditLog({
        clinicId: ctx.clinicId,
        actorId: ctx.userId,
        action: "USER_LOGOUT",
        resourceType: "Session",
        resourceId: ctx.sessionId,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });
    }
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
