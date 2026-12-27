import "dotenv/config";
import { ensureDatabaseSchema, pool } from "./index.js";

async function run() {
  await ensureDatabaseSchema();
  await pool.end();
  console.log("Database schema verified.");
}

run().catch((err) => {
  console.error("Database bootstrap failed:", err);
  process.exit(1);
});
