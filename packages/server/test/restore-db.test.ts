import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { MUST_REST, PAUSE_VARIABLES, moment, parse, phrase, restore, type Io } from "../../../scripts/restore-plan.ts";
import { schemaParts } from "../src/accounts.ts";

// node:sqlite through require (Vite doesn't know it as a built-in yet).
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
type Db = InstanceType<typeof DatabaseSync>;

/**
 * scripts/restore-db.ts: a restore of D1 (RUNBOOK.md). Here wrangler is a stand-in over real SQLite databases with the game's own tables,
 * so every query runs, and Time Travel is copies of them by bookmark. Nothing reaches Cloudflare.
 */
const NOW = Date.parse("2026-12-21T10:00:00Z");
const AT = "2026-12-21T09:40:00.000Z";
const T = Date.parse(AT);
const mark = (n: number) => `0000008${n}-ffffffff-00004c60-390376cb1c4dd679b74a19d19f5ca5be`;

const user = (id: string, at: number) => `INSERT INTO users (id, name, created_at, last_seen) VALUES ('${id}', '${id}', ${at}, ${at})`;
const made = (...rows: string[]) => {
  const db = new DatabaseSync(":memory:");
  for (const s of schemaParts.SCHEMA) db.exec(s);
  for (const r of rows) db.exec(r);
  return db;
};

/** Bookmark 1 is the moment (Ann and Bob); 5 is now (Bob deleted his account, Cy joined). */
function world(opts: { typed?: string | null; paused?: string[] | null; broken?: string } = {}) {
  const kept: Record<string, Db> = { [mark(1)]: made(user("ann", T - 9), user("bob", T - 8)), [mark(5)]: made(user("ann", T - 9), user("cy", T + 60_000)) };
  if (opts.broken) kept[mark(5)]!.exec(`DROP TABLE ${opts.broken}`);
  let at = mark(5);
  const calls: string[] = [];
  const said: string[] = [];
  const saved: Record<string, unknown>[] = [];
  const io: Io = {
    wrangler(...a) {
      calls.push(a.join(" "));
      if (a[1] === "execute") return `a notice first\n${JSON.stringify([{ results: kept[at]!.prepare(a[a.indexOf("--command") + 1]!).all(), success: true }])}`;
      if (a[2] === "info") return JSON.stringify({ bookmark: a.includes("--timestamp") ? mark(1) : at });
      const previous_bookmark = at;
      at = a[a.indexOf("--bookmark") + 1]!;
      return JSON.stringify({ bookmark: at, previous_bookmark });
    },
    say: (l) => said.push(l),
    ask: async () => (opts.typed === undefined ? `restore hunchess to ${AT}` : opts.typed),
    status: async () => (opts.paused === null ? null : { paused: opts.paused ?? [...MUST_REST] }),
    save: (name, r) => (saved.push(r as Record<string, unknown>), `${name}.json`),
    now: () => NOW,
  };
  return { io, calls, said, saved, live: () => at, restores: () => calls.filter((c) => c.includes("time-travel restore")) };
}
const args = (...more: string[]) => parse(["--db", "hunchess", "--at", AT, ...more], NOW);

describe("restoring the database", () => {
  it("a dry run says what would be lost and changes nothing", async () => {
    const w = world();
    expect(await restore(args(), w.io)).toBe(false);
    expect(w.restores()).toEqual([]);
    expect(w.saved).toEqual([]);
    expect(w.said.join("\n")).toMatch(/THE LIVE GAME[\s\S]*3:40 AM Central[\s\S]*accounts +2 +1 since[\s\S]*Dry run: nothing was changed/);
  });

  it("restores to the bookmark it showed, keeps the way back first, and names the accounts that came back", async () => {
    const w = world();
    expect(await restore(args("--go"), w.io)).toBe(true);
    expect(w.restores()).toEqual([`d1 time-travel restore hunchess --bookmark ${mark(1)} --json`]);
    expect(w.saved[0]).toMatchObject({ undo: mark(5), target: mark(1), accounts: ["ann", "cy"] });
    expect(w.saved.at(-1)).toMatchObject({ undo: mark(5), returned: ["bob"] });
    // The line it prints undoes it.
    const undo = w.said.join("\n").match(/restore-db\.ts (--db .+)$/m)![1]!.split(" ");
    const o = parse(undo, NOW);
    await restore(o, { ...w.io, ask: async () => phrase(o) });
    expect(w.live()).toBe(mark(5));
  });

  it("refuses the live game while any part still runs, or the line isn't typed", async () => {
    for (const [opts, why] of [
      [{ paused: MUST_REST.filter((p) => p !== "shop") }, /pause the game first/],
      [{ typed: "yes" }, /isn't the line/],
      [{ typed: "" }, /isn't the line/],
      [{ typed: null }, /needs a terminal/],
    ] as const) {
      const w = world(opts);
      await expect(restore(args("--go"), w.io)).rejects.toThrow(why);
      expect(w.restores()).toEqual([]);
    }
  });

  it("still works with a table gone, and when the status can't be read", async () => {
    const w = world({ broken: "results", paused: null });
    expect(await restore(args("--go"), w.io)).toBe(true);
    expect(w.said.join("\n")).toMatch(/game results +can't be read[\s\S]*Couldn't read https:\/\/hunchess\.com\/api\/status/);
    expect(w.said.join("\n")).toMatch(/game results +can't be read -> 0/);
  });

  it("takes only an exact database name, one moment with its time zone, and --confirm for staging alone", () => {
    const bad = (a: string[], why: RegExp) => expect(() => parse(a, NOW)).toThrow(why);
    bad(["--at", AT, "--go"], /Name the database/);
    bad(["--db", "DB", "--at", AT], /not "DB"/);
    bad(["--db", "hunchess"], /Give one of/);
    bad(["--db", "hunchess", "--at", AT, "--bookmark", mark(1)], /Give one of/);
    bad(["--db", "hunchess", "--bookmark", "00000085-0000"], /isn't a bookmark/);
    bad(["--db", "hunchess", "--at", AT, "--local", "--go"], /dry runs/);
    bad(["--db", "hunchess", "--at", AT, "--confirm", "x"], /for staging/);
    bad(["--db", "hunchess", "--at", AT, "--yes"], /Unknown: --yes/);
    expect(parse(["--db", "hunchess-staging", "--at", AT, "--go", "--confirm", "x"], NOW)).toMatchObject({ go: true, confirm: "x" });
    expect(moment("2026-12-21T03:40-06:00", NOW)).toBe(AT);
    expect(() => moment("2026-12-21T03:40", NOW)).toThrow(/time zone/);
    expect(() => moment("2026-12-21T09:40-06:00", NOW)).toThrow(/hasn't happened/);
    expect(() => moment("2026-11-20T09:40Z", NOW)).toThrow(/30 days/);
  });

  it("the switches to set are every one that stops something, and the residents'", () => {
    expect(PAUSE_VARIABLES).toEqual(expect.arrayContaining(["PAUSE_CROWD", "PAUSE_SOLO", "PAUSE_PAYMENTS", "PAUSE_SIGNIN", "PAUSE_REWARDS", "PAUSE_TOWN_CHAT", "PAUSE_RESIDENTS"]));
    expect(PAUSE_VARIABLES).not.toContain("PAUSE_LEAVE_PENALTIES");
  });
});
