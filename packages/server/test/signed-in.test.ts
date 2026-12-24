import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCOUNT_SIGNED_IN, isSignedIn, signedInSql } from "../src/signed-in.ts";

/** One place says what a signed-in account is (Dec 24): a query with its own version of it would forget the next way in, as a password was. */

const src = new URL("../src/", import.meta.url);
const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith(".ts") && f !== "signed-in.ts");

describe("who is signed in", () => {
  it("is decided in signed-in.ts alone: no other file tests an email and a Google id together", () => {
    const own = [
      /\bemail\s+IS\s+(?:NOT\s+)?NULL\s*(?:\)|\s)*\s*(?:OR|AND)\s*\(?\s*(?:\w+\.)?google_sub\b/i,
      /\bgoogle_sub\s+IS\s+(?:NOT\s+)?NULL\s*(?:\)|\s)*\s*(?:OR|AND)\s*\(?\s*(?:\w+\.)?email\b/i,
      /\bemail\s*(?:\|\||\?\?)\s*!?[\w.?!]*google_sub\b/,
      /\bgoogle_sub\s*(?:\|\||\?\?)\s*!?[\w.?!]*\bemail\b/,
      /![\w.?]*\bemail\s*&&\s*![\w.?]*google_sub\b/,
      /\bpass_at\s+IS\s+(?:NOT\s+)?NULL/i,
    ];
    const found = files.flatMap((f) =>
      readFileSync(new URL(f, src), "utf8")
        .split("\n")
        .flatMap((line, i) => (own.some((r) => r.test(line)) ? [`${f}:${i + 1}: ${line.trim().slice(0, 120)}`] : [])),
    );
    expect(found).toEqual([]);
  });

  it("any one way in is enough, in the code and in SQL", () => {
    const none = { email: null, google_sub: null, pass_at: null };
    expect([null, none].map(isSignedIn)).toEqual([false, false]);
    for (const way of [{ email: "a@b.co" }, { google_sub: "g" }, { pass_at: 1 }]) expect(isSignedIn({ ...none, ...way })).toBe(true);
    for (const col of ["email", "google_sub", "pass_at"]) for (const sql of [signedInSql(), signedInSql("u."), ACCOUNT_SIGNED_IN]) expect(sql).toContain(`${col} IS NOT NULL`);
  });
});
