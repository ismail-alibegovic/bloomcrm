import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { BRAND_CONFIG } from "@/config/brand";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      service: BRAND_CONFIG.productName,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, service: BRAND_CONFIG.productName },
      { status: 503 },
    );
  }
}
