import "dotenv/config";

import { auth } from "../src/lib/auth";
import { prisma } from "../src/lib/prisma";

async function bootstrapOwner() {
  const name = process.env.INITIAL_OWNER_NAME?.trim() ?? "";
  const email = process.env.INITIAL_OWNER_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.INITIAL_OWNER_PASSWORD ?? "";

  if (name.length < 2 || name.length > 120) {
    throw new Error("INITIAL_OWNER_NAME must be between 2 and 120 characters.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Set a valid INITIAL_OWNER_EMAIL.");
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error(
      "INITIAL_OWNER_PASSWORD must contain 8 to 128 characters.",
    );
  }

  const passwordHash = await (await auth.$context).password.hash(password);

  await prisma.$transaction(
    async (tx) => {
      if ((await tx.user.count()) !== 0) {
        throw new Error(
          "Owner bootstrap is only available before the first user is created.",
        );
      }

      const owner = await tx.user.create({
        data: {
          name,
          email,
          emailVerified: true,
          role: "OWNER",
        },
        select: { id: true },
      });

      await tx.account.create({
        data: {
          accountId: owner.id,
          providerId: "credential",
          userId: owner.id,
          password: passwordHash,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  console.info(`Initial Owner account created for ${email}.`);
}

bootstrapOwner()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Owner bootstrap failed.",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
