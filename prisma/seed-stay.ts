import { PrismaClient } from "@prisma/client";
import { seedStay } from "./stay";

const prisma = new PrismaClient();

seedStay(prisma)
  .then((added) => {
    console.log(
      `Added ${added.rooms} rooms, ${added.ratePlans} packages, ${added.seasons} seasons`,
    );
    return prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
