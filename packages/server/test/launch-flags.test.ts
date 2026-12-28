import { describe, expect, it } from "vitest";
import { GLOBAL_CHAT_BOTS, LAUNCH, SHOP_FREE } from "@chessroyale/core";
import { wranglerConfig } from "./wrangler-config.ts";

/**
 * Before launch, the test accounts' service token goes back to empty and residents stop playing (wrangler.jsonc's comments; ROADMAP.md). The accounts audit of Dec 3 found that a
 * comment nothing checks: this test fails while LAUNCH.launched is on and any of them is still set. (Variables set in the dashboard aren't
 * in the repository: DEPLOY.md's launch steps list them.)
 */
type Vars = Record<string, string | undefined>;

/** What a launched Worker's variables must not hold (empty: none). */
export function launchProblems(vars: Vars): string[] {
  const set = (k: string) => !!vars[k]?.trim();
  const out: string[] = [];
  if (set("TEST_ACCOUNTS_CLIENT_ID")) out.push("TEST_ACCOUNTS_CLIENT_ID is set: test accounts can be made through Access");
  // (Their token stays for the host's checks, Dec 26: with RESIDENTS_PLAY "0" the server lets it make and sign in nobody, residents.test.ts.)
  if (set("RESIDENTS_CLIENT_ID") && vars.RESIDENTS_PLAY?.trim() !== "0") out.push("RESIDENTS_PLAY isn't 0: the residents' token can make residents and sign them in");
  if (vars.TEST_SWITCHES === "1") out.push("TEST_SWITCHES is on: every player gets the test switches");
  if (vars.E2E_SQL) out.push("E2E_SQL is set: the e2e's database route is open");
  const ops = vars.OPS_ACCESS_CLIENT_ID?.trim();
  if (ops && (ops === vars.TEST_ACCOUNTS_CLIENT_ID?.trim() || ops === vars.RESIDENTS_CLIENT_ID?.trim())) out.push("the health view's token is a test token");
  return out;
}

describe("launch flags", () => {
  it("while LAUNCH.launched is on, wrangler.jsonc lets no test token in (and nothing of the tests' is on)", () => {
    // (Before launch they're expected: the director's scripts and the residents use them. The next test keeps the check honest meanwhile.)
    if (LAUNCH.launched) expect(launchProblems(wranglerConfig().vars as Vars)).toEqual([]);
  });

  it("while LAUNCH.launched is on, the beta's switches are off: no bots in the global chat, and the shop isn't free", () => {
    // (Eric, Oct 9: "off when the game goes live". The pass 3 audit's #50, Dec 6: nothing checked either one.)
    if (LAUNCH.launched) expect({ GLOBAL_CHAT_BOTS, SHOP_FREE }).toEqual({ GLOBAL_CHAT_BOTS: false, SHOP_FREE: false });
  });

  it("the check itself finds each one (so the guard isn't empty before launch)", () => {
    expect(launchProblems({})).toEqual([]);
    expect(launchProblems({ OPS_ACCESS_CLIENT_ID: "ops.access" })).toEqual([]);
    expect(launchProblems({ TEST_ACCOUNTS_CLIENT_ID: "t.access", RESIDENTS_CLIENT_ID: "r.access", TEST_SWITCHES: "1", E2E_SQL: "k", OPS_ACCESS_CLIENT_ID: "t.access" })).toHaveLength(5);
    // The residents' token alone: fine only with RESIDENTS_PLAY "0", written out.
    expect(launchProblems({ RESIDENTS_CLIENT_ID: "r.access", RESIDENTS_PLAY: "0" })).toEqual([]);
    for (const v of [undefined, "", "1", "off"]) expect(launchProblems({ RESIDENTS_CLIENT_ID: "r.access", RESIDENTS_PLAY: v }), String(v)).toHaveLength(1);
    // Today's file, launched: what's still set for the beta is named, and only that.
    const vars = wranglerConfig().vars as Vars;
    expect(Object.keys(vars)).toEqual(expect.arrayContaining(["TEST_ACCOUNTS_CLIENT_ID", "RESIDENTS_CLIENT_ID", "RESIDENTS_PLAY", "OPS_ACCESS_CLIENT_ID"]));
    const told = launchProblems(vars).join("\n");
    const test = vars.TEST_ACCOUNTS_CLIENT_ID;
    expect(["TEST_ACCOUNTS_CLIENT_ID", "RESIDENTS_PLAY", "test token"].map((x) => told.includes(x))).toEqual([!!test, vars.RESIDENTS_PLAY !== "0", !!test && test === vars.OPS_ACCESS_CLIENT_ID]);
  });
});
