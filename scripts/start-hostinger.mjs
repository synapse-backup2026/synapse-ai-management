import { fileURLToPath } from "node:url";
import { migrateDatabase } from "../runtime/postgres.mjs";

const started = Date.now();
const log = (message) => console.info(`[synapse-start] ${message} (+${Date.now() - started}ms)`);

async function start() {
  log(`Node ${process.version}; validating runtime configuration`);
  const publicOrigin = process.env.SYNAPSE_PUBLIC_ORIGIN;
  const parsedOrigin = publicOrigin ? URL.parse(publicOrigin) : null;
  if (!parsedOrigin || !["http:", "https:"].includes(parsedOrigin.protocol) || parsedOrigin.origin !== publicOrigin) {
    throw new Error("SYNAPSE_PUBLIC_ORIGIN must be an absolute HTTP(S) origin without a path or trailing slash.");
  }

  log("opening PostgreSQL and checking migrations");
  // A stalled connection or lock must not leave the platform waiting indefinitely.
  const deadline = setTimeout(() => {
    console.error("[synapse-start] PostgreSQL startup exceeded 60 seconds; exiting before opening the HTTP listener.");
    process.exit(1);
  }, 60_000);
  try {
    await migrateDatabase(fileURLToPath(new URL("../runtime/postgres/", import.meta.url)), log);
  } finally {
    clearTimeout(deadline);
  }
  log("PostgreSQL ready; starting Next.js");
  const cli = new URL("../node_modules/next/dist/bin/next", import.meta.url);
  process.argv.splice(1, 1, fileURLToPath(cli), "start");
  await import(cli.href);
}

start().catch((error) => {
  const code = error?.cause?.code ?? error?.code;
  const safeCode = typeof code === "string" && /^[A-Z0-9_]+$/.test(code) ? ` (${code})` : "";
  // Connection errors can contain credentials or database addresses.
  const message = error?.message?.startsWith("SYNAPSE_PUBLIC_ORIGIN must ")
    ? error.message
    : "Startup failed; check the last completed phase.";
  console.error(`[synapse-start] ${message}${safeCode}`);
  process.exitCode = 1;
});
