import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { type FairMove } from "@chessroyale/anticheat";
import { createGuest, createSession, ensureSchema, identityHashes, normalizeEmail, publicProfile, recordResult, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { APPEAL_LIFTED, appeal, banCheck, caseOf, decide, decideAppeal, eligibleForRanked, fairStatus, purgeEvidence, recordFairPlay, reportPlayer, setCase, type CaseMailer } from "../src/fairplay.ts";
import { caseEmail, caseMailer, fairplayFrom } from "../src/fairplay-mail.ts";
import { deleteAccount } from "../src/account-data.ts";
import { handleAdmin, isAdmin, openCases } from "../src/admin.ts";
import { recordDuel } from "../src/ranked.ts";
import { forgetSecrets, handleAccountApi, withSecrets } from "../src/api.ts";
import { memoryDb } from "./memory-db.ts";

const DAY = 86_400_000;
const TOKEN = "test-review-token-0123456789";

async function player(sql: Sql, name: string, email = `${name.toLowerCase()}@example.com`, now = 1000): Promise<User> {
  const g = await createGuest(sql, now, name);
  return signInWithIdentity(sql, g.user, "email", email, {}, now);
}

/** Collects the emails a decision would send. */
function mailbox() {
  const sent: { to: string | null; kind: string; notice: string | null }[] = [];
  const mail: CaseMailer = async (u, kind, notice) => void sent.push({ to: u.email, kind, notice });
  return { sent, mail };
}

function picks(n: number): FairMove[] {
  return Array.from({ length: n }, (_, i) => ({ ply: 14 + 2 * i, fen: "8/8/8/8/8/8/8/K6k w - - 0 1", move: "a1a2", best: "a1a2", loss: 0, bestExp: 0.55, near: 2, gap: 3, crowd: 40, crowdFound: i % 4 === 0 ? 2 : 24, thinkMs: 3500, away: 0, legal: 3 }));
}

describe("bans", () => {
  it("a ban holds every online result, takes the rating away, shows Banned on the profile; a clearing gives them back", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    await recordResult(sql, p.id, { mode: "crowd", online: true, placement: 1, players: 100, rating: 2600, ranked: true }, 10 * DAY);
    await recordResult(sql, p.id, { mode: "crowd", online: true, placement: 2, players: 100, rating: 2700, ranked: true }, 40 * DAY);
    const { sent, mail } = mailbox();
    expect(await decide(sql, p.id, "ban", "admin:eric@example.com", "engine moves, 2 matches", 41 * DAY, { mail })).toEqual({ ok: true, status: "banned" });
    expect(sent).toEqual([{ to: "pat@example.com", kind: "banned", notice: null }]);
    const prof = (await publicProfile(sql, p.id, 41 * DAY))!;
    expect(prof).toMatchObject({ banned: true, rating: null, topPercent: null, ranked1v1: null });
    expect((await sql.all<{ held: number }>("SELECT held FROM results WHERE user_id = ?", p.id)).map((r) => r.held)).toEqual([1, 1]);
    expect(await eligibleForRanked(sql, p.id)).toBe(false);
    expect(await fairStatus(sql, p.id)).toEqual({ banned: true, appeal: null });
    // Cleared (an appeal overturned): everything counts again, and an email says so.
    await decide(sql, p.id, "clear", "admin:eric@example.com", "appeal: a strong honest player", 42 * DAY, { mail });
    expect((await publicProfile(sql, p.id, 42 * DAY))!).toMatchObject({ banned: false, rating: 2700 });
    // (A ban lifted: its email says to sign in again, the ban having ended its sessions.)
    expect(sent[1]).toMatchObject({ kind: "lifted" });
  });

  it("a ban needs a reason and a real decision; clearing a watch nobody knew about sends no email", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    expect(await decide(sql, p.id, "ban", "admin:e", "", 1000)).toMatchObject({ ok: false, status: 400 });
    expect(await decide(sql, p.id, "smite", "admin:e", "because", 1000)).toMatchObject({ ok: false, status: 400 });
    expect(await decide(sql, "nobody", "ban", "admin:e", "because", 1000)).toMatchObject({ ok: false, status: 404 });
    const { sent, mail } = mailbox();
    await setCase(sql, p.id, "watch", "detection", "a match scored 4", 1000);
    await decide(sql, p.id, "clear", "reviewer", "nothing unusual in the games", 2000, { mail });
    expect(sent).toEqual([]);
    await setCase(sql, p.id, "review", "reports", "3 reports", 3000);
    await decide(sql, p.id, "clear", "reviewer", "normal strength, normal timing", 4000, { mail });
    expect(sent.map((s) => s.kind)).toEqual(["cleared"]);
  });

  it("evasion: a new account with a banned account's email (Gmail dots and +tags too) is banned; one on its device goes to review", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    expect(normalizeEmail("A.B+chess@GMail.com")).toBe("ab@gmail.com");
    expect(normalizeEmail("a.b+x@example.com")).toBe("a.b@example.com");
    const cheat = await player(sql, "Cheat", "a.b@gmail.com");
    const device = "dev_0123456789abcdef";
    expect(await banCheck(sql, cheat, device, 1000)).toEqual({ banned: false });
    await decide(sql, cheat.id, "ban", "admin:e", "engine", 2000);
    expect(await banCheck(sql, cheat, device, 3000)).toEqual({ banned: true });
    // Same person, new address spelling: banned as evasion.
    const again = await player(sql, "Again", "ab+2@gmail.com");
    expect(await banCheck(sql, again, null, 4000)).toEqual({ banned: true });
    expect(await caseOf(sql, again.id)).toMatchObject({ status: "banned", decided_by: "evasion" });
    // Someone else on the banned account's device: review, not a ban (families share devices).
    const sibling = await player(sql, "Sibling", "sib@example.com");
    expect(await banCheck(sql, sibling, device, 5000)).toEqual({ banned: false });
    expect((await caseOf(sql, sibling.id))?.status).toBe("review");
    // Cleared bans free their identities (both accounts were banned with that address).
    await decide(sql, cheat.id, "clear", "admin:e", "appeal: it was a cousin", 6000);
    const third0 = await player(sql, "Third0", "a.b+4@gmail.com");
    expect(await banCheck(sql, third0, null, 6500)).toEqual({ banned: true });
    await decide(sql, again.id, "clear", "admin:e", "appeal: the cousin's account", 6600);
    await decide(sql, third0.id, "clear", "admin:e", "appeal: the cousin's account", 6700);
    const third = await player(sql, "Third", "a.b+3@gmail.com");
    expect(await banCheck(sql, third, null, 7000)).toEqual({ banned: false });
  });

  it("an identity stays caught while any account banned with it is: clearing one forgets only its own row (docs/decisions/2026-10-16-integrity-followups.md)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const cheat = await player(sql, "Cheat", "a.b@gmail.com");
    await decide(sql, cheat.id, "ban", "admin:e", "engine", 1000);
    // A second account with the address is banned as evasion, then cleared (a cousin's): the first ban still stands.
    const cousin = await player(sql, "Cousin", "ab+2@gmail.com");
    expect(await banCheck(sql, cousin, null, 2000)).toEqual({ banned: true });
    await decide(sql, cousin.id, "clear", "admin:e", "appeal: a cousin's account", 3000);
    expect(await sql.all("SELECT user_id FROM fairplay_identities")).toEqual([{ user_id: cheat.id }]);
    // So a third account with the address is banned, while the cleared one isn't banned again: a person decided it
    // (another account's identity no longer catches it, as with a device).
    const third = await player(sql, "Third", "a.b+3@gmail.com");
    expect(await banCheck(sql, third, null, 4000)).toEqual({ banned: true });
    expect(await banCheck(sql, cousin, null, 4100)).toEqual({ banned: false });
    expect((await caseOf(sql, cousin.id))?.status).toBe("cleared");
    expect((await sql.all<{ user_id: string }>("SELECT user_id FROM fairplay_identities")).map((r) => r.user_id).sort()).toEqual([cheat.id, third.id].sort());
    // Each owner has its own row, and a banned owner counts before one in review (kept by accounts deleted in review or
    // banned: account-data.ts), whichever row comes first.
    const [[, hash]] = (await identityHashes({ email: null, google_sub: "sub-shared" })) as [[string, string]];
    await sql.run("INSERT INTO fairplay_identities (kind, hash, user_id, at) VALUES ('google', ?, 'aa-in-review', 6000), ('google', ?, 'zz-banned', 6000)", hash, hash);
    await setCase(sql, "aa-in-review", "review", "detection", "engine-like moves", 6000);
    await setCase(sql, "zz-banned", "banned", "admin:e", "engine", 6000);
    const g = await createGuest(sql, 7000, "New");
    const fifth = await signInWithIdentity(sql, g.user, "google", "sub-shared", {}, 7000);
    expect(await banCheck(sql, fifth, null, 7100)).toEqual({ banned: true });
  });

  it("a cleared cousin stays cleared through reports and a watch closing; a later real ban of an alias catches it (docs/decisions/2026-10-16-integrity-followups.md)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const cheat = await player(sql, "Cheat", "a.b@gmail.com");
    await decide(sql, cheat.id, "ban", "admin:e", "engine", 1000);
    const cousin = await player(sql, "Cousin", "ab+2@gmail.com");
    expect(await banCheck(sql, cousin, null, 2000)).toEqual({ banned: true });
    await decide(sql, cousin.id, "clear", "admin:e", "appeal: a cousin's account", 3000);
    // A cheating report changes nothing on it; another (a guest's too) opens a watch, never a ban.
    const { user: guest } = await createGuest(sql, 4000, "Guest");
    expect(await reportPlayer(sql, guest, cousin.id, "Cheating", "ABCDE", 4000)).toEqual({ ok: true });
    expect((await caseOf(sql, cousin.id))?.status).toBe("cleared");
    expect(await reportPlayer(sql, guest, cousin.id, "Something else", null, 4000)).toEqual({ ok: true });
    expect((await caseOf(sql, cousin.id))?.status).toBe("watch");
    expect(await banCheck(sql, cousin, null, 4100)).toEqual({ banned: false });
    // The watch closes on its own (nothing new for evidenceDays): still no ban.
    await purgeEvidence(sql, 4100 + (FAIRPLAY.evidenceDays + 1) * DAY, true);
    expect((await caseOf(sql, cousin.id))?.status).toBe("closed");
    const later = 4100 + (FAIRPLAY.evidenceDays + 2) * DAY;
    expect(await banCheck(sql, cousin, null, later)).toEqual({ banned: false });
    // A real ban of another account with the address, after that, does catch it.
    const alias = await player(sql, "Alias", "a.b+5@gmail.com", later);
    await decide(sql, alias.id, "ban", "admin:e", "engine, its own matches", later + 1);
    expect(await banCheck(sql, cousin, null, later + 2)).toEqual({ banned: true });
  });

  it("an alias whose watch closed on its own is still caught: only a clearing by a person or the reviewer sets the line", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const cheat = await player(sql, "Cheat", "a.b@gmail.com");
    await decide(sql, cheat.id, "ban", "admin:e", "engine", 1000);
    // An alias with the banned address (making it runs no check), reported once by a guest, then 30 days offline.
    const alias = await player(sql, "Alias", "ab+7@gmail.com", 2000);
    const { user: guest } = await createGuest(sql, 2000, "Guest");
    await reportPlayer(sql, guest, alias.id, "Offensive name or icon", null, 2000);
    await purgeEvidence(sql, 2000 + (FAIRPLAY.evidenceDays + 1) * DAY, true);
    expect(await caseOf(sql, alias.id)).toMatchObject({ status: "closed", decided_by: "auto" });
    expect(await banCheck(sql, alias, null, 2000 + (FAIRPLAY.evidenceDays + 2) * DAY)).toEqual({ banned: true });
  });

  it("two reports of one player at the same moment: both kept, one case, the second a note on it (Dec 24)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [a, b, x] = [await player(sql, "A", "a@example.com"), await player(sql, "B", "b@example.com"), await player(sql, "X", "x@example.com")];
    expect(await Promise.all([a, b].map((who) => reportPlayer(sql, who, x.id, "Something else", null, 5000)))).toEqual([{ ok: true }, { ok: true }]);
    expect(await sql.all("SELECT reporter FROM reports WHERE target = ?", x.id)).toHaveLength(2);
    expect(await caseOf(sql, x.id)).toMatchObject({ status: "watch" });
    expect((await sql.all<{ action: string }>("SELECT action FROM fairplay_log WHERE user_id = ? ORDER BY id", x.id)).map((l) => l.action).sort()).toEqual(["note", "watch"]);
  });

  it("a cleared account isn't put back in review by the identity of an account deleted in review", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const x = await player(sql, "X", "x.y@gmail.com");
    await setCase(sql, x.id, "review", "reports", "3 reports", 1000);
    await decide(sql, x.id, "clear", "admin:e", "nothing in its games", 2000);
    // Later, an account with the same address is deleted while in review (account-data.ts keeps its identity).
    const y = await player(sql, "Y", "xy+1@gmail.com");
    await setCase(sql, y.id, "review", "detection", "engine-like moves", 3000);
    expect(await deleteAccount(sql, y, 3500)).toEqual({ keptFairPlay: true });
    expect(await banCheck(sql, x, null, 4000)).toEqual({ banned: false });
    expect((await caseOf(sql, x.id))?.status).toBe("cleared");
  });

  it("a fairplay_identities table from before owners had their own rows is rebuilt once, keeping its rows", async () => {
    const { sql } = memoryDb();
    await sql.run("CREATE TABLE fairplay_identities (kind TEXT NOT NULL, hash TEXT NOT NULL, user_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (kind, hash))");
    await sql.run("INSERT INTO fairplay_identities (kind, hash, user_id, at) VALUES ('email', 'h1', 'u1', 5)");
    await ensureSchema(sql);
    const key = (await sql.all<{ name: string; pk: number }>("PRAGMA table_info(fairplay_identities)")).filter((c) => c.pk).sort((a, b) => a.pk - b.pk);
    expect(key.map((c) => c.name)).toEqual(["kind", "hash", "user_id"]);
    expect(await sql.all("SELECT kind, hash, user_id, at FROM fairplay_identities")).toEqual([{ kind: "email", hash: "h1", user_id: "u1", at: 5 }]);
    await sql.run("INSERT INTO fairplay_identities (kind, hash, user_id, at) VALUES ('email', 'h1', 'u2', 6)");
    expect(await sql.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'fairplay_identities%'")).toEqual([{ name: "fairplay_identities" }]);
  });
});

describe("appeals", () => {
  it("only a banned player appeals, once at a time; a person upholds or overturns it, with a reply and an email", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    expect(await appeal(sql, p.id, "I didn't cheat, honestly.", 1000)).toEqual({ ok: false, message: "Your account isn't banned." });
    await decide(sql, p.id, "ban", "admin:e", "engine", 2000);
    expect((await appeal(sql, p.id, "no", 3000)).ok).toBe(false);
    expect(await appeal(sql, p.id, "I didn't cheat, I'm a FIDE master.", 3000)).toEqual({ ok: true });
    expect((await appeal(sql, p.id, "Please look again at my games.", 3001)).ok).toBe(false);
    expect((await fairStatus(sql, p.id)).appeal).toMatchObject({ status: "open" });
    const id = (await sql.first<{ id: number }>("SELECT id FROM fairplay_appeals"))!.id;
    // The automated reviewer never decides appeals or bans.
    expect(await decide(sql, p.id, "clear", "reviewer", "looks fine", 4000)).toMatchObject({ ok: false, status: 409 });
    const { sent, mail } = mailbox();
    expect(await decideAppeal(sql, id, "upheld", "admin:e", "Your timing matched the engine's on every hard move.", 5000, mail)).toEqual({ ok: true });
    expect((await caseOf(sql, p.id))?.status).toBe("banned");
    expect(sent).toEqual([{ to: "pat@example.com", kind: "upheld", notice: "Your timing matched the engine's on every hard move." }]);
    expect((await fairStatus(sql, p.id)).appeal).toMatchObject({ status: "upheld", reply: expect.stringMatching(/timing/) });
    // A second appeal, overturned: cleared.
    await appeal(sql, p.id, "Here's a video of me playing that match.", 6000);
    const id2 = (await sql.first<{ id: number }>("SELECT id FROM fairplay_appeals WHERE status = 'open'"))!.id;
    // (The appeal is decided in one batch with the case: a batch that fails leaves the appeal open and the ban standing, no email, N2.)
    const down: Sql = { ...sql, batch: () => Promise.reject(new Error("D1_ERROR: a blip")) };
    await expect(decideAppeal(down, id2, "overturned", "admin:e", "Thanks for the video: you're cleared.", 6500, mail)).rejects.toThrow(/D1_ERROR/);
    expect(await fairStatus(sql, p.id)).toMatchObject({ banned: true, appeal: { status: "open" } });
    expect(sent).toHaveLength(1);
    expect(await decideAppeal(sql, id2, "overturned", "admin:e", "Thanks for the video: you're cleared.", 7000, mail)).toEqual({ ok: true });
    expect((await caseOf(sql, p.id))?.status).toBe("cleared");
    expect(await fairStatus(sql, p.id)).toEqual({ banned: false, appeal: { status: "overturned", at: 6000, reply: "Thanks for the video: you're cleared." } });
    expect((await sql.all<{ action: string }>("SELECT action FROM fairplay_log WHERE user_id = ? AND at = 7000 ORDER BY id", p.id)).map((l) => l.action)).toEqual(["appeal overturned", "cleared"]);
    expect(sent[1]).toMatchObject({ kind: "lifted" });
  });

  // A person's decision that lifts a ban decides its open appeal with it (the review of #1090, P1): its three failing cases.
  it("a person's Clear, Watch or Review of a ban decides its open appeal, in one batch with it: a new ban can be appealed (P1)", async () => {
    for (const [decision, status] of [["clear", "cleared"], ["watch", "watch"], ["review", "review"]] as const) {
      const { sql } = memoryDb();
      await ensureSchema(sql);
      const p = await player(sql, "Pat");
      await decide(sql, p.id, "ban", "admin:e", "engine moves", 2000);
      expect(await appeal(sql, p.id, "I didn't cheat, I'm a FIDE master.", 3000)).toEqual({ ok: true });
      // (A batch that fails changes neither: the ban and its appeal stand, for the person to try again.)
      const down: Sql = { ...sql, batch: () => Promise.reject(new Error("D1_ERROR: a blip")) };
      await expect(decide(down, p.id, decision, "admin:e", "a strong honest player", 3500)).rejects.toThrow(/D1_ERROR/);
      expect(await fairStatus(sql, p.id)).toMatchObject({ banned: true, appeal: { status: "open" } });
      const notice = decision === "clear" ? "Sorry: your games were your own." : undefined;
      expect(await decide(sql, p.id, decision, "admin:e", "a strong honest player", 4000, { notice })).toEqual({ ok: true, status });
      // (The reply is the player's note, or the plain line: the person's reason is a case note, kept from the player's download.)
      expect(await fairStatus(sql, p.id)).toEqual({ banned: false, appeal: { status: "overturned", at: 3000, reply: notice ?? APPEAL_LIFTED } });
      expect(await sql.first("SELECT decided_at, decided_by FROM fairplay_appeals")).toEqual({ decided_at: 4000, decided_by: "admin:e" });
      expect(await sql.all("SELECT action, by, reason FROM fairplay_log WHERE user_id = ? AND at = 4000 ORDER BY id", p.id)).toEqual([
        { action: "appeal overturned", by: "admin:e", reason: "a strong honest player" },
        { action: status, by: "admin:e", reason: "a strong honest player" },
      ]);
      // Banned again: the new ban can be appealed (before, "Your appeal is already with us").
      await decide(sql, p.id, "ban", "admin:e", "engine moves again", 5000);
      expect(await appeal(sql, p.id, "Please look again at my new games.", 6000)).toEqual({ ok: true });
      expect((await fairStatus(sql, p.id)).appeal).toMatchObject({ status: "open", at: 6000 });
    }
  });

  it("a cleared player's evidence goes at its keep date once a person lifted the ban (P1)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    await sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves) VALUES (?, 'ABCDE', 'crowd', 1500, 12, 2400, 5, 'ban', '{}', '[]')", p.id);
    await decide(sql, p.id, "ban", "admin:e", "engine moves", 2000);
    await appeal(sql, p.id, "I didn't cheat, I'm a FIDE master.", 3000);
    await decide(sql, p.id, "clear", "admin:e", "a strong honest player", 4000);
    const keep = (await sql.first<{ keep_until: number }>("SELECT keep_until FROM fairplay_matches"))!.keep_until;
    expect(keep).toBe(2000 + FAIRPLAY.evidenceDays * DAY);
    await purgeEvidence(sql, keep - 1, true);
    expect(await sql.first("SELECT moves FROM fairplay_matches")).toEqual({ moves: "[]" });
    // (Before, the appeal left open kept them while it waited, past the date: the policy's "an appeal of a ban is waiting".)
    await purgeEvidence(sql, keep + 1, true);
    expect(await sql.first("SELECT moves, keep_until FROM fairplay_matches")).toEqual({ moves: null, keep_until: null });
  });

  it("an old appeal can't lift a new ban, or email \"lifted\" twice (P1)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    const { sent, mail } = mailbox();
    await decide(sql, p.id, "ban", "admin:e", "engine moves", 2000, { mail });
    await appeal(sql, p.id, "I didn't cheat, I'm a FIDE master.", 3000);
    const old = (await sql.first<{ id: number }>("SELECT id FROM fairplay_appeals"))!.id;
    await decide(sql, p.id, "clear", "admin:e", "a strong honest player", 4000, { mail });
    await decide(sql, p.id, "ban", "admin:e", "engine moves again, a new match", 5000, { mail });
    expect(await decideAppeal(sql, old, "overturned", "admin:e", "Thanks for the video: you're cleared.", 6000, mail)).toEqual({ ok: false, message: "no open appeal with that id" });
    expect(await caseOf(sql, p.id)).toMatchObject({ status: "banned", reason: "engine moves again, a new match" });
    expect(sent.map((m) => m.kind)).toEqual(["banned", "lifted", "banned"]);
  });

  it("an appeal left open past its ban's lifting before Nov 30 stays open for a person (no repair runs: the delta review of this fix, S1'), and a person decides it", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    // (A guest banned, appealed and cleared the old way, its appeal left open, then merged into an account before Dec 14: the appeal moved
    // with it, as the merge left it, by hand.)
    const [ned, gil] = [await player(sql, "Ned"), (await createGuest(sql, 1000, "Gil")).user];
    await decide(sql, gil.id, "ban", "admin:e", "engine moves", 2000);
    await appeal(sql, gil.id, "I didn't cheat, I'm a FIDE master.", 3000);
    await decide(sql, gil.id, "clear", "admin:one", "a strong honest player", 4000);
    await sql.run("UPDATE fairplay_appeals SET status = 'open', decided_at = NULL, decided_by = NULL, reply = NULL");
    await sql.run("DELETE FROM fairplay_log WHERE action = 'appeal overturned'");
    await sql.run("UPDATE fairplay_appeals SET user_id = ? WHERE user_id = ?", ned.id, gil.id);
    // (The schema run again: nothing decides it.)
    await ensureSchema(sql);
    expect(await sql.all("SELECT status FROM fairplay_appeals")).toEqual([{ status: "open" }]);
    // (A person overturns it; the account's case stays as it is, none.)
    const old = (await sql.first<{ id: number }>("SELECT id FROM fairplay_appeals WHERE user_id = ?", ned.id))!.id;
    expect(await decideAppeal(sql, old, "overturned", "admin:e", "Sorry: your games were your own.", 7000)).toEqual({ ok: true });
    expect(await fairStatus(sql, ned.id)).toEqual({ banned: false, appeal: { status: "overturned", at: 3000, reply: "Sorry: your games were your own." } });
    expect(await caseOf(sql, ned.id)).toBeNull();
  });
});

describe("emails", () => {
  it("a ban's says what the ban screen says (Eric, Nov 13: appeals by email), from fairplay@ the sign-in emails' domain; nothing without a key or an address", async () => {
    expect(fairplayFrom({ EMAIL_FROM: "HunChess <login@hunchess.com>" })).toBe("HunChess <fairplay@hunchess.com>");
    expect(fairplayFrom({})).toBe("HunChess <fairplay@hunchess.com>");
    const ban = caseEmail({ name: "Pat" }, "banned", null);
    expect(ban.subject).toBe("Your HunChess account has been banned");
    expect(ban.text).toBe(["Hi Pat,", "", "Your account has been banned. For more information, email support@hunchess.com.", "", "HunChess"].join("\n"));
    expect(caseEmail({ name: "Pat" }, "banned", "Nine matches matched the engine.").text).toContain("support@hunchess.com.\n\nNine matches matched the engine.");
    // (Nothing says solo stays open, or to appeal in the game, any more.)
    for (const kind of ["banned", "upheld"] as const) expect(caseEmail({ name: "Pat" }, kind, null).text).not.toMatch(/Solo|tap PLAY|see a form/);
    expect(caseEmail({ name: "Pat" }, "upheld", null).text).toContain("For more information, email support@hunchess.com.");
    expect(caseEmail({ name: "Pat" }, "cleared", null).text).toMatch(/now count again, and you can play online as usual/);
    expect(caseEmail({ name: "Pat" }, "lifted", null).text).toMatch(/Your ban is lifted.*Sign in again to play online\./);
    expect(caseMailer({})).toBeUndefined();
    const calls: { url: string; body: { to: string[]; from: string; reply_to?: string } }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response("{}");
    }) as unknown as typeof fetch;
    const mail = caseMailer({ RESEND_API_KEY: "k" }, fetcher)!;
    await mail({ id: "u", name: "Pat", icon: "♟", email: "pat@example.com", google_sub: null, pass_at: null, created_at: 0 }, "banned", null);
    await mail({ id: "g", name: "Guest", icon: "♟", email: null, google_sub: null, pass_at: null, created_at: 0 }, "banned", null);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe("https://api.resend.com/emails");
    expect(calls[0]!.body.to).toEqual(["pat@example.com"]);
    // (Every kind comes from fairplay@, and an answer to it goes to support@: Dec 31.)
    for (const kind of ["cleared", "lifted", "upheld"] as const) await mail({ id: "u", name: "Pat", icon: "♟", email: "pat@example.com", google_sub: null, pass_at: null, created_at: 0 }, kind, null);
    expect(calls.map((c) => [c.body.from, c.body.reply_to])).toEqual(Array(4).fill(["HunChess <fairplay@hunchess.com>", "support@hunchess.com"]));
  });
});

describe("the review page and the reviewer's API", () => {
  async function world() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const eric = await player(sql, "Eric", "eric@example.com");
    const other = await player(sql, "Other", "other@example.com");
    const cheat = await player(sql, "Cheat", "cheat@example.com");
    await recordFairPlay(sql, cheat.id, { lobby: "AAAAA", mode: "crowd", moves: picks(20) }, Date.now() - 1000);
    const cookieOf = async (u: User) => `hc_session=${await createSession(sql, u.id, Date.now())}`;
    const env = { DB: d1, ADMIN_EMAILS: "Eric@Example.com, someone@else.com", FAIRPLAY_REVIEW_TOKEN: TOKEN };
    const call = (path: string, init: RequestInit & { cookie?: string; token?: string } = {}) =>
      handleAdmin(
        new Request(`https://hunchess.test${path}`, {
          ...init,
          headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.token ? { authorization: `Bearer ${init.token}` } : {}), ...(init.headers ?? {}) },
        }),
        env,
      );
    return { sql, env, eric, other, cheat, ericCookie: await cookieOf(eric), otherCookie: await cookieOf(other), call };
  }

  it("the reported tab: players reported for cheating with no case open, the newest report first; one with a case is on its list", async () => {
    const w = await world();
    const [ann, bo] = [await player(w.sql, "Ann"), await player(w.sql, "Bo")];
    const now = Date.now();
    await reportPlayer(w.sql, w.other, ann.id, "Cheating", null, now - 3000);
    await reportPlayer(w.sql, bo, ann.id, "Cheating", null, now - 2000);
    await reportPlayer(w.sql, ann, bo.id, "Cheating", null, now - 1000);
    await reportPlayer(w.sql, ann, w.other.id, "Something else", null, now);
    await reportPlayer(w.sql, ann, w.cheat.id, "Cheating", null, now);
    await setCase(w.sql, w.cheat.id, "review", "admin:e", "a closer look", now);
    const tab = async () => (await (await w.call("/admin/fairplay?status=reported", { cookie: w.ericCookie }))!.text()).split("<h2>Recent decisions")[0]!;
    const html = await tab();
    expect(html).toContain("Reported for cheating (2)");
    expect(html.indexOf(`/case/${bo.id}`)).toBeLessThan(html.indexOf(`/case/${ann.id}`));
    expect(html).toContain("<td>1 player</td>");
    expect(html).toContain("<td>2 players</td>");
    for (const id of [w.other.id, w.cheat.id]) expect(html).not.toContain(`/case/${id}`);
    // (A closed or cleared case isn't open: they're listed again.)
    await setCase(w.sql, w.cheat.id, "cleared", "admin:e", "a strong honest player", now + 1);
    expect(await tab()).toContain(`/case/${w.cheat.id}`);
    expect((await w.call("/admin/fairplay?status=reported"))!.status).toBe(404);
  });

  it("admins only: the page is 'Not found' for anyone else; the API takes the reviewer's token or an admin", async () => {
    const w = await world();
    expect(isAdmin(w.env, w.eric)).toBe(true);
    expect(isAdmin(w.env, w.other)).toBe(false);
    expect(isAdmin({}, w.eric)).toBe(false);
    expect((await w.call("/admin/fairplay"))!.status).toBe(404);
    expect((await w.call("/admin/fairplay", { cookie: w.otherCookie }))!.status).toBe(404);
    const page = (await w.call("/admin/fairplay", { cookie: w.ericCookie }))!;
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("Cheat");
    expect((await w.call("/api/admin/fairplay/cases"))!.status).toBe(404);
    expect((await w.call("/api/admin/fairplay/cases", { token: "wrong-token-0123456789abc" }))!.status).toBe(404);
    expect((await w.call("/api/admin/fairplay/cases", { token: TOKEN }))!.status).toBe(200);
    expect((await w.call("/api/admin/fairplay/cases", { cookie: w.ericCookie }))!.status).toBe(200);
    // A token that's too short never works (an unset or careless secret).
    expect((await handleAdmin(new Request("https://hunchess.test/api/admin/fairplay/cases", { headers: { authorization: "Bearer short" } }), { ...w.env, FAIRPLAY_REVIEW_TOKEN: "short" }))!.status).toBe(404);
    // Not the admin's paths: not handled here.
    expect(await w.call("/admin/other")).toBeNull();
  });

  it("lists open cases with their evidence, serves one case's games, and logs each decision with who made it and why", async () => {
    const w = await world();
    const list = (await (await w.call("/api/admin/fairplay/cases", { token: TOKEN }))!.json()) as { cases: { userId: string; status: string; maxScore: number }[]; policy: { enforcement: string } };
    expect(list.cases.map((c) => c.userId)).toEqual([w.cheat.id]);
    expect(list.policy.enforcement).toBe(FAIRPLAY.enforcement);
    const detail = (await (await w.call(`/api/admin/fairplay/cases/${w.cheat.id}`, { token: TOKEN }))!.json()) as {
      player: { email: string | null };
      matches: { moves: { pick: string; counted: boolean; crowdRate: number | null; thinkS: number }[] }[];
    };
    expect(detail.player.email).toBeNull(); // (the reviewer doesn't need anyone's email)
    expect(detail.matches[0]!.moves[0]).toMatchObject({ pick: "Ka2", counted: true, crowdRate: 0.05, thinkS: 3.5 });
    const post = (body: unknown, auth: { token?: string; cookie?: string }) =>
      w.call(`/api/admin/fairplay/cases/${w.cheat.id}/decision`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" }, ...auth });
    expect((await post({ decision: "ban" }, { token: TOKEN }))!.status).toBe(400);
    const r = await post({ decision: "review", reason: "super-GM strength on 20 counted moves" }, { token: TOKEN });
    expect(await r!.json()).toEqual({ ok: true, status: "review", by: "reviewer" });
    await post({ decision: "ban", reason: "two matches at 3000+, flat 3-4 s timing" }, { cookie: w.ericCookie });
    const log = await w.sql.all<{ action: string; by: string; reason: string }>("SELECT action, by, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", w.cheat.id);
    expect(log.slice(-2)).toEqual([
      { action: "review", by: "reviewer", reason: "super-GM strength on 20 counted moves" },
      { action: "banned", by: "admin:eric@example.com", reason: "two matches at 3000+, flat 3-4 s timing" },
    ]);
    // Now banned: the reviewer can't touch it.
    expect((await post({ decision: "clear", reason: "changed my mind" }, { token: TOKEN }))!.status).toBe(409);
  });

  it("the reviewer's token (Nov 10, finding 6): review, watch and clear as before; never a ban, even at the ban bar; no email in anything it reads", async () => {
    const w = await world();
    const decision = (id: string, body: unknown, auth: { token?: string; cookie?: string } = { token: TOKEN }) =>
      w.call(`/api/admin/fairplay/cases/${id}/decision`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" }, ...auth });
    // A player with no case, no reports and no matches: no ban (before: it went through).
    const honest = await player(w.sql, "Honest");
    const refused = (await decision(honest.id, { decision: "ban", reason: "the token alone says so" }))!;
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as { message: string }).message).toMatch(/^a ban is for a person/);
    expect(await caseOf(w.sql, honest.id)).toBeNull();
    // A case in review on one match the deep re-check hasn't seen: review and watch yes, a ban no.
    expect((await decision(w.cheat.id, { decision: "review", reason: "super-GM strength on 20 counted moves" }))!.status).toBe(200);
    expect((await decision(w.cheat.id, { decision: "ban", reason: "looks like an engine" }))!.status).toBe(409);
    expect((await caseOf(w.sql, w.cheat.id))?.status).toBe("review");
    // At the ban bar (two matches the deep re-check confirmed: every pick its best, the crowd mostly missing it): still no ban from the
    // token (the review of #610, M1: that bar still rests on the judges' numbers); a person bans.
    const deep = picks(20).map((m) => ({ ...m, top: ["a1a2", "a1b1", "a1b2"], deep: { best: "a1a2", rank: 1, loss: 0, top: ["a1a2", "a1b1", "a1b2"] } }));
    const sure = await player(w.sql, "Sure");
    await recordFairPlay(w.sql, sure.id, { lobby: "BBBBB", mode: "crowd", moves: deep }, Date.now() - 2000);
    await recordFairPlay(w.sql, sure.id, { lobby: "CCCCC", mode: "crowd", moves: deep }, Date.now() - 1000);
    // (Detection never bans: FAIRPLAY.enforcement "pool" sends the ban bar to the engine pool, a person's to judge.)
    expect((await caseOf(w.sql, sure.id))?.status).toBe("pool");
    expect((await decision(sure.id, { decision: "ban", reason: "2 deep-checked matches, every pick the engine's best" }))!.status).toBe(409);
    expect((await caseOf(w.sql, sure.id))?.status).toBe("pool");
    expect((await decision(sure.id, { decision: "ban", reason: "2 deep-checked matches, every pick the engine's best" }, { cookie: w.ericCookie }))!.status).toBe(200);
    expect((await caseOf(w.sql, sure.id))?.status).toBe("banned");
    // An admin's decisions name them by email in the log; typed emails in a reason or an appeal: none of it reaches the reviewer.
    await decision(w.cheat.id, { decision: "review", reason: "watching; ask other@example.com about it" }, { cookie: w.ericCookie });
    await w.sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status, decided_by, reply) VALUES (?, ?, ?, 'upheld', ?, ?)", w.cheat.id, 5, "write to me at cheat@example.com", "admin:eric@example.com", "no, eric@example.com says");
    const text = await (await w.call(`/api/admin/fairplay/cases/${w.cheat.id}`, { token: TOKEN }))!.text();
    expect(text).not.toMatch(/@/);
    const d = JSON.parse(text) as { case: { decided_by: string }; log: { by: string; reason: string }[]; appeals: { decided_by: string }[] };
    expect(d.case.decided_by).toBe("admin");
    expect(d.log[0]).toEqual(expect.objectContaining({ by: "admin", reason: "watching; ask [email] about it" }));
    expect(d.appeals[0]!.decided_by).toBe("admin");
    expect(await (await w.call("/api/admin/fairplay/cases?status=all", { token: TOKEN }))!.text()).not.toMatch(/@/);
    // An admin's own reading of the API keeps them.
    expect(await (await w.call(`/api/admin/fairplay/cases/${w.cheat.id}`, { cookie: w.ericCookie }))!.text()).toContain("admin:eric@example.com");
  });

  it("the page's forms: a decision from this page only (its origin), then back to the case", async () => {
    const w = await world();
    const form = (fields: Record<string, string>, origin = "https://hunchess.test") =>
      w.call(`/admin/fairplay/case/${w.cheat.id}`, { method: "POST", body: new URLSearchParams(fields), cookie: w.ericCookie, headers: { origin, "content-type": "application/x-www-form-urlencoded" } });
    // (A change from another site is refused before any route, by index.ts's one Origin check: accounts-audit.test.ts, Dec 3.)
    const r = (await form({ action: "watch", reason: "keep an eye on the next matches" }))!;
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toContain(`/admin/fairplay/case/${w.cheat.id}?note=Done.`);
    expect((await caseOf(w.sql, w.cheat.id))?.status).toBe("watch");
    const page = await (await w.call(`/admin/fairplay/case/${w.cheat.id}`, { cookie: w.ericCookie }))!.text();
    expect(page).toContain("keep an eye on the next matches");
    expect(page).toContain("Ka2");
    expect(page).toContain("cheat@example.com");
    // Names are escaped.
    await w.sql.run("UPDATE users SET name = '<b>x</b>' WHERE id = ?", w.cheat.id);
    expect(await (await w.call(`/admin/fairplay/case/${w.cheat.id}`, { cookie: w.ericCookie }))!.text()).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});

describe("the case page asks before it acts, and reads top to bottom (Dec 23)", () => {
  const T = Date.now();
  async function open(setup: (w: { sql: Sql; p: User; admin: User }) => Promise<void>) {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const admin = await player(sql, "Moderator", "mod@example.com");
    const p = await player(sql, "Pat O'Neil");
    await setup({ sql, p, admin });
    const cookie = `hc_session=${await createSession(sql, admin.id, T)}`;
    const res = await handleAdmin(new Request(`https://hunchess.test/admin/fairplay/case/${p.id}`, { headers: { cookie } }), { DB: d1, ADMIN_EMAILS: "mod@example.com" });
    return (await res!.text()).replace(/<style[\s\S]*?<\/style>/, "");
  }
  const posts = (page: string) => page.match(/<form[^>]*method="post"[\s\S]*?<\/form>/g) ?? [];
  /** Everything a person can decide at once: pooled, a boss flag, both prizes held, an open appeal. */
  const everything = async ({ sql, p }: { sql: Sql; p: User }) => {
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: picks(20) }, T - 1000);
    await setCase(sql, p.id, "pool", "detection", "level ban: one match", T - 500, null, "crowd");
    await sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES (?, ?, 'it was me', 'open')", p.id, T);
    await sql.run("INSERT INTO fairplay_boss_flags (user_id, status, reasons, numbers, flagged_at, updated_at) VALUES (?, 'flagged', ?, ?, ?, ?)", p.id, JSON.stringify(["won 12 of 12"]), JSON.stringify({ strength: 1200, unknown: false, thin: false, battles: 12, wins: 12, expected: 2.1 }), T, T);
    for (const t of ["claus_crate_holds", "snowman_prize_holds"]) await sql.run(`INSERT INTO ${t} (user_id, match_id, held_at, why, status) VALUES (?, 'lobby:X:1', ?, 'a look', 'held')`, p.id, T);
  };

  it("Enter in any field presses no button: each form with a field starts with one that can't be pressed", async () => {
    const forms = posts(await open(everything)).filter((f) => f.includes('type="text"'));
    expect(forms).toHaveLength(8); // Release, the appeal, the decision, the boss flag, two prizes, the chat, the support code.
    for (const f of forms) expect(f.match(/<button[^>]*>/)![0]).toBe("<button disabled hidden>");
  });

  it("a 1 v 1's card names its time with its clock, an old game's too (Dec 28: the stored id \"rapid\" is 10+5, today's Rapid is 10+0)", async () => {
    const page = await open(async ({ sql, p, admin }) => {
      await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: picks(20) }, T - 1000);
      for (const [id, control] of [["OLDAA-1", "rapid"], ["NEWAA-1", "rapid-10-0"]] as const)
        await recordDuel(sql, { id, players: { w: p.id, b: admin.id }, control, result: "1-0", reason: "resign", moves: ["e2e4", "e7e5"], times: [3000, 3000], startedAt: T - 60_000, endedAt: T - 30_000 });
    });
    expect(page).toContain(" · Rapid 10+5 · ");
    expect(page).toContain(" · Rapid 10+0 · ");
  });

  it("every button that acts on the account asks first, saying what it does to them", async () => {
    const page = await open(everything);
    const acting = ["ban", "clear", "watch", "review", "release", "boss:clear", "claus:grant", "claus:void", "present:grant", "present:void", "chat:warn", "chat:ban:1", "chat:ban:forever", "chat:lift", "chat:reset", "chat:release", "overturned", "upheld"];
    for (const value of acting) expect(page.match(new RegExp(`<button[^>]*value="${value}"[^>]*>`))?.[0], value).toMatch(/ data-confirm="[^"]+\?/);
    expect(page).toContain('data-confirm="Ban Pat O&#39;Neil? They can&#39;t sign in, and they&#39;re emailed. Their opponents get back the rank points they lost to them, for good. This takes them out of the engine pool."');
    // The pressed button's own question is the one asked.
    expect(page).toContain("e.submitter");
    const banned = await open(async ({ sql, p }) => void (await decide(sql, p.id, "ban", "admin:x", "engine moves", T)));
    expect(banned).toContain("Clear Pat O&#39;Neil? This lifts their ban, and they&#39;re emailed.");
  });

  it("one plain line, the games, the buttons, then account data and chat", async () => {
    const page = await open(everything);
    const at = (s: string) => {
      const i = page.indexOf(s);
      expect(i, s).toBeGreaterThan(-1);
      return i;
    };
    const order = ['class="card sum"', "Status: ", "<h2>Matches (1)</h2>", "<h2>1 v 1 games (0)</h2>", "<h2>Boss results</h2>", '<h2 id="decide">Decide</h2>', 'value="ban"', "<h2>Santa's prize</h2>", "<h2>Chat</h2>", "<h2>Log</h2>"].map(at);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const banned = await open(async ({ sql, p }) => void (await decide(sql, p.id, "ban", "admin:x", "engine moves", T)));
    expect(banned.indexOf('value="ban"')).toBeLessThan(banned.indexOf("<h2>Account data</h2>"));
    expect(banned.indexOf("<h2>Account data</h2>")).toBeLessThan(banned.indexOf("<h2>Chat</h2>"));
  });

  it("the line says what was seen, how far past the bar and over how many games", async () => {
    const line = (page: string) => page.match(/<div class="card sum">([\s\S]*?) <a href="#decide">/)![1]!;
    const crowd = line(await open(everything));
    expect(crowd).toMatch(new RegExp(String.raw`^Matches: one match scored [\d.]+, [\d.]+ times the watch bar of ${FAIRPLAY.levels.watch}\. Boss battles: won 12 of 12, where an honest player their strength expects about 2\.1\. An appeal waits for your answer\. A held prize waits for your decision\.$`));
    expect(line(await open(async () => undefined))).toBe("Nothing in their games is past a bar.");
    const reported = await open(async ({ sql, p, admin }) => void (await sql.run("INSERT INTO reports (reporter, target, at, reason, match) VALUES (?, ?, ?, 'Cheating', NULL)", admin.id, p.id, T)));
    expect(line(reported)).toBe("Nothing in their games is past a bar. 1 signed-in player reported them for cheating in the last 7 days.");
  });
});

describe("the review page's deep re-check button", () => {
  it("runs the deep re-check on that player's matches now, whatever the hour; the page says how many picks were near the engine's best (Nov 11)", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const eric = await player(sql, "Eric", "eric@example.com");
    const cheat = await player(sql, "Cheat", "cheat@example.com");
    // (One pick another engine's: Kb1, half a point off the deep search's best.)
    await recordFairPlay(sql, cheat.id, { lobby: "AAAAA", mode: "crowd", moves: picks(12).map((m, i) => (i === 1 ? { ...m, move: "a1b1" } : m)) }, Date.now() - 1000);
    const cookie = `hc_session=${await createSession(sql, eric.id, Date.now())}`;
    const searched: string[][] = [];
    const search = async (_fen: string, moves: readonly string[]) => (searched.push([...moves]), moves.map((m) => ({ move: m, expected: m === "a1a2" ? 0.6 : m === "a1b1" ? 0.595 : 0.5 })));
    const res = (await handleAdmin(
      new Request(`https://hunchess.test/admin/fairplay/case/${cheat.id}`, { method: "POST", body: new URLSearchParams({ action: "deep" }), headers: { cookie, origin: "https://hunchess.test", "content-type": "application/x-www-form-urlencoded" } }),
      { DB: d1, ADMIN_EMAILS: "eric@example.com" },
      undefined,
      undefined,
      search,
    ))!;
    expect(res.status).toBe(303);
    expect(decodeURIComponent(res.headers.get("location")!)).toContain("Deep re-check: 12 searches, 1 matches done.");
    expect(searched).toHaveLength(12);
    const page = await (await handleAdmin(new Request(`https://hunchess.test/admin/fairplay/case/${cheat.id}`, { headers: { cookie } }), { DB: d1, ADMIN_EMAILS: "eric@example.com" }))!.text();
    expect(page).toContain("100% near the engine's best (12/12, its very best 11)");
    expect(page).toContain("≈ engine: #2 (Ka2), 0.5 off");
  });
});

describe("admin settings kept in the Secrets Store", () => {
  it("ADMIN_EMAILS and FAIRPLAY_REVIEW_TOKEN work as Secrets Store bindings ({ get() }) as well as plain values", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const eric = await player(sql, "Eric", "eric@example.com");
    const cookie = `hc_session=${await createSession(sql, eric.id, Date.now())}`;
    const raw = { DB: d1, ADMIN_EMAILS: { get: async () => "eric@example.com" }, FAIRPLAY_REVIEW_TOKEN: { get: async () => TOKEN } };
    const page = (env: object) => handleAdmin(new Request("https://hunchess.test/admin/fairplay", { headers: { cookie } }), env as never);
    const api = (env: object) => handleAdmin(new Request("https://hunchess.test/api/admin/fairplay/cases", { headers: { authorization: `Bearer ${TOKEN}` } }), env as never);
    // Unread bindings never crash anything; they just don't count.
    expect((await page(raw))!.status).toBe(404);
    expect((await api(raw))!.status).toBe(404);
    // Read the way the Worker reads every request's environment: both work.
    forgetSecrets();
    const env = await withSecrets(raw);
    forgetSecrets();
    expect((await page(env))!.status).toBe(200);
    expect((await api(env))!.status).toBe(200);
  });
});

describe("the player's side of the API", () => {
  it("/api/me gives the device a marker; the appeal form's routes are gone (Eric, Nov 13: appeals by email)", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const env = { DB: d1 };
    const res = (await handleAccountApi(new Request("https://hunchess.test/api/me"), env))!;
    const cookies = res.headers.getSetCookie();
    expect(cookies.some((c) => c.startsWith("hc_device="))).toBe(true);
    const session = cookies.find((c) => c.startsWith("hc_session="))!.split(";")[0]!;
    const again = (await handleAccountApi(new Request("https://hunchess.test/api/me", { headers: { cookie: `${session}; hc_device=abc` } }), env))!;
    expect(again.headers.getSetCookie().some((c) => c.startsWith("hc_device="))).toBe(false);
    const me = (await again.json()) as { user: { id: string } };
    await decide(sql, me.user.id, "ban", "admin:e", "engine", Date.now());
    // (Not the account API's any more: the Worker answers them 404, after its ban gate: ban-sign-in.test.ts.)
    expect(await handleAccountApi(new Request("https://hunchess.test/api/fairplay/status", { headers: { cookie: session } }), env)).toBeNull();
    const sent = await handleAccountApi(
      new Request("https://hunchess.test/api/appeal", { method: "POST", headers: { cookie: session, "content-type": "application/json" }, body: JSON.stringify({ text: "I play at a club, I didn't cheat." }) }),
      env,
    );
    expect(sent).toBeNull();
    expect(await sql.first("SELECT id FROM fairplay_appeals")).toBeNull();
  });
});

describe("the case lists in one query (the outside audit of Dec 4, finding 5)", () => {
  it("400 open cases: one query, with each case's reports, fair-play matches, latest strength and open appeal", async () => {
    const DAY = 86_400_000;
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const now = 100 * DAY;
    for (let i = 0; i < 400; i++) await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, ?, 'r', ?, ?)", `u${i}`, i % 2 ? "review" : "watch", now - 5000, now - 5000 + i);
    // u7: cheating reports from two players this week and one older, and another report; two matches in the window and an older one;
    // an open appeal.
    for (const [by, reason, at] of [["a", "Cheating", now - DAY], ["b", "Cheating", now - DAY], ["a", "Cheating", now - 2 * DAY], ["c", "Cheating", now - 9 * DAY], ["a", "Rude", now - DAY]] as const)
      await sql.run("INSERT INTO reports (reporter, target, reason, at) VALUES (?, 'u7', ?, ?)", by, reason, at);
    const old = now - (FAIRPLAY.levels.windowDays + 1) * DAY;
    for (const [at, score, perf] of [[now - 2 * DAY, 30, 1700], [now - DAY, 55, 1800], [old, 90, 1500]] as const)
      await sql.run("INSERT INTO fairplay_matches (user_id, mode, played_at, counted, perf, score, level, summary) VALUES ('u7', 'crowd', ?, 20, ?, ?, 'none', '{}')", at, perf, score);
    await sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES ('u7', ?, 'please', 'open')", now - DAY);
    let queries = 0;
    const counted: Sql = {
      run: (q, ...p) => (queries++, sql.run(q, ...p)),
      first: (q, ...p) => (queries++, sql.first(q, ...p)),
      all: (q, ...p) => (queries++, sql.all(q, ...p)),
      batch: (s) => (queries++, sql.batch(s)),
    };
    const rows = await openCases(counted, now, "open", 500);
    expect(queries).toBe(1);
    expect(rows).toHaveLength(400);
    expect(rows[0]).toMatchObject({ userId: "u7", reports: 5, cheatingReports: 2, maxScore: 55, matches: 2, latestPerf: 1800, openAppeal: true, priority: 300 + 200 + 10 + 55 });
    expect(rows.find((r) => r.userId === "u8")).toMatchObject({ reports: 0, cheatingReports: 0, maxScore: null, matches: 0, latestPerf: null, openAppeal: false, priority: 100 });
  });
});
