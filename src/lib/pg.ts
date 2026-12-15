import { AsyncLocalStorage } from "node:async_hooks";
import pg from "pg";

/** Thin async layer over PostgreSQL (node-postgres, or embedded PGlite when DATABASE_URL is missing).
 *  Call sites use prepare(sql).get/all/run with ? placeholders. A few SQLite spellings are rewritten here so the SQL stays short. */
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => parseFloat(v));

type Res = { rows: any[]; rowCount: number };
export type Exec = (sql: string, params?: unknown[]) => Promise<Res>;
const ID_TABLES = new Set(["users", "mods", "versions", "comments", "reports", "takedowns", "payouts", "mod_images", "claims", "claim_objections", "sync_queue", "devices"]);

export function translate(sql: string): string {
  let s = sql
    .replace(/datetime\('now'\)/g, "mp_now()")
    .replace(/\bdate\('now'/g, "mp_date('now'")
    .replace(/\s+COLLATE NOCASE/gi, "")
    .replace(/\bLIKE\b/g, "ILIKE");
  if (/^\s*INSERT OR IGNORE INTO/i.test(s)) {
    s = s.replace(/INSERT OR IGNORE INTO/i, "INSERT INTO");
    s = /\sRETURNING\s/i.test(s) ? s.replace(/\sRETURNING\s/i, " ON CONFLICT DO NOTHING RETURNING ") : s + " ON CONFLICT DO NOTHING";
  }
  let out = "", n = 0, q = false;
  for (const ch of s) { if (ch === "'") q = !q; out += ch === "?" && !q ? `$${++n}` : ch; }
  return out;
}
const norm = (a: unknown[]) => a.map((v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v));

export class Statement {
  constructor(private d: Database, private sql: string) {}
  async get(...a: unknown[]) { return (await this.d.run(this.sql, a)).rows[0] as any; }
  async all(...a: unknown[]) { return (await this.d.run(this.sql, a)).rows as any[]; }
  async run(...a: unknown[]) {
    let sql = this.sql;
    const m = /^\s*INSERT\s+INTO\s+(\w+)/i.exec(sql) || /^\s*INSERT\s+OR\s+\w+\s+INTO\s+(\w+)/i.exec(sql);
    const wantId = !!m && ID_TABLES.has(m[1].toLowerCase()) && !/RETURNING/i.test(sql);
    if (wantId) sql += " RETURNING id";
    const r = await this.d.run(sql, a);
    return { changes: r.rowCount, lastInsertRowid: wantId ? r.rows[0]?.id : undefined };
  }
}

export class Database {
  private als = new AsyncLocalStorage<Exec>();
  constructor(
    private ready: Promise<Exec>,
    private lock: <T>(f: () => Promise<T>) => Promise<T>,
    private begin: <T>(f: (x: Exec) => Promise<T>) => Promise<T>,
  ) {}
  async run(sql: string, params: unknown[] = []) {
    const tx = this.als.getStore();
    const t = translate(sql), p = norm(params);
    if (tx) return tx(t, p);
    const ex = await this.ready;
    return this.lock(() => ex(t, p));
  }
  prepare(sql: string) { return new Statement(this, sql); }
  async exec(sql: string) { const ex = await this.ready; await this.lock(() => ex(sql)); }
  /** Runs fn in one transaction. Queries made inside fn (same async context) join it; nested calls join the outer one. */
  async tx<R>(fn: () => Promise<R>): Promise<R> {
    if (this.als.getStore()) return fn();
    await this.ready;
    return this.begin((x) => this.als.run(x, fn));
  }
}
export type DB = Database;
