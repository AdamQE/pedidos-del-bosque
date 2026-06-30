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
  const result = await client.query(`
    SELECT
      "name",
      "isActive",
      "startsAt",
      "endsAt",
      "maxOrders",
      now() AS "dbNow",
      ("startsAt" <= now()) AS "started",
      ("endsAt" > now()) AS "notEnded"
    FROM "Campaign"
    ORDER BY "createdAt" DESC
    LIMIT 5
  `);

  console.log(JSON.stringify(result.rows, null, 2));
  await client.end();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
