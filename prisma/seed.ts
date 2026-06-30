import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL ?? "admin@delbosque.bo";
  const password = process.env.ADMIN_PASSWORD ?? "cambia-esta-clave";

  await prisma.admin.upsert({
    where: { email },
    update: { passwordHash: await bcrypt.hash(password, 12) },
    create: { email, passwordHash: await bcrypt.hash(password, 12) }
  });

  await prisma.product.upsert({
    where: { name: "Galletas de Chocolate con Almendra" },
    update: { price: 45, isActive: true },
    create: { name: "Galletas de Chocolate con Almendra", price: 45, isActive: true }
  });

  await prisma.product.upsert({
    where: { name: "Galletas de Avena con chispas de chocolate" },
    update: { price: 45, isActive: true },
    create: { name: "Galletas de Avena con chispas de chocolate", price: 45, isActive: true }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
