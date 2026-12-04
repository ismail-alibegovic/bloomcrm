import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireTenantPermission, authErrorResponse } from "@/lib/tenant/context";

const checkSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireTenantPermission("patients:read");
    const parsed = checkSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ duplicates: [] });
    }
    const { firstName, lastName, phone, dateOfBirth } = parsed.data;

    const matches = await prisma.patient.findMany({
      where: {
        clinicId: ctx.clinicId,
        status: { not: "ARCHIVED" },
        OR: [
          {
            AND: [
              { firstName: { equals: firstName.trim(), mode: "insensitive" } },
              { lastName: { equals: lastName.trim(), mode: "insensitive" } },
            ],
          },
          ...(phone && phone.trim().length >= 6
            ? [{ phone: { contains: phone.trim() } }]
            : []),
        ],
      },
      select: {
        id: true,
        patientNumber: true,
        firstName: true,
        lastName: true,
        phone: true,
        dateOfBirth: true,
      },
      take: 5,
    });

    const filtered = matches.filter((m) => {
      if (dateOfBirth && m.dateOfBirth) {
        return m.dateOfBirth.toISOString().slice(0, 10) === dateOfBirth;
      }
      return true;
    });

    return NextResponse.json({ duplicates: filtered });
  } catch (err) {
    return authErrorResponse(err);
  }
}
