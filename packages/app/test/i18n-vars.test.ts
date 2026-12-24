import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Where the code writes a text's key out, it gives every `{name}` the text has (Dec 24, a review: `{name}` typed `{nme}` in an en.json
 * passed every test, and the player would have read "{nme}"). Read from the code itself, never by running it. Not checked: a key kept in a
 * list or built from parts, and values passed as a variable. A translation's own placeholders are English's: i18n.test.ts.
 */
const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).map((f) => f.replaceAll("\\", "/"));
const words: Record<string, string> = Object.assign({}, ...files.filter((f) => /(^|\/)(i18n\/\w+|words)\/en\.json$/.test(f)).map((f) => JSON.parse(readFileSync(SRC + f, "utf8"))));
const holes = (key: string) => [...new Set([...words[key]!.matchAll(/\{(\w+)(?:\|[^{}]*)?\}/g)].map((m) => m[1]!))];

/** The functions that say a text by its key, their values second (`rich` has a third argument for the plain ones); `<Fit k vars>` is the same. */
const SAYS = new Set(["t", "tx", "say", "tt", "rich", "inEnglish", "dockSay", "marked"]);

/** The keys an expression can be: a key, or a choice between keys; null when it's anything else. */
function keysOf(e: ts.Expression): string[] | null {
  if (ts.isStringLiteralLike(e)) return e.text in words ? [e.text] : null;
  if (ts.isParenthesizedExpression(e) || ts.isAsExpression(e)) return keysOf(e.expression);
  if (!ts.isConditionalExpression(e)) return null;
  const [a, b] = [keysOf(e.whenTrue), keysOf(e.whenFalse)];
  return a && b && [...a, ...b];
}
/** The names an expression gives values for; null when it isn't written out here. */
function given(e: ts.Expression | undefined): string[] | null {
  if (!e) return [];
  if (!ts.isObjectLiteralExpression(e)) return null;
  const names = e.properties.map((p) => (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : null));
  return names.includes(null) ? null : (names as string[]);
}

function check(name: string, code: string): { misses: string[]; checked: number } {
  const file = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const misses: string[] = [];
  let checked = 0;
  const look = (key: ts.Expression | undefined, vars: readonly (ts.Expression | undefined)[], at: ts.Node) => {
    const keys = key && keysOf(key);
    const lists = vars.map(given);
    if (!keys || lists.includes(null)) return;
    const names = lists.flatMap((l) => l!);
    for (const k of keys) {
      checked++;
      const missing = holes(k).filter((h) => !names.includes(h));
      if (missing.length) misses.push(`${name}:${file.getLineAndCharacterOfPosition(at.getStart()).line + 1} ${k}: no value for ${missing.map((m) => `{${m}}`).join(", ")}`);
    }
  };
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && SAYS.has(n.expression.text)) look(n.arguments[0], n.arguments.slice(1), n);
    if ((ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && n.tagName.getText() === "Fit") {
      const attr = (a: string) => {
        const init = n.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === a)?.initializer;
        return init && (ts.isJsxExpression(init) ? init.expression : (init as ts.StringLiteral));
      };
      look(attr("k"), [attr("vars")], n);
    }
    ts.forEachChild(n, visit);
  };
  visit(file);
  return { misses, checked };
}

describe("a text's placeholders", () => {
  it("each has its value wherever the text's key is written out", () => {
    const all = files.filter((f) => /\.tsx?$/.test(f) && existsSync(SRC + f)).map((f) => check(f, readFileSync(SRC + f, "utf8")));
    expect(all.flatMap((x) => x.misses)).toEqual([]);
    // (Most of the game's texts, so a change that made this look at none of them shows.)
    expect(all.reduce((n, x) => n + x.checked, 0)).toBeGreaterThan(2500);
  });

  it("a missing or misspelled one is found, in a call, a choice of keys and a Fit label", () => {
    const [key] = Object.entries(words).find(([, v]) => /^[^{]*\{n\}[^{]*$/.test(v))!;
    expect(check("a.tsx", `t("${key}", { n: 1 })`)).toEqual({ misses: [], checked: 1 });
    expect(check("a.tsx", `t(x ? "${key}" : "${key}", { m: 1 });\n<Fit k="${key}" />`).misses).toEqual([`a.tsx:1 ${key}: no value for {n}`, `a.tsx:1 ${key}: no value for {n}`, `a.tsx:2 ${key}: no value for {n}`]);
    expect(check("a.tsx", `t("${key}", vars)`).checked).toBe(0);
  });
});
