import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * No new English words written straight into a screen (Dec 24): what a player reads or a screen reader says comes from the languages' files
 * (docs/areas/languages.md). Read from the code: text between tags, a string drawn as a child, and the labels in SAID, a choice's both sides
 * too. A drawing's own letters (an SVG's <text>) aren't words. Not seen: a string kept in a variable or a list before it's drawn.
 * A text that stays English on purpose goes in the lists below, with its reason.
 */
const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const SAID = new Set(["aria-label", "aria-description", "aria-roledescription", "aria-valuetext", "title", "placeholder", "alt", "label", "text", "sub", "note"]);

/** Whole files in English on purpose. */
const FILES: readonly (readonly [RegExp, string])[] = [
  [/^screens\/Legal\.tsx$/, "the privacy policy and the terms"],
  [/^(change|dev|sizes)\//, "our own pages"],
  [/(^|\/)(scenes|scene-views)\.tsx$/, "our own pages' made-up screens"],
  [/^bench\//, "fair play's bench, which only admins see (docs/areas/fairplay.md)"],
  [/^rush\//, "Rush, a prototype only admins see (docs/areas/rush.md)"],
  [/^tutorial\/sample\//, "the tutorial kit's example, never shown"],
  [/^screens\/Tower\.tsx$/, "an earlier Battle Tower page, opened from nowhere, kept for later at Eric's word (2026-11-19-tower-flow.md)"],
];
/** Testers' and admins' own controls, by file and function: players never see them. */
const TESTERS: Readonly<Record<string, readonly string[]>> = {
  "components/BossDock.tsx": ["UltimateTest", "EngineMove", "BrainDebug"],
  "screens/Crates.tsx": ["AdminGrants"],
  "screens/Settings.tsx": ["ChampionOpening", "ChampionChoice", "SoundReport", "TowerFloorJump", "TestLadder", "LadderWhileAPlayer", "SantaUnlock"],
  "screens/SquadsMatch.tsx": ["CheatLines"],
};
/** The characters speak English in every language: what these say isn't looked at. */
const SPEECH = new Set(["Say", "Line"]);
/** Texts in English on purpose, by file. */
const TEXTS: Readonly<Record<string, readonly string[]>> = {
  // The name and its two halves.
  "components/FrontDoor.tsx": ["Hun", "Chess"],
  "components/WalkPictures.tsx": ["Hun", "Chess"],
  "components/Trade.tsx": ["HunChess"],
  // Lines that only hold a width: never seen.
  "components/Ticket.tsx": ["XP EARNED"],
  "screens/PublicProfile.tsx": ["Platinum III", "Pirate Hat", "Head · Opal", "Legendary"],
  // A boss's move, as his dock says it in every language ("Ginger plays e5"; banners.test.ts).
  "screens/Boss.tsx": ["plays"],
  // Names, then the testers' controls among a page's own.
  "screens/Crates.tsx": ["HunChess", "Admin", "Testing:", "Land on Transcendent", "Shiny", "Bonus crate"],
  "screens/Settings.tsx": [
    "Google{}",
    "TESTING",
    "See the game as a player",
    "Hides every admin tool, extra and test switch on this device, so the game looks and plays as it does for a player. The page loads again.",
    "For testers (admins). Players never see these: for them practice mode is off, and the eval bar is off for everyone.",
    "Practice mode",
    "Unlimited power-ups (the engine's top 3 moves, any time). You're marked",
    "with a light bulb",
    "on the leaderboard.",
    "Eval bar",
    "Off for now: the engine's winning chances in a bar beside the board, shown on no screen.",
    "Screen sizes ›",
  ],
  "screens/Squads.tsx": ["Skip votes", "Skip votes (test)"],
  "screens/SquadsMatch.tsx": ["Next round (test)", "Cheat lines (test)"],
  "screens/SquadsParty.tsx": ["Test lobbies", "TEST LOBBY", "Start", "Relay", "Pairs", "Final"],
  // A 1 v 1's extra checks, drawn only on the admins' bench and in the scenes: translated once Eric has approved the look, before any player
  // sees them (2027-01-01-extra-checks.md).
  "components/CheckCard.tsx": ["Your real game is waiting."],
  "components/CheckSwitch.tsx": [
    "Extra checks",
    "What are extra checks?",
    "Experimental",
    "Extra checks (experimental)",
    "Extra checks help keep 1 v 1 fair. You play with someone who has them on too, when there is one.",
    "At a random moment, both clocks stop and the board goes back to earlier positions. You each play some moves again, as you played them in the game.",
    "Then you each make two fast moves, with three seconds for each. If you run out, it costs you a little time on your clock.",
    "Everyone makes mistakes when they hurry, and that's fine. One check never decides anything.",
  ],
  "screens/duel-game.tsx": ["Extra checks are on.", "No extra checks this time. Nobody else had them on."],
};

const isWords = (s: string) => /[A-Za-z]{2,}/.test(s.replace(/&\w+;/g, ""));

/** The English words a file draws, each with its line; `{}` where a template has a value. */
function wordsIn(name: string, code: string): { line: number; text: string }[] {
  const file = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: { line: number; text: string }[] = [];
  const add = (at: ts.Node, text: string) => {
    const start = at.getStart() + (ts.isJsxText(at) ? at.getText().search(/\S/) : 0);
    if (isWords(text)) out.push({ line: file.getLineAndCharacterOfPosition(start).line + 1, text: text.trim().replace(/\s+/g, " ") });
  };
  const drawn = (e: ts.Expression | undefined): void => {
    if (!e) return;
    if (ts.isStringLiteralLike(e)) add(e, e.text);
    else if (ts.isTemplateExpression(e)) {
      add(e, [e.head.text, ...e.templateSpans.map((s) => s.literal.text)].join("{}"));
      for (const s of e.templateSpans) drawn(s.expression);
    } else if (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e)) drawn(e.expression);
    else if (ts.isConditionalExpression(e)) (drawn(e.whenTrue), drawn(e.whenFalse));
    else if (ts.isBinaryExpression(e)) {
      const k = e.operatorToken.kind;
      if (k === ts.SyntaxKind.AmpersandAmpersandToken) drawn(e.right);
      else if (k === ts.SyntaxKind.BarBarToken || k === ts.SyntaxKind.QuestionQuestionToken || k === ts.SyntaxKind.PlusToken) (drawn(e.left), drawn(e.right));
    }
  };
  const visit = (n: ts.Node): void => {
    if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === "text") return;
    if (ts.isJsxSelfClosingElement(n) && SPEECH.has(n.tagName.getText())) return;
    if (ts.isFunctionDeclaration(n) && n.name && TESTERS[name]?.includes(n.name.text)) return;
    if (ts.isJsxText(n)) add(n, n.text);
    else if (ts.isJsxExpression(n) && (ts.isJsxElement(n.parent) || ts.isJsxFragment(n.parent))) drawn(n.expression);
    else if (ts.isJsxAttribute(n) && SAID.has(n.name.getText()) && n.initializer) drawn(ts.isJsxExpression(n.initializer) ? n.initializer.expression : (n.initializer as ts.StringLiteral));
    ts.forEachChild(n, visit);
  };
  visit(file);
  return out;
}

const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".tsx") && !FILES.some(([re]) => re.test(f)));

describe("English words written straight into a screen", () => {
  it("there are none but the lists': a player's words go in i18n/<area>/en.json, read with t()", () => {
    const found = files.flatMap((f) => wordsIn(f, readFileSync(SRC + f, "utf8")).filter((w) => !TEXTS[f]?.includes(w.text)).map((w) => `${f}:${w.line} "${w.text}"`));
    expect(found).toEqual([]);
  });

  it("the lists hold only what's still there", () => {
    const gone = Object.entries(TEXTS).flatMap(([f, texts]) => {
      const there = new Set(wordsIn(f, readFileSync(SRC + f, "utf8")).map((w) => w.text));
      return texts.filter((x) => !there.has(x)).map((x) => `${f} "${x}"`);
    });
    expect(gone).toEqual([]);
  });

  it("it finds a text, a string child, a choice, a template and a label, and leaves the rest alone", () => {
    const found = (code: string) => wordsIn("a.tsx", code).map((w) => w.text);
    expect(found(`<p class="big note">Hello there <b>{on ? "Yes sir" : t("a.no")}</b>{n > 1 && \`\${n} moves\`}</p>`)).toEqual(["Hello there", "Yes sir", "{} moves"]);
    expect(found(`<button aria-label={x ?? "Close it"} title="Shut" data-x="abc" />`)).toEqual(["Close it", "Shut"]);
    expect(found(`<Say text="It's time." />`)).toEqual([]);
    expect(found(`<svg><text>BOSS</text></svg>`)).toEqual([]);
    expect(found(`<i>{t("a.b")} · {n}/{of} ×2</i>`)).toEqual([]);
  });
});
