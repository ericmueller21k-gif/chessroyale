import { describe, expect, it, vi } from "vitest";
import { CHAT_MOD, FAIRPLAY, GLOBAL_CHAT } from "@chessroyale/core";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));

import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { chatReportsWaiting } from "../src/alerts.ts";
import { pruneChatMod } from "../src/chat-mod.ts";
import { reportPlayer } from "../src/fairplay.ts";
import { GlobalChat } from "../src/global-chat.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Delta review of #1220 (the fixes for S1-S5, N1-N3). Each probe states what a moderator or the brief expects; each fails on the PR
 * head 7e58af58.
 */

const DAY = 86_400_000;
const T = FAIRPLAY.reports.typedReason;

async function player(sql: Sql, name: string, now: number): Promise<User> {
  const g = await createGuest(sql, now, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, now);
}

describe("delta probes", () => {
  it("P1: a chat report a moderator answered (a Remove, a warning) stays answered after the 180-day prune", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const t0 = Date.now();
    const ann = await player(sql, "Ann", t0);
    const troll = await player(sql, "Troll", t0);
    await reportPlayer(sql, ann, troll.id, T, null, t0, null, async () => ({ lines: [{ text: "go away", at: t0 - 1000, where: "global", n: 1 }] }));
    // The moderator's Remove, as admin.ts logs it.
    await sql.run("INSERT INTO chat_mod_log (user_id, at, action, by, reason) VALUES (?, ?, 'remove', ?, ?)", troll.id, t0 + 60_000, "admin:mod@example.com", "line 1 of the global chat");
    expect(await chatReportsWaiting(sql, t0 + 120_000)).toBe(0);
    // 181 days on, the scheduled prune runs: the decision's row goes, and the report comes back as waiting for ever.
    await pruneChatMod(sql, t0 + (CHAT_MOD.keepDecisionsDays + 1) * DAY);
    expect(await chatReportsWaiting(sql, t0 + (CHAT_MOD.keepDecisionsDays + 1) * DAY)).toBe(0);
  });

  it("P2: the same chat report again and again doesn't read every room each time (no limit applies to a repeat)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const t0 = Date.now();
    const ann = await player(sql, "Ann", t0);
    const troll = await player(sql, "Troll", t0);
    let reads = 0;
    const held = async () => {
      reads++;
      return { lines: [] };
    };
    for (let i = 0; i < 200; i++) await reportPlayer(sql, ann, troll.id, T, "ABCDE", t0 + i, null, held);
    // 200 requests in a fraction of a second: each one asks the hub, the lobby and the 1 v 1 rooms, and writes to D1.
    expect(reads).toBeLessThanOrEqual(FAIRPLAY.reports.perDay);
  });

  it("P3: a flood of 30 accounts in the global chat (1 minute at its own cap) doesn't empty the hold of a line typed 2 minutes ago", () => {
    const c = new GlobalChat({ ...GLOBAL_CHAT, bots: false });
    const t0 = 1_800_000_000_000;
    const s = (id: string) => ({ id, name: id, rating: null, icon: null, owned: [], typed: true });
    expect(c.postText(s("troll"), "the harassing line", t0).ok).toBe(true);
    // 30 accounts, each every 6 s (past the 5 s gap), 5 lines a second (the chat's own cap): 300 lines in a minute.
    let t = t0 + 60_000;
    let sent = 0;
    for (let k = 0; k < 300; k++, t += 200) if (c.postText(s(`alt${k % 30}`), `spam ${k}`, t).ok) sent++;
    expect(sent).toBe(300);
    const now = t + GLOBAL_CHAT.queueMs;
    // Well inside the 30-minute window.
    expect(now - t0).toBeLessThan(FAIRPLAY.reports.typedWindowMs / 5);
    expect(c.typedSince("troll", t0 - 1, now).map((l) => l.text)).toEqual(["the harassing line"]);
  });
});
