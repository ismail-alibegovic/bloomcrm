import "dotenv/config";
import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { hashPassword } from "../src/lib/auth/password";

const inputSchema = z.object({
  clinicName: z.string().trim().min(2).max(160),
  clinicSlug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  email: z.string().trim().toLowerCase().email(),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(20).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
});

async function main() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false" || !process.env.DATABASE_URL) {
    throw new Error("Set NEXT_PUBLIC_DEMO_MODE=false and point DATABASE_URL at a dedicated private database.");
  }

  let input: z.infer<typeof inputSchema>;
  try {
    if (process.stdin.isTTY) throw new Error("Pipe JSON on stdin");
    let json = "";
    for await (const chunk of process.stdin.setEncoding("utf8")) {
      json += chunk;
      if (json.length > 4096) throw new Error("Input too large");
    }
    input = inputSchema.parse(JSON.parse(json));
  } catch {
    throw new Error("Pass valid clinicName, clinicSlug, email, fullName and a strong password as JSON on stdin.");
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(input.password);
    await prisma.$transaction(async (tx) => {
      // Only bootstrap a fresh migrated database. Do not alter or share the demo database.
      if ((await tx.clinic.count()) !== 0 || (await tx.user.count()) !== 0) {
        throw new Error("NOT_EMPTY");
      }
      const clinic = await tx.clinic.create({
        data: {
          name: input.clinicName, slug: input.clinicSlug, email: input.email,
          subscription: { create: { plan: "STARTER", maxSeats: 5, maxChairs: 3 } },
          chairs: { create: { name: "Stolica 1", color: "#65744D", sortOrder: 1 } },
        },
        select: { id: true },
      });
      const owner = await tx.user.create({
        data: { email: input.email, fullName: input.fullName, passwordHash, isPlatformAdmin: false },
        select: { id: true },
      });
      await tx.clinicMembership.create({ data: { clinicId: clinic.id, userId: owner.id, role: "OWNER" } });
      await tx.staffProfile.create({
        data: { clinicId: clinic.id, userId: owner.id, title: "Dr. stom.", isBookable: true, color: "#65744D" },
      });
      await tx.auditLog.create({
        data: { clinicId: clinic.id, actorId: owner.id, action: "PRIVATE_CLINIC_BOOTSTRAP", resourceType: "Clinic", resourceId: clinic.id },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    console.log("Private clinic and owner created. No invitations or patient records were created.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "";
  const known = message === "NOT_EMPTY"
    ? "Refused: database already contains a clinic or a user."
    : message.startsWith("Set NEXT_PUBLIC") || message.startsWith("Pass valid")
      ? message
      : "Provisioning failed. Verify the isolated database and applied migrations.";
  console.error(known);
  process.exitCode = 1;
});
