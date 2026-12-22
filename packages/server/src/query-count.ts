import type { Sql } from "./accounts.ts";

/**
 * An Sql that counts its queries as D1 counts them toward an invocation's 1,000: a statement asked alone is one, and a batch (`batch`,
 * `read`) is one, whatever it holds (Cloudflare's D1 limits). Counters nest: the 15-minute run counts all its jobs on one (index.ts
 * `scheduled`), and each job its own part on another over it.
 */
export function counted(sql: Sql): { sql: Sql; used: () => number } {
  let n = 0;
  const read = sql.read?.bind(sql);
  return {
    sql: {
      run: (q, ...p) => (n++, sql.run(q, ...p)),
      first: (q, ...p) => (n++, sql.first(q, ...p)),
      all: (q, ...p) => (n++, sql.all(q, ...p)),
      batch: (st) => ((n += st.length ? 1 : 0), sql.batch(st)),
      ...(read ? { read: (st) => (n++, read(st)) } : {}),
    },
    used: () => n,
  };
}
