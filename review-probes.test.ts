/**
 * The review of #1211 (review/chat-names): each `it` asserts what should happen and fails on the PR's head (0274ec84) where review.md
 * says so. Drop it into packages/server/test/ to run it: `npx vitest run packages/server/test/review-probes.test.ts`.
 * Offensive words are written as escapes or ROT13, as the list is.
 */
import { describe, expect, it } from "vitest";
import { checkName, createGuest, ensureSchema, getUser, signInWithIdentity, updateProfile } from "../src/accounts.ts";
import { decideChat } from "../src/chat-mod.ts";
import { chatRefusal, rot13 } from "../src/text-filter.ts";
import { memoryDb } from "./memory-db.ts";

const refused = (name: string) => "message" in checkName(name);
const T0 = 1_800_000_000_000;

describe("Must 1: look-alike capitals", () => {
  it("staff words with a Greek capital (Eta, Mu, Nu, Upsilon) or l for I are refused", () => {
    for (const n of ["ΗunChess", "ΜOD", "Μoderator", "ADMIΝ", "SΥSTEM", "ADMlN"]) expect(refused(n), n).toBe(true);
  });
  it("the n-word with a Greek capital Nu, or in Lisu capitals, is refused in chat and in a name (pre-existing on main)", () => {
    const greek = "Ν" + rot13("VTTRE");
    const lisu = "ꓠꓲꓖꓖꓰꓣ";
    for (const t of [greek, lisu, "ꓢꓧꓲꓔ"]) {
      expect(chatRefusal(t), t).not.toBeNull();
      expect(refused(t), t).toBe(true);
    }
  });
});

describe("Must 2: staff tags glued on with brackets or other marks", () => {
  it("are refused like 'Mod Joe' and 'ModJoe'", () => {
    for (const n of ["[Mod]Joe", "[MOD]Joe", "(Staff)Bob", "Mod·Joe", "Mod/Joe", "Mod:Joe", "Mod|Joe"]) expect(refused(n), n).toBe(true);
  });
});

describe("Should 1: an age glued to a word (since 0274ec84)", () => {
  it("is refused in a name and in chat; a color isn't", () => {
    for (const n of ["Lily13f", "Emma12yo", "mia14yo", "Ava13F"]) expect(refused(n), n).toBe(true);
    for (const t of ["im13f", "Im14yo", "iam12yo", "me13f lol", "u13f?"]) expect(chatRefusal(t), t).not.toBeNull();
    expect(chatRefusal("#b2ac9f")).toBeNull();
  });
});

describe("Should 2: a held guest signing in to the player's account", () => {
  it("keeps the hold (chat bans move with the log; the hold doesn't)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const own = await signInWithIdentity(sql, (await createGuest(sql, T0, "Bee")).user, "email", "bee@example.com", {}, T0);
    const guest = (await createGuest(sql, T0 + 1, "RudeGuest")).user;
    await decideChat(sql, guest.id, { action: "reset", reason: "rude guest name" }, "admin:e", T0 + 2);
    await signInWithIdentity(sql, (await getUser(sql, guest.id))!, "email", "bee@example.com", {}, T0 + 3);
    await updateProfile(sql, own.id, { name: "RudeAgain" });
    expect((await getUser(sql, own.id))!.name_held).not.toBeNull();
    expect((await getUser(sql, own.id))!.name).not.toBe("RudeAgain");
  });
});

describe("Should 3: real names and handles the contact rules or 'xxx' now refuse", () => {
  it("pass", () => {
    for (const n of ["P.de Jong", "J.De Vries", "M.De Luca", "A.Co", "Ana.Ca", "Jo.Ly", "Lu.Io", "xXx_Joe_xXx", "xXxSniperxXx"]) expect(refused(n), n).toBe(false);
  });
});

describe("Should 5: a zero-width joiner inside an Indic name", () => {
  it("passes (Sinhala 'Sri', Marathi eyelash ra)", () => {
    for (const n of ["ශ්‍රී", "र्‍य"]) expect(refused(n), n).toBe(false);
  });
});
