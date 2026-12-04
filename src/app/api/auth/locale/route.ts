import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getSessionContext, authErrorResponse } from "@/lib/tenant/context";

const localeSchema = z.object({
  locale: z.enum(["bs", "en"]),
});

export async function PATCH(req: NextRequest) {
  try {
    const parsed = localeSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid locale" }, { status: 400 });
    }

    const ctx = await getSessionContext();
    if (ctx) {
      await prisma.user.update({
        where: { id: ctx.userId },
        data: { preferredLocale: parsed.data.locale },
      });
    }

    const cookieStore = await cookies();
    cookieStore.set("dentora_locale", parsed.data.locale, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });

    return NextResponse.json({ ok: true, locale: parsed.data.locale });
  } catch (err) {
    return authErrorResponse(err);
  }
}
