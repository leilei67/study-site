import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import * as schema from "./schema";

// Everything is on this computer: an embedded Postgres (PGlite) in .data/pglite. Only one server may open it at a time.
type DB = PgliteDatabase<typeof schema>;

async function connect(): Promise<DB> {
  const dir = path.join(process.cwd(), ".data", "pglite");
  mkdirSync(dir, { recursive: true });
  const db = drizzle({ client: new PGlite(dir), schema });
  await migrate(db);
  // A Claude job cannot outlive the server that started it.
  const stopped = { job: "error", jobError: "The server stopped before Claude finished. Try again." };
  await db.update(schema.chats).set(stopped).where(eq(schema.chats.job, "running"));
  return db;
}

async function migrate(db: DB) {
  for (const stmt of schema.SCHEMA_SQL) await db.execute(sql.raw(stmt));
}

const VERSION = schema.SCHEMA_SQL.join(";");

export function getDb(): Promise<DB> {
  const g = globalThis as unknown as { __db?: Promise<DB>; __dbVersion?: string };
  if (!g.__db || g.__dbVersion !== VERSION) {
    // The dev server keeps its connection when code reloads, so new columns must be added to the open database.
    const open = g.__db;
    g.__dbVersion = VERSION;
    g.__db = open ? open.then(async (db) => { await migrate(db); return db; }) : connect();
    g.__db.catch(() => { g.__db = open; g.__dbVersion = undefined; }); // retry on the next request
  }
  return g.__db;
}

export { schema };
