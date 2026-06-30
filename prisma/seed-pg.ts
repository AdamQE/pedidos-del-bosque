import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { Client } from "pg";

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;

    const [, key, rawValue] = match;
    const value = rawValue.trim().replace(/^"|"$/g, "");
    process.env[key] = value;
  }
}

function cuidLike() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
}

async function main() {
  loadEnv();

  const connectionString = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL o DIRECT_URL no está configurado.");
  }

  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false }
  });

  await client.connect();

  const email = process.env.ADMIN_EMAIL ?? "admin@delbosque.bo";
  const password = process.env.ADMIN_PASSWORD ?? "cambia-esta-clave";
  const passwordHash = await bcrypt.hash(password, 12);

  await client.query(
    `INSERT INTO "Admin" ("id", "email", "passwordHash")
     VALUES ($1, $2, $3)
     ON CONFLICT ("email")
     DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash"`,
    [cuidLike(), email, passwordHash]
  );

  await client.query(
    `INSERT INTO "Product" ("id", "name", "price", "isActive", "updatedAt")
     VALUES ($1, $2, 45, true, now())
     ON CONFLICT ("name")
     DO UPDATE SET "price" = 45, "isActive" = true, "updatedAt" = now()`,
    [cuidLike(), "Galletas de Chocolate con Almendra"]
  );

  await client.query(
    `INSERT INTO "Product" ("id", "name", "price", "isActive", "updatedAt")
     VALUES ($1, $2, 45, true, now())
     ON CONFLICT ("name")
     DO UPDATE SET "price" = 45, "isActive" = true, "updatedAt" = now()`,
    [cuidLike(), "Galletas de Avena con chispas de chocolate"]
  );

  await client.end();
  console.log("Seed aplicado en Supabase.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
