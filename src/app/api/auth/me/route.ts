import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/tenant/context";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json({
    user: {
      id: ctx.userId,
      email: ctx.email,
      fullName: ctx.fullName,
      preferredLocale: ctx.preferredLocale,
      isPlatformAdmin: ctx.isPlatformAdmin,
      clinicId: ctx.clinicId,
      clinicName: ctx.clinicName,
      clinicTimezone: ctx.clinicTimezone,
      clinicCurrency: ctx.clinicCurrency,
      clinicRole: ctx.clinicRole,
      permissions: ctx.permissions,
      memberships: ctx.memberships,
    },
  });
}
