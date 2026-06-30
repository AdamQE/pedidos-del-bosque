import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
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

async function main() {
  loadEnv();

  const connectionStrings = [process.env.DIRECT_URL, process.env.DATABASE_URL].filter(Boolean) as string[];
  if (!connectionStrings.length) {
    throw new Error("DATABASE_URL o DIRECT_URL no está configurado.");
  }

  const migrationName = "20260629142000_init_supabase";
  const migrationPath = path.join(process.cwd(), "prisma", "migrations", migrationName, "migration.sql");
  const migrationSql = fs.readFileSync(migrationPath, "utf8");
  const checksum = crypto.createHash("sha256").update(migrationSql).digest("hex");

  let client: Client | null = null;

  for (const connectionString of connectionStrings) {
    try {
      client = new Client({
        connectionString,
        ssl: { rejectUnauthorized: false }
      });
      await client.connect();
      break;
    } catch (error) {
      await client?.end().catch(() => undefined);
      client = null;
      const url = new URL(connectionString);
      const err = error as Error & { code?: string };
      const message = err.message || err.code || "error sin detalle";
      console.warn(`No se pudo conectar a ${url.hostname}:${url.port || "5432"} (${message})`);
    }
  }

  if (!client) {
    throw new Error("No se pudo conectar a Supabase con DIRECT_URL ni DATABASE_URL.");
  }

  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" VARCHAR(36) PRIMARY KEY,
        "checksum" VARCHAR(64) NOT NULL,
        "finished_at" TIMESTAMPTZ,
        "migration_name" VARCHAR(255) NOT NULL,
        "logs" TEXT,
        "rolled_back_at" TIMESTAMPTZ,
        "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      )
    `);

    const existing = await client.query(`SELECT to_regclass('"Admin"') AS table_name`);
    const migrationApplied = await client.query(
      `SELECT 1 FROM "_prisma_migrations" WHERE "migration_name" = $1 AND "rolled_back_at" IS NULL LIMIT 1`,
      [migrationName]
    );

    if (!existing.rows[0]?.table_name) {
      await client.query(migrationSql);
    }

    if (!migrationApplied.rowCount) {
      await client.query(
        `INSERT INTO "_prisma_migrations"
          ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
         VALUES ($1, $2, now(), $3, NULL, NULL, now(), 1)`,
        [crypto.randomUUID(), checksum, migrationName]
      );
    }

    await client.query("COMMIT");
    console.log("Migración aplicada en Supabase.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
