import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const src = join(import.meta.dirname, "../src");

/** `text` cut at the top level (outside every bracket) where `at` says. */
function cut(text: string, at: RegExp): string[] {
  const parts = [""];
  let depth = 0;
  for (const c of text) {
    if ("([".includes(c)) depth++;
    if (")]".includes(c)) depth--;
    if (!depth && at.test(c)) parts.push("");
    else parts[parts.length - 1] += c;
  }
  return parts;
}

/** Every selector in the styles that looks inside something (`:has()`) to style something else, and what it styles. */
const styled = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".css"))
  .flatMap((f) => [...readFileSync(join(src, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{};]+)\{/g)].flatMap(([, list]) => cut(list!, /,/).map((s) => ({ f, s: s.trim().replace(/\s+/g, " ") }))))
  .filter(({ s }) => s.includes(":has(") && !s.startsWith("@"))
  .map(({ f, s }) => ({ at: `${f}: ${s}`, subject: cut(s, /[ >+~]/).at(-1)!, before: cut(s, /[ >+~]/).slice(0, -1).join(" ") }))
  .filter(({ before }) => before.includes(":has("));

/**
 * The browser keeps one list of what every `:has()` rule styles, and restyles all of it near each change to the page (Dec 31): one rule that
 * ended in `> *`, for a tower item's chip, had a 50 v 50 restyle all 800 elements at each pick. So a rule names what it styles.
 */
test("a rule that uses :has() names the class it styles, never everything or every span", () => {
  expect(styled.length).toBeGreaterThan(100);
  expect(styled.filter(({ subject }) => !/[.#[]/.test(subject) && !/^(button|strong)$/.test(subject)).map(({ at }) => at)).toEqual([]);
});

/** The same list: 50 rows of 8 parts each beside a computer's board. The 50 v 50's scoreboard has its own class (`of-fifty`) for this. */
test("no rule that uses :has() styles the scoreboard's rows", () => {
  expect(styled.filter(({ subject }) => /\.(tower-row|t-(pos|rank|name|pts|avg|elo|bank|pu))\b/.test(subject)).map(({ at }) => at)).toEqual([]);
});
