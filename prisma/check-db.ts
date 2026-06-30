import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    process.env[match[1]] = match[2].trim().replace(/^"|"$/g, "");
  }
}

async function main() {
  loadEnv();
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  await client.connect();

  for (const table of ["Admin", "Product", "Campaign", "Customer", "Order", "OrderItem"]) {
    const result = await client.query(`SELECT count(*)::int AS count FROM "${table}"`);
    console.log(`${table}=${result.rows[0].count}`);
  }

  await client.end();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
