import "dotenv/config";
import { bootstrapRuntime, buildServer } from "./server.js";

async function start() {
  await bootstrapRuntime();
  const app = await buildServer();

  const port = Number(process.env.API_PORT ?? 4000);
  const host = process.env.API_HOST ?? "0.0.0.0";

  await app.listen({ port, host });
  app.log.info(`A-Destek API listening on http://${host}:${port}`);
  app.log.info(`OpenAPI docs available at http://${host}:${port}/docs`);
}

start().catch((err) => {
  console.error("Failed to start A-Destek API:", err);
  process.exit(1);
});
