/** Runs once at server start: opens the database, runs the idempotent migrations and loads the catalog in the background. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { db } = await import("./lib/db");
    db();
  }
}
