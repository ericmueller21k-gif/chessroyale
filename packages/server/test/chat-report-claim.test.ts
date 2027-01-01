import { describe, expect, it, vi } from "vitest";
import { CHAT_MOD, FAIRPLAY } from "@chessroyale/core";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));

import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { chatReportsWaiting } from "../src/chat-reports.ts";
import { reportPlayer } from "../src/fairplay.ts";
import { parseHeld, type HeldReport } from "../src/chat-report.ts";
import { memoryDb } from "./memory-db.ts";

/** Second delta review of #1220 (head 4e2d3b59): the repeat's claim, the merge, the waiting count. */
const DAY = 86_400_000;
const T = FAIRPLAY.reports.typedReason;
const RE = FAIRPLAY.reports.rereadMs;

async function player(sql: Sql, name: string, now: number): Promise<User> {
  const g = await createGuest(sql, now, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, now);
}
async function setup() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const t0 = Date.now();
  const ann = await player(sql, "Ann", t0);
  const troll = await player(sql, "Troll", t0);
  return { sql, t0, ann, troll };
}
const stored = async (sql: Sql) => parseHeld((await sql.first<{ lines: string }>("SELECT lines FROM reports"))!.lines)!;
const line = (text: string, at: number) => ({ text, at, where: "global" as const, n: at });

describe("chat report: a repeat's claim (the second delta review of #1220)", () => {
  it("P4: a burst of identical repeats that share one `now` (Date.now() in a Worker holds still between I/O) reads the rooms once", async () => {
    const { sql, t0, ann, troll } = await setup();
    await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0, null, async () => ({ lines: [line("first", t0 - 1000)] }));
    let reads = 0;
    const held = async () => (reads++, { lines: [] });
    const at = t0 + RE;
    await Promise.all(Array.from({ length: 20 }, () => reportPlayer(sql, ann, troll.id, T, "ABCDE", at, null, held)));
    expect(reads).toBe(1);
  });

  it("P4b: the same burst with distinct times reads once", async () => {
    const { sql, t0, ann, troll } = await setup();
    await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0, null, async () => ({ lines: [line("first", t0 - 1000)] }));
    let reads = 0;
    const held = async () => (reads++, { lines: [] });
    await Promise.all(Array.from({ length: 20 }, (_, i) => reportPlayer(sql, ann, troll.id, T, "ABCDE", t0 + RE + i, null, held)));
    expect(reads).toBe(1);
  });

  it("P5: the winner's read failing keeps the first lines (and the losers lose nothing)", async () => {
    const { sql, t0, ann, troll } = await setup();
    await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0, null, async () => ({ lines: [line("first", t0 - 1000)] }));
    const fail = async (): Promise<HeldReport> => {
      throw new Error("hub down");
    };
    await Promise.all([0, 1, 2].map((i) => reportPlayer(sql, ann, troll.id, T, "ABCDE", t0 + RE + i, null, fail)));
    const h = await stored(sql);
    expect(h.lines.map((l) => l.text)).toEqual(["first"]);
    expect(h.readAt).toBe(t0 + RE);
  });

  it("P6: an emptier re-read doesn't overwrite the first lines", async () => {
    const { sql, t0, ann, troll } = await setup();
    await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0, null, async () => ({ lines: [line("a", t0 - 2000), line("b", t0 - 1000)] }));
    await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0 + RE, null, async () => ({ lines: [] }));
    expect((await stored(sql)).lines.map((l) => l.text)).toEqual(["a", "b"]);
  });

  it("P7: a winner whose room read takes longer than rereadMs doesn't overwrite the next winner's newer lines", async () => {
    const { sql, t0, ann, troll } = await setup();
    await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0, null, async () => ({ lines: [line("first", t0 - 1000)] }));
    let release!: (h: HeldReport) => void;
    const slow = reportPlayer(sql, ann, troll.id, T, "ABCDE", t0 + RE, null, () => new Promise<HeldReport>((r) => (release = r)));
    await new Promise((r) => setTimeout(r, 20));
    await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0 + 2 * RE, null, async () => ({ lines: [line("later", t0 + 2 * RE - 10)] }));
    release({ lines: [line("mid", t0 + RE - 10)] });
    await slow;
    expect((await stored(sql)).lines.map((l) => l.text)).toContain("later");
  });

  it("P8: an unanswered chat report inside the window counts as waiting (179 days on), and leaves the count after 180", async () => {
    const { sql, t0, ann, troll } = await setup();
    await reportPlayer(sql, ann, troll.id, T, null, t0, null, async () => ({ lines: [] }));
    expect(await chatReportsWaiting(sql, t0 + 1)).toBe(1);
    expect(await chatReportsWaiting(sql, t0 + (CHAT_MOD.keepDecisionsDays - 1) * DAY)).toBe(1);
    expect(await chatReportsWaiting(sql, t0 + (CHAT_MOD.keepDecisionsDays + 1) * DAY)).toBe(0);
  });
});
