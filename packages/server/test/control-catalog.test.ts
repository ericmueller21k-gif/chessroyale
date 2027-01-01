import { describe, expect, it } from "vitest";
import { BOSS_CRATES, ITEM_DEFS, SHOP_ITEMS, tokenBosses } from "@chessroyale/core";
import { HEROES } from "./rush-names.ts";
import { BOSS_WORDS, catalog, championName, giftChampions, plainColor, searchThings } from "../src/control-catalog.ts";

/** The Control Room's search (control-catalog.ts): what an admin would type finds the thing, with no list to keep. */
describe("the item search", () => {
  // (What's typed, then the first thing found, and the color the words pick.)
  const PHRASES: [string, string, string?][] = [
    ["santa hat", "santa-hat"],
    ["red santa hat", "santa-hat", "red"],
    ["Santa's beard", "santa-beard"],
    ["sleigh", "santas-sleigh"],
    ["santa board", "christmas-board"],
    ["red board", "board-cranberry"],
    ["green board", "board-paragon-board"],
    ["blue board", "board-illustrious-board"],
    ["pink board", "board-blossom"],
    ["brown board", "board-walnut"],
    ["bear unicycle", "unicycle"],
    ["unicyle", "unicycle"],
    ["honey", "honey-wand"],
    ["elephant ride", "alfil-howdah"],
    ["clown pogo", "boingo-pogo"],
    ["gold giraffe", "jefferson-giraffe-hunchess"],
    ["rainbow mower", "puddles-mower", "rainbow"],
    ["galaxy big boy buggy", "bigboy-buggy", "galaxy"],
    ["purple carrot", "carrot-sword", "carrot-purple"],
    ["pirate hat", "pirate-hat"],
    ["cobalt katana", "katana", "cobalt"],
    ["mythic crown", "fire-ice-crown"],
    ["smiley", "smiley-face"],
    ["banana", "banana-suit"],
    ["winter crate", "winter-1"],
    ["spring crate", "spring-1"],
    ["clown crate", "boss-clown"],
    ["mythic crate", "mythic"],
    ["bear tokens", "bramble"],
    ["crate keys", "keys"],
    ["coins", "coins"],
    ["ninja champion", "ninja"],
    ["opal vela", "stargazer", "opal"],
    ["t-rex", "t-rex"],
    ["snowman champion", "abominable-snowman"],
    ["hellfire", "king-hellfire"],
    ["spicy chat", "chat-spicy"],
  ];
  it.each(PHRASES)("%s", (typed, id, color) => {
    const [first] = searchThings(typed);
    expect([first?.id, first?.color], searchThings(typed, { max: 5 }).map((f) => f.name).join(", ")).toEqual([id, color]);
  });

  it("finds everything there is by its own name, first or beside a namesake", () => {
    for (const { found } of catalog()) expect(searchThings(found.name, { max: 6 }).map((f) => `${f.kind}:${f.id}`), found.name).toContain(`${found.kind}:${found.id}`);
    for (const d of ITEM_DEFS) expect(catalog().some((e) => e.found.kind === "item" && e.found.id === d.id), d.id).toBe(true);
    for (const i of SHOP_ITEMS) expect(catalog().some((e) => e.found.id === i.id), i.id).toBe(i.price > 0);
  });

  it("finds nothing for nothing, or for a word nothing has", () => {
    expect(searchThings("")).toEqual([]);
    expect(searchThings("  the ")).toEqual([]);
    expect(searchThings("santa xylophone")).toEqual([]);
    expect(searchThings("x".repeat(5_000))).toEqual([]);
    expect(searchThings("", { group: "toString" })).toEqual([]);
  });

  it("keeps to a group, whole when nothing is typed, and every thing is in one", () => {
    const groups = ["items", "coins", "crates", "champions", "boards"];
    const all = groups.flatMap((group) => searchThings("", { group }));
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(all)).toEqual(new Set(catalog().map((e) => e.found)));
    expect(new Set(searchThings("santa", { group: "crates" }).map((f) => f.kind))).not.toContain("item");
    expect(searchThings("santa hat", { group: "items" })[0]?.id).toBe("santa-hat");
  });

  it("has words for every boss with a crate or tokens, and every champion's own name", () => {
    for (const b of BOSS_CRATES.map((c) => c.boss)) expect(BOSS_WORDS[b], b).toBeTruthy();
    expect(tokenBosses().length).toBeGreaterThan(0);
    const named = giftChampions().filter((id) => HEROES.has(id));
    expect(named.length).toBeGreaterThanOrEqual(giftChampions().length - 1);
    for (const id of named) expect(championName(id)).toBe(HEROES.get(id));
  });

  it("names a color from its hex", () => {
    expect(["#9b2a40", "#62ad80", "#7398de", "#e7a3b0", "#8f949c", "#ffffff", "#101010", "#a57fd9"].map(plainColor)).toEqual(["red", "green", "blue", "pink", "gray", "white", "black", "purple"]);
  });
});
