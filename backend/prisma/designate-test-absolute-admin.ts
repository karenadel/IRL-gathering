import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

// Deliberately test-DB-only: a production owner must designate their own admin
// through a separately reviewed procedure, not inherit a test email or seed ID.
const testUrl = process.env.TEST_DATABASE_URL;
const normalUrl = process.env.DATABASE_URL;
const email = process.env.ABSOLUTE_ADMIN_EMAIL;
function identity(url: string) {
  const parsed = new URL(url);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "").toLowerCase()}:${parsed.port}${parsed.pathname}:${parsed.searchParams.get("schema") ?? "public"}`;
}

if (
  process.env.TEST_DATABASE_ISOLATED !== "yes" ||
  !testUrl ||
  !normalUrl ||
  identity(testUrl) === identity(normalUrl) ||
  !email
) {
  throw new Error(
    "Explicit ABSOLUTE_ADMIN_EMAIL and a distinct isolated TEST_DATABASE_URL are required",
  );
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: testUrl }),
});
async function main() {
  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { email },
        select: {
          userId: true,
          role: true,
          accountState: true,
          administrator: { select: { isAbsolute: true } },
        },
      });
      if (
        !target ||
        target.role !== "administrator" ||
        target.accountState !== "active" ||
        !target.administrator
      ) {
        throw new Error("Chosen account must be an existing active administrator");
      }
      const current = await tx.administrator.findFirst({
        where: { isAbsolute: true },
        select: { userId: true },
      });
      if (current && current.userId !== target.userId) {
        throw new Error("Another absolute administrator already exists; no replacement was made");
      }
      if (!current) {
        await tx.administrator.update({
          where: { userId: target.userId },
          data: { isAbsolute: true },
        });
      }
    });
    console.log("Isolated test administrator designation verified");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
