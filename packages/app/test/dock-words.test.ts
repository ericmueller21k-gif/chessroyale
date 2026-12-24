import { afterEach, describe, expect, it } from "vitest";
import type { ComponentChild, VNode } from "preact";
import { Extra, Long, Short, marked, struckWords } from "../src/components/DockWords.tsx";
import { ordinal } from "../src/screens/StageBreak.tsx";
import { loadLang, loadWords, t, tryWords, type Key, type Vars } from "../src/i18n/index.ts";

/** What a line draws, its marks written out: `<…>` Long, `(…)` Short, `+…+` Extra. */
function drawn(x: ComponentChild): string {
  if (x === null || x === undefined || typeof x === "boolean" || x === "") return "";
  if (typeof x !== "object") return String(x);
  if (Array.isArray(x)) return x.map(drawn).join("");
  const { type, props } = x as VNode<{ children?: ComponentChild }>;
  const inside = drawn(props.children);
  return type === Long ? `<${inside}>` : type === Short ? `(${inside})` : type === Extra ? `+${inside}+` : inside;
}
const line = (key: Key, vars?: Vars, parts?: Record<string, ComponentChild>) => drawn(marked(key, vars, parts));

afterEach(async () => {
  await loadLang("en");
  await loadWords(["boss"]);
});

describe("the boss dock's lines that mark their own words", () => {
  it("in English, the words and marks they had when they were written into the screens", () => {
    const [he, she] = [{ champion: "he" }, { champion: "she" }];
    expect(line("boss.dock.strikes", he)).toBe("He strikes< the boss>!");
    expect(line("boss.dock.thinking", {}, { boss: "Thud" })).toBe("Thud+ is thinking+…");
    expect(line("boss.dock.pickedOf", { n: 3, of: 8 })).toBe("3/8+ picked+");
    expect(line("boss.dock.strikeNeeds", { n: 1, of: 2 })).toBe("1/2 needed.< Pick your move.>");
    expect(line("boss.dock.takeDuel", { count: "two" })).toBe("<Take one of his two duels.>(Take a duel.)");
    expect(line("boss.dock.asking")).toBe("Asking+ the engine+…");
    expect(line("boss.dock.staggered")).toBe("<Boss staggered.>(Staggered.)");
    expect(line("boss.dock.blunder", { move: "Nb5" })).toBe("<Blunder: >Nb5");
    expect(line("boss.dock.chances", { from: 52, to: 9 })).toBe("<Your chances 52% → 9%>+(Chances )+(52→9%)");
    expect(line("boss.dock.losesGame")).toBe("<Throws the game away>(Loses the game)");
    expect(line("boss.dock.takesBlow", she)).toBe("She takes <the blow>(it)!");
    expect(line("boss.dock.backUp", { name: "The God King", ...he })).toBe("<The God King>(He) is back up");
    expect(line("boss.dock.fallen", { name: "The God Queen", ...she })).toBe("<The God Queen>(She) has fallen");
    expect(line("boss.dock.takenBack", { move: "Nb5" })).toBe("Nb5 <is >taken back");
    expect(line("boss.dock.leavesYou", { n: 2, ...he }, { bolt: "⚡" })).toBe("<He leaves you >⚡×2+( for you)+");
    expect(line("boss.dock.crowdPicksAgain")).toBe("<The crowd picks>(Pick) again");
    expect(line("boss.dock.answers", { name: "The God King", ...he })).toBe("<The God King>(He) answers< the call>…");
    expect(line("boss.dock.counting")).toBe("Counting< the votes>…");
    expect(line("boss.dock.kingPlays", { name: "God King", move: "e4", ...he })).toBe("<God King>(He) plays e4");
    expect(line("boss.dock.crowdPlays", { move: "e4" })).toBe("Crowd< plays>(:) e4");
    expect(line("boss.dock.watched", { move: "e4" })).toBe("<You watched · best >(Best: )e4");
    expect(line("boss.dock.calledNoScore", { n: 3, of: 8, ...she })).toBe("<3 of 8 called her · >no score");
    expect(line("boss.dock.youCalledNoScore", he)).toBe("<You called him · >no score");
    expect([t("boss.dock.darkCost", { cost: 5, n: 1 }), t("boss.dock.darkCost", { cost: 5, n: 4 }), t("boss.dock.bulbOut", { n: 6 })]).toEqual(["−5 · 1 try left", "−5 · 4 tries left", "Bulb out · 6 left"]);
  });

  it("struck: your place once it's known, and nothing about it before (it said \"You finish th.\", Dec 24)", () => {
    expect([1, 12, 43].map((n) => drawn(struckWords(n, ordinal)))).toEqual(["<You played worst. >You finish 1st.", "<You played worst. >You finish 12th.", "<You played worst. >You finish 43rd."]);
    expect([null, undefined, 0].map((n) => drawn(struckWords(n, ordinal)))).toEqual(Array(3).fill("You played worst."));
  });

  it("another language marks its own, in its own order", async () => {
    await loadLang("de");
    tryWords({ "boss.dock.thinking": "[+Gleich zieht ]{boss}…", "boss.dock.kingPlays": "{move}: [{name}|{champion|er|sie}]" });
    expect(line("boss.dock.thinking", {}, { boss: "Thud" })).toBe("+Gleich zieht +Thud…");
    expect(line("boss.dock.kingPlays", { name: "Reina", move: "e4", champion: "she" })).toBe("e4: <Reina>(sie)");
  });
});
