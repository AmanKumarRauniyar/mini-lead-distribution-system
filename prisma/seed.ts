import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const SERVICES = ["Service 1", "Service 2", "Service 3"];
const PROVIDERS = Array.from({ length: 8 }, (_, i) => `Provider ${i + 1}`);
const MONTHLY_QUOTA = 10;

async function main() {
  console.log("Seeding database...");

  for (const name of SERVICES) {
    await prisma.service.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  for (const name of PROVIDERS) {
    await prisma.provider.upsert({
      where: { name },
      update: {
        monthlyQuota: MONTHLY_QUOTA,
        remainingQuota: MONTHLY_QUOTA,
      },
      create: {
        name,
        monthlyQuota: MONTHLY_QUOTA,
        remainingQuota: MONTHLY_QUOTA,
      },
    });
  }

  const services = await prisma.service.findMany();
  for (const service of services) {
    await prisma.allocationState.upsert({
      where: { serviceId: service.id },
      update: {},
      create: {
        serviceId: service.id,
        lastAssignedProviderIndex: -1,
      },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
