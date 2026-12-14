import { describe, expect, it } from "vitest";
import { SIGN_IN } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, getUser, recordResult, signInIfAnswered, signInWithIdentity, startEmailCode, verifyEmailCode, type Sql } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { funnelCounts } from "../src/funnel.ts";
import { identityHashes } from "../src/identity.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Sign-ins at once (docs/decisions/2026-10-16-sign-in-races.md): two tabs signing in, and an email code that works once and allows its
 * tries, however many requests arrive together. (The guest merge's races went with the merge, Dec 14:
 * docs/decisions/2026-12-14-guest-merge-deleted.md.)
 */

async function setup() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  return { sql, db };
}

describe("Google after an email sign-up, and two tabs signing in (the outside audit of Dec 4, finding 4)", () => {
  // (`link: true`: Google vouches for the address, a Gmail address or its Workspace domain's, as the callback decides it: accounts.ts
  // googleVouches, the review of #1244, R2. The callback's own tests are in accounts-audit.test.ts.)
  it("signed up by email, then Google with the same verified address, signed out or as a guest: the same account, Google linked to it", async () => {
    const { sql, db } = await setup();
    const ann = await signInWithIdentity(sql, null, "email", "ann@gmail.com", {}, 1000);
    // A guest on another device plays a game, then picks Google: Ann's account, as if signed out; the guest's row and game stay its own
    // (Dec 14: no guest merge).
    const { user: guest } = await createGuest(sql, 1100, "Guest");
    await recordResult(sql, guest.id, { mode: "classic", online: false, placement: 2, players: 64 }, 1150);
    const viaGuest = await signInWithIdentity(sql, guest, "google", "sub-ann", { email: "Ann@Gmail.com", link: true }, 1200);
    expect(viaGuest.id).toBe(ann.id);
    expect((await getUser(sql, ann.id))!.google_sub).toBe("sub-ann");
    expect((await getUser(sql, guest.id))?.id).toBe(guest.id);
    expect(db.prepare("SELECT COUNT(*) AS n FROM results WHERE user_id = ?").get(ann.id)).toEqual({ n: 0 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM results WHERE user_id = ?").get(guest.id)).toEqual({ n: 1 });
    // Google again from a signed-out device: the same account.
    expect((await signInWithIdentity(sql, null, "google", "sub-ann", {}, 1300)).id).toBe(ann.id);
    // Signed out with no guest: Bo's email account, linked too.
    const bo = await signInWithIdentity(sql, null, "email", "bo@example.com", {}, 1400);
    expect((await signInWithIdentity(sql, null, "google", "sub-bo", { email: "bo@example.com", link: true }, 1500)).id).toBe(bo.id);
    expect(db.prepare("SELECT COUNT(*) AS n FROM users WHERE email IS NOT NULL OR google_sub IS NOT NULL").get()).toEqual({ n: 2 });
  });

  it("no link without a verified address Google vouches for, to an account that has a Google account, or when you're signed in and adding Google", async () => {
    const { sql } = await setup();
    const cy = await signInWithIdentity(sql, null, "email", "cy@example.com", {}, 1000);
    // Unverified (the callback passes null): its own account.
    expect((await signInWithIdentity(sql, null, "google", "sub-1", { email: null, link: true }, 1100)).id).not.toBe(cy.id);
    // Verified, but Google isn't the address's authority (no `link`): its own account too, and Cy's has no Google account.
    expect((await signInWithIdentity(sql, null, "google", "sub-0", { email: "cy@example.com" }, 1150)).id).not.toBe(cy.id);
    expect((await getUser(sql, cy.id))!.google_sub).toBeNull();
    // An account with a Google account already keeps it; another Google account with its address is its own.
    const dee = await signInWithIdentity(sql, null, "google", "sub-dee", { email: "dee@example.com" }, 1200);
    const other = await signInWithIdentity(sql, null, "google", "sub-2", { email: "dee@example.com", link: true }, 1300);
    expect(other.id).not.toBe(dee.id);
    expect((await getUser(sql, dee.id))!.google_sub).toBe("sub-dee");
    // Signed in to Ed's account, adding a Google account whose address is Cy's: it's added to Ed's, as before.
    const ed = await signInWithIdentity(sql, null, "email", "ed@example.com", {}, 1400);
    expect((await signInWithIdentity(sql, ed, "google", "sub-3", { email: "cy@example.com", link: true }, 1500)).id).toBe(ed.id);
    expect((await getUser(sql, cy.id))!.google_sub).toBeNull();
  });

  it("from a device that hasn't answered the age question: only into an account that has, and nothing is linked before that", async () => {
    const { sql, db } = await setup();
    const fay = await signInWithIdentity(sql, null, "email", "fay@example.com", {}, 1000);
    expect(await signInIfAnswered(sql, null, "google", "sub-fay", { email: "fay@example.com", link: true }, 1100)).toBeNull();
    expect((await getUser(sql, fay.id))!.google_sub).toBeNull();
    db.prepare("UPDATE users SET age_ok_at = 1 WHERE id = ?").run(fay.id);
    expect((await signInIfAnswered(sql, null, "google", "sub-fay", { email: "fay@example.com", link: true }, 1200))!.id).toBe(fay.id);
  });

  it("a link from a guest another tab just signed up (the review of #1244, R4): Pat's account, and a pooled account keeps the Google id as fair play keeps its others", async () => {
    const { sql, db } = await setup();
    const pat = await signInWithIdentity(sql, null, "email", "pat@gmail.com", {}, 1000);
    await setCase(sql, pat.id, "pool", "detection", "level ban: test", 1050);
    const { user: guest } = await createGuest(sql, 1100, "Guest");
    // Tab 1 signs the guest up in place; tab 2 read it as a guest before that and picks Google with Pat's Gmail: the link lands on Pat,
    // and the row tab 1 signed up is left alone.
    await signInWithIdentity(sql, guest, "email", "new@example.com", {}, 1200);
    expect((await signInWithIdentity(sql, guest, "google", "sub-pat", { email: "pat@gmail.com", link: true }, 1300)).id).toBe(pat.id);
    expect((await getUser(sql, guest.id))!.email).toBe("new@example.com");
    const googleHash = (await identityHashes({ email: null, google_sub: "sub-pat" }))[0]![1];
    expect(db.prepare("SELECT user_id FROM fairplay_identities WHERE kind = 'google' AND hash = ?").get(googleHash)).toEqual({ user_id: pat.id });
  });

  it("a Google sign-in whose keeping of its id fails once: tried again, it finds the account by its Google id and still keeps it for a pooled account (keptIdentities on every Google sign-in, not only the link: the review of #1419, L3)", async () => {
    const { sql, db } = await setup();
    const pat = await signInWithIdentity(sql, null, "email", "pat@gmail.com", {}, 1000);
    await setCase(sql, pat.id, "pool", "detection", "level ban: test", 1050);
    // (The first batch that keeps a fair-play id fails, as a write lost to another tab would: the link before it has landed.)
    let failed = false;
    const flaky: Sql = {
      ...sql,
      batch: async (list) => {
        if (!failed && list.some((x) => x.sql.includes("fairplay_identities"))) {
          failed = true;
          throw new Error("lost the race");
        }
        return sql.batch(list);
      },
    };
    expect((await signInWithIdentity(flaky, null, "google", "sub-pat", { email: "pat@gmail.com", link: true }, 1100)).id).toBe(pat.id);
    expect(failed).toBe(true);
    expect((await getUser(sql, pat.id))!.google_sub).toBe("sub-pat");
    const googleHash = (await identityHashes({ email: null, google_sub: "sub-pat" }))[0]![1];
    expect(db.prepare("SELECT user_id FROM fairplay_identities WHERE kind = 'google' AND hash = ?").get(googleHash)).toEqual({ user_id: pat.id });
  });

  it("two tabs adding two different Google accounts: the first stays, and the second is its own account", async () => {
    const { sql } = await setup();
    const sam = await signInWithIdentity(sql, null, "email", "sam@example.com", {}, 1000);
    // Both tabs read Sam's account before either added one.
    const [a, b] = await Promise.all([signInWithIdentity(sql, sam, "google", "sub-a", {}, 1100), signInWithIdentity(sql, sam, "google", "sub-b", {}, 1100)]);
    expect(a.id).toBe(sam.id);
    expect(b.id).not.toBe(sam.id);
    expect((await getUser(sql, sam.id))!.google_sub).toBe("sub-a");
    expect((await getUser(sql, b.id))!.google_sub).toBe("sub-b");
  });

  it("two tabs adding two different email addresses to a Google account: the first stays, the second is its own account, and the account's devices stay signed in", async () => {
    const { sql, db } = await setup();
    const gia = await signInWithIdentity(sql, null, "google", "sub-gia", {}, 1000);
    await createSession(sql, gia.id, 1000);
    // Both tabs read Gia's account before either added one.
    const [a, b] = await Promise.all([signInWithIdentity(sql, gia, "email", "a@example.com", {}, 1100), signInWithIdentity(sql, gia, "email", "b@example.com", {}, 1100)]);
    expect(a.id).toBe(gia.id);
    expect(b.id).not.toBe(gia.id);
    expect((await getUser(sql, gia.id))!.email).toBe("a@example.com");
    expect((await getUser(sql, b.id))!.email).toBe("b@example.com");
    expect(db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(gia.id)).toEqual({ n: 1 });
  });

  // (The guest mark, Dec 14: funnel.ts, api.ts GUEST_COOKIE. Its count is in the new account's batch, so the tab that loses counts nothing.)
  for (const kind of ["email", "google"] as const)
    it(`two tabs of a browser with the guest mark making the same new account by ${kind}: one account, counted once as a sign-up and once as one after a guest trial`, async () => {
      const { sql, db } = await setup();
      const value = kind === "email" ? "kim@example.com" : "sub-kim";
      const [a, b] = await Promise.all([1, 2].map(() => signInWithIdentity(sql, null, kind, value, { afterGuest: true }, 1000)));
      expect(a!.id).toBe(b!.id);
      expect(db.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 1 });
      expect(await funnelCounts(sql, 1000)).toMatchObject({ today: { signup: 1, signupAfterGuest: 1 } });
    });
});

describe("email codes", () => {
  it("one code, two checks at once: exactly one gets in", async () => {
    const { sql } = await setup();
    const s = await startEmailCode(sql, "a@b.co", 0, "re_test");
    if (!s.ok) throw new Error(s.message);
    const checks = await Promise.all([1, 2].map(() => verifyEmailCode(sql, "a@b.co", s.code!, 1000, "re_test")));
    expect(checks.filter(Boolean)).toHaveLength(1);
    expect(await verifyEmailCode(sql, "a@b.co", s.code!, 2000, "re_test")).toBe(false);
  });

  it("guesses at once count against the address's day: fifteen wrong guesses together check SIGN_IN.wrongPerDay, the last ends the code, and the right one is refused", async () => {
    // (Since the review of #1193, Dec 3: a 6-digit code has no tries of its own; the address's wrong codes for the day are its limit, and
    // the last of them ends it. docs/decisions/2026-12-03-long-codes.md.)
    const { sql, db } = await setup();
    const s = await startEmailCode(sql, "a@b.co", 0, "re_test");
    if (!s.ok) throw new Error(s.message);
    const wrong = s.code === "000000" ? "111111" : "000000";
    const checks = await Promise.all(Array.from({ length: 15 }, () => verifyEmailCode(sql, "a@b.co", wrong, 1000, "re_test")));
    expect(checks.some(Boolean)).toBe(false);
    expect(db.prepare("SELECT attempts, wrong_n FROM email_codes WHERE email = ?").get("a@b.co")).toEqual({ attempts: SIGN_IN.wrongPerDay, wrong_n: SIGN_IN.wrongPerDay });
    expect(await verifyEmailCode(sql, "a@b.co", s.code!, 2000, "re_test")).toBe(false);
  });

  it("the right code after a wrong one still gets in, once", async () => {
    const { sql } = await setup();
    const s = await startEmailCode(sql, "a@b.co", 0, "re_test");
    if (!s.ok) throw new Error(s.message);
    expect(await verifyEmailCode(sql, "a@b.co", s.code === "000000" ? "111111" : "000000", 1000, "re_test")).toBe(false);
    expect(await verifyEmailCode(sql, "a@b.co", ` ${s.code} `, 2000, "re_test")).toBe(true);
    expect(await verifyEmailCode(sql, "a@b.co", s.code!, 3000, "re_test")).toBe(false);
  });

  it("starts at once send one code (docs/decisions/2026-10-16-integrity-followups.md): the rest wait, and the hour counts one", async () => {
    const { sql, db } = await setup();
    const WAIT = "A code was just sent. Wait a few seconds and try again.";
    // (Dec 3: the hour's last code keeps working until the hour is up, so a start past the hour's five emails nothing and asks for it.)
    const KEEP = "keep";
    const outcome = (s: Awaited<ReturnType<typeof startEmailCode>>) => (s.ok ? (s.code ? "sent" : KEEP) : s.message);
    const starts = await Promise.all(Array.from({ length: 10 }, () => startEmailCode(sql, "a@b.co", 0, "re_test")));
    expect(starts.map(outcome).sort()).toEqual(["sent", ...Array<string>(9).fill(WAIT)].sort());
    expect(db.prepare("SELECT sends_this_hour FROM email_codes WHERE email = ?").get("a@b.co")).toEqual({ sends_this_hour: 1 });
    // The code that went out is the one that works.
    const sent = starts.find((s) => s.ok);
    expect(sent?.ok && (await verifyEmailCode(sql, "a@b.co", sent.code!, 1000, "re_test"))).toBe(true);
    // Four more, 30 s apart (five in the hour), each with others at once: one goes each time; then none until the hour is up.
    for (let i = 1; i <= 5; i++) {
      const at = await Promise.all(Array.from({ length: 4 }, () => startEmailCode(sql, "a@b.co", i * 30_000, "re_test")));
      expect(at.filter((s) => s.ok && s.code)).toHaveLength(i < 5 ? 1 : 0);
      if (i === 5) expect(at.map(outcome)).toEqual(Array<string>(4).fill(KEEP));
    }
    expect(db.prepare("SELECT sends_this_hour FROM email_codes WHERE email = ?").get("a@b.co")).toEqual({ sends_this_hour: 5 });
    expect(await startEmailCode(sql, "a@b.co", 120_000 + 3_600_001, "re_test")).toMatchObject({ ok: true });
  });
});
