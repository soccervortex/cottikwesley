import { DatabaseSync } from "node:sqlite";

/** Minimal better-sqlite3 compatible wrapper around the built-in node:sqlite (no native build). */
type Param = string | number | bigint | null | Uint8Array;
const norm = (a: unknown[]): Param[] => a.map((v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : (v as Param)));

export class Statement {
  constructor(private s: ReturnType<DatabaseSync["prepare"]>) {}
  get(...a: unknown[]) { const r = this.s.get(...norm(a)); return r ? { ...r } : r; }
  all(...a: unknown[]) { return this.s.all(...norm(a)).map((r) => ({ ...r })) as any[]; }
  run(...a: unknown[]) { const r = this.s.run(...norm(a)); return { changes: Number(r.changes), lastInsertRowid: r.lastInsertRowid }; }
}

export class Database {
  private d: DatabaseSync;
  private depth = 0;
  constructor(file: string) { this.d = new DatabaseSync(file); }
  prepare(sql: string) { return new Statement(this.d.prepare(sql)); }
  exec(sql: string) { this.d.exec(sql); return this; }
  pragma(p: string) { return this.d.prepare(`PRAGMA ${p}`).all(); }
  transaction<A extends unknown[], R>(fn: (...a: A) => R) {
    return (...a: A): R => {
      const outer = this.depth === 0;
      const sp = `sp${this.depth}`;
      this.d.exec(outer ? "BEGIN" : `SAVEPOINT ${sp}`);
      this.depth++;
      try {
        const r = fn(...a);
        this.depth--;
        this.d.exec(outer ? "COMMIT" : `RELEASE ${sp}`);
        return r;
      } catch (e) {
        this.depth--;
        this.d.exec(outer ? "ROLLBACK" : `ROLLBACK TO ${sp}; RELEASE ${sp}`);
        throw e;
      }
    };
  }
  close() { this.d.close(); }
}
export type { Database as DB };
