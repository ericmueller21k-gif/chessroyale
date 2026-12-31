import { describe, expect, it } from "vitest";
import { BOSS_ROSTER } from "@chessroyale/core";
import { CARDS, DECK, PACK, UNIT, buildDeck, cardDef, copiesAllowed, deckFor, deckProblem, newBattle, openPacks, PIECES, step, unitDef, TICK_MS, type CardDef, type CardEffect } from "@chessroyale/chess/rush";
import { HEROES, heroOf, type Hero } from "../src/rush/heroes.ts";

/** The numbers a player reads for an effect. */
function shown(e: CardEffect): number[] {
  const secs = (steps: number) => (steps * TICK_MS) / 1000;
  const files = "where" in e && e.where === "wide" ? [3] : [];
  switch (e.do) {
    case "status": return [...files, secs(e.steps), ...(e.power ? [e.power] : [])];
    case "damage": return [...files, e.amount];
    case "zapSame": return [e.amount];
    case "turn": return [...files, ...(e.count ? [e.count] : [])];
    case "shove": return [...files, e.squares];
    case "pull": return [secs(e.steps)];
    case "wind": case "unwind": return [...files, e.notches];
    case "send": return [e.count];
    case "wall": return [secs(e.steps), ...(e.ranks > 1 ? [e.ranks] : [])];
    case "bar": return [e.amount / UNIT];
    case "draw": return [e.count];
    case "upgrade": return e.percent === 100 ? [] : [Math.abs(e.percent)];
    case "swap": return [...files, ...(e.count > 1 ? [e.count] : [])];
    case "hero": return [];
  }
}
/** The hero a card drops, if he has a trick of his own: his card then says it in a second sentence. */
const tricked = (c: CardDef): Hero | null => {
  const id = c.effects.flatMap((e) => (e.do === "hero" ? [e.hero] : []))[0];
  return id && HEROES[id]?.trick ? heroOf(`hero:${id}`) : null;
};
/** Cards with no room for all of their trick's numbers. */
const NO_ROOM = ["octopus", "stargazer", "grex", "clown", "alfil", "smudgy", "birdie"].map((id) => `hero-${id}`);
const read = (text: string): number[] => [...text.matchAll(/\d+(\.\d+)?/g)].map((m) => Number(m[0]));
const each = (f: (c: CardDef) => void) => { for (const c of CARDS) f(c); };

describe("Rush's cards", () => {
  it("each has its own id and name, and one plain sentence, or two for a hero with a trick", () => {
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
    expect(new Set(CARDS.map((c) => c.name)).size).toBe(CARDS.length);
    each((c) => {
      expect(c.text, c.id).toMatch(tricked(c) ? /^[A-Z][^.!?]*\. Every (second|\d+ seconds) [^.!?]*\.$/ : /^[A-Z][^.!?]*\.$/);
      expect(c.text.length, c.id).toBeLessThanOrEqual(105);
      expect(c.name.length, c.id).toBeLessThanOrEqual(20);
    });
  });

  it("each sentence says its effects' numbers and no others", () => {
    each((c) => {
      const says = new Set(read(c.text));
      const hero = tricked(c);
      const lands = c.effects.flatMap(shown);
      const beat = hero ? (hero.every * TICK_MS) / 1000 : 0;
      if (hero) expect(c.text, c.id).toContain(beat === 1 ? "Every second " : `Every ${beat} seconds `);
      const all = hero ? [...lands, ...(beat === 1 ? [] : [beat]), ...hero.trick.flatMap(shown)] : lands;
      const does = new Set(NO_ROOM.includes(c.id) ? all.filter((n) => says.has(n) || lands.includes(n)) : all);
      expect([...says].sort(), `${c.id}: ${c.text}`).toEqual([...does].sort());
    });
  });

  it("each sentence and aim say where it lands", () => {
    each((c) => {
      const wheres = c.effects.flatMap((e) => ("where" in e ? [e.where] : e.do === "hero" && !tricked(c) ? ["file"] : []));
      if (wheres.includes("file")) expect(c.text, c.id).toMatch(/your file/);
      if (wheres.includes("board")) expect(c.text, c.id).toMatch(/every|all |any piece|nearest your edge|most common/);
      if (wheres.includes("file") || wheres.includes("wide")) expect(c.aim, c.id).toBe("file");
      if (c.aim === "file") expect(c.type === "hero" || wheres.some((w) => w === "file" || w === "wide"), c.id).toBe(true);
      if (c.effects.every((e) => e.do === "upgrade" || e.do === "bar" || e.do === "draw")) expect(c.aim, c.id).toBe("self");
    });
  });

  it("an upgrade of 100% says twice, and one below zero says less", () => {
    each((c) => c.effects.forEach((e) => {
      if (e.do !== "upgrade") return;
      expect(/twice/.test(c.text), c.id).toBe(e.percent === 100);
      expect(/ less /.test(c.text), c.id).toBe(e.percent < 0);
    }));
  });

  it("a passive only upgrades, a hero card drops one hero, and only a legendary is gone once played", () => {
    each((c) => {
      expect(c.effects.length, c.id).toBeGreaterThan(0);
      expect(c.effects.every((e) => e.do === "upgrade"), c.id).toBe(c.type === "passive");
      expect(c.effects.filter((e) => e.do === "hero").length, c.id).toBe(c.type === "hero" ? 1 : 0);
      expect(!!c.once, c.id).toBe(c.rarity === "legendary");
    });
  });

  it("a stronger card of a family needs a higher level and costs more", () => {
    each((c) => {
      const next = CARDS.find((d) => d.family === c.family && d.tier === c.tier + 1);
      if (next) expect(next.cost, `${c.id} ${c.cost} → ${next.id} ${next.cost}`).toBeGreaterThan(c.cost);
    });
  });

  it("a price is a whole number from 1 to 9, and a hero is never cheap", () => {
    each((c) => {
      expect(Number.isInteger(c.cost / UNIT), c.id).toBe(true);
      expect(c.cost / UNIT, c.id).toBeGreaterThanOrEqual(c.rarity === "legendary" ? 6 : c.type === "hero" ? 5 : 1);
      expect(c.cost / UNIT, c.id).toBeLessThanOrEqual(9);
    });
  });

  it("every piece in the tray has an upgrade of its own", () => {
    for (const kind of PIECES) expect(CARDS.some((c) => c.effects.some((e) => e.do === "upgrade" && e.kinds !== "all" && e.kinds.includes(kind))), kind).toBe(true);
  });

  it("nothing tells of the Hidden Boss or the Snowman, nor of what a locked boss does", () => {
    each((c) => {
      expect(["recluse", "abominable-snowman"], c.id).not.toContain(c.from);
      expect(`${c.name} ${c.text}`, c.id).not.toMatch(/hidden boss|fischer|snowman|cyclone|frostfire|soul blade|sleigh|two worlds|naughty|tower/i);
      const locked = BOSS_ROSTER.find((b) => b.id === c.from)?.unlock;
      // (Gravity Well is Eric's own ask; cards.ts marks it LOCKED.)
      if (locked) expect(c.type === "hero" || c.id === "gravity-well", c.id).toBe(true);
    });
  });
});

describe("Rush's cards in the battle", () => {
  /** Level 3, a full bar, and walkers of both sides on every file. */
  function midBattle(card: CardDef | null) {
    const b = newBattle(7, [[], []]);
    b.tick = 2800;
    for (let file = 0; file < 8; file++)
      for (const side of [0, 1] as const) {
        b.sides[side].bar = 10 * UNIT;
        step(b, [{ side, do: "aim", file }, { side, do: "wind", piece: file % 2 ? "bishop" : "pawn" }]);
        step(b, [{ side, do: "send" }]);
      }
    for (let i = 0; i < 25; i++) step(b, []);
    b.sides[0].bar = 10 * UNIT;
    const events = card ? (b.sides[0].hand.push(card.id), step(b, [{ side: 0, do: "aim", file: 4 }, { side: 0, do: "card", card: card.id }])) : step(b, []);
    return { b, events };
  }
  const plain = midBattle(null).b;

  it("each can be played, takes its cost and does what it says", () => {
    each((c) => {
      const { b, events } = midBattle(c);
      expect(events, c.id).toContainEqual({ e: "card", side: 0, card: c.id, file: 4 });
      const gained = c.effects.reduce((n, e) => n + (e.do === "bar" ? e.amount : 0), 0);
      expect(b.sides[0].bar, c.id).toBe(Math.min(10 * UNIT, 10 * UNIT - c.cost + gained));
      for (const e of c.effects) {
        if (e.do === "hero") expect(b.units.filter((u) => u.kind === `hero:${e.hero}` && u.side === 0), c.id).toHaveLength(1);
        else if (e.do === "upgrade") for (const kind of e.kinds === "all" ? PIECES : e.kinds) expect(unitDef(b, 0, kind), `${c.id} ${kind}`).not.toEqual(unitDef(plain, 0, kind));
        else if (e.do === "draw") expect(b.sides[0].drawIn, c.id).toBeGreaterThan(0);
        else if (e.do === "wall") expect(b.walls, c.id).toHaveLength(e.ranks);
        else if (e.do !== "bar") expect(JSON.stringify([b.units, b.pull]), c.id).not.toBe(JSON.stringify([plain.units, plain.pull]));
      }
    });
  });
});

describe("Rush's packs and decks", () => {
  const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);

  it("a pack is 3 commons, an uncommon and a rare that's sometimes a legendary", () => {
    let legendary = 0;
    for (const seed of seeds) {
      const packs = openPacks(seed);
      expect(packs).toHaveLength(PACK.count);
      for (const pack of packs) {
        const rarities = pack.map((id) => cardDef(id)!.rarity);
        expect(rarities.slice(0, 4)).toEqual(["common", "common", "common", "uncommon"]);
        expect(["rare", "legendary"]).toContain(rarities[4]);
        expect(new Set(pack).size).toBe(5);
        if (rarities[4] === "legendary") legendary++;
      }
    }
    const share = legendary / (seeds.length * PACK.count);
    expect(share).toBeGreaterThan(0.09);
    expect(share).toBeLessThan(0.16);
  });

  it("the same seed opens the same packs and builds the same deck", () => {
    expect(openPacks(5)).toEqual(openPacks(5));
    expect(deckFor(5)).toEqual(deckFor(5));
    expect(deckFor(5)).not.toEqual(deckFor(6));
  });

  it("ten packs always make a good deck, and so does a ready-made one", () => {
    for (const seed of seeds) {
      const owned = openPacks(seed).flat();
      const deck = buildDeck(seed, owned);
      expect(deckProblem(deck, owned)).toBeNull();
      expect(deckProblem(deckFor(seed))).toBeNull();
      for (const d of [deck, deckFor(seed)]) expect(d.filter((id) => cardDef(id)!.tier === 1).length).toBeGreaterThanOrEqual(8);
    }
  });

  it("a deck's rules: 20 cards, 3 of one, 1 of a legendary, only cards you have", () => {
    const deck = deckFor(1);
    expect(deckProblem(deck.slice(1))).toBe("size");
    expect(deckProblem([...deck.slice(1), "no-such-card"])).toBe("unknown");
    expect(deckProblem(Array(DECK.size).fill("fire"))).toBe("copies");
    expect(deckProblem(deck, deck.slice(1))).toBe("notOwned");
    expect(copiesAllowed(cardDef("gravity-well")!)).toBe(1);
  });
});
