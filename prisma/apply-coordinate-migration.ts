import fs from "node:fs";
import { Client } from "pg";

function loadEnv() {
  if (!fs.existsSync(".env")) return;

  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;

    process.env[match[1]] = match[2].trim().replace(/^"|"$/g, "");
  }
}

async function main() {
  loadEnv();
  const connectionStrings = [process.env.DIRECT_URL, process.env.DATABASE_URL].filter(Boolean) as string[];

  if (!connectionStrings.length) {
    throw new Error("DATABASE_URL o DIRECT_URL no esta configurado.");
  }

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
      const message = error instanceof Error ? error.message : "error sin detalle";
      console.warn(`No se pudo conectar a ${url.hostname}:${url.port || "5432"} (${message})`);
    }
  }

  if (!client) {
    throw new Error("No se pudo conectar a Supabase.");
  }

  await client.query('ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "addressLat" DOUBLE PRECISION');
  await client.query('ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "addressLng" DOUBLE PRECISION');
  await client.end();
  console.log("Columnas addressLat/addressLng listas.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
