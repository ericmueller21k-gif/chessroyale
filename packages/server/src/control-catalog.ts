/**
 * The Control Room's search (Dec 31): everything an admin can give, found by what they'd type ("santa hat", "red board", "bear unicycle").
 * Built from the items' own data, so a new item, crate, board or champion is there with no list to add it to. Every word typed has to
 * match; a color word also picks that color. Server-side: none of it ships to players.
 */
import {
  BOSS_CRATES,
  CHROMAS,
  CLAUS_CRATE,
  CRATES,
  EXCLUSIVE_COLORS,
  ITEM_COLORS,
  ITEM_DEFS,
  MYTHIC_CRATE,
  SHOP,
  SHOP_ITEMS,
  SLOT_NAMES,
  SMILEY_EXPRESSIONS,
  SNOWMAN_PRIZE,
  bossOfRide,
  crateName,
  neverTrades,
  ownColors,
  tierInfo,
  tokenBosses,
  tradeable,
  type ItemDef,
  type ItemSlot,
  type ShopItem,
} from "@chessroyale/core";

/** Something that can be given: what the page shows, and what control-acts.ts's `give` takes. */
export interface Found {
  kind: "item" | "board" | "king" | "chat" | "crate" | "champion" | "tokens" | "keys" | "coins";
  id: string;
  name: string;
  /** What it is, in a few words ("Rare · Head"). */
  about: string;
  /** The crates it comes from, by name. */
  crates?: string[];
  /** The colors it can come in, and a second one for an item with two. */
  colors?: { id: string; name: string; hex: string }[];
  colors2?: { id: string; name: string; hex: string }[];
  /** The Smiley Face's expressions. */
  faces?: { id: string; name: string }[];
  /** The color the words typed picked. */
  color?: string;
  /** It never trades, so the "can be traded" tick stays off. */
  neverTrades?: true;
}

/** What people call each place on the pawn, beside its name. */
const SLOT_WORDS: Record<ItemSlot, string> = {
  head: "hat helmet headwear",
  face: "mask facewear",
  skin: "suit clothes body shirt",
  weapon: "hand held",
  ride: "mount vehicle",
  outfit: "suit costume",
  board: "chessboard",
};
/** What each boss is, for "bear unicycle" (the data holds only an icon; control-catalog.test.ts fails for a boss with a crate and no words). */
export const BOSS_WORDS: Readonly<Record<string, string>> = {
  tiger: "tiger cat",
  gardener: "gardener duck garden",
  alfil: "elephant mammoth",
  bigboy: "baby",
  timber: "beaver log wood",
  dash: "cheetah cat",
  hollow: "shadow dark ghost",
  pig: "pig cowboy farm",
  grex: "giraffe zookeeper",
  gingerbread: "gingerbread cookie",
  folio: "paper origami book",
  smudgy: "painter paint artist",
  clown: "clown circus",
  birdie: "bird conductor",
  bramble: "bear honey circus",
};
/** Champions whose name isn't their id's words (the cards' names: packages/chess/src/rush/cards; the test compares them all). */
const CHAMPION_NAMES: Readonly<Record<string, string>> = { stargazer: "Vela", sumo: "Sumo Wrestler", "t-rex": "T-Rex" };
export const championName = (id: string): string => CHAMPION_NAMES[id] ?? id.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
/** Every champion there is to give. */
export const giftChampions = (): string[] => [...new Set([...SHOP.champions.roll, SNOWMAN_PRIZE.champion])];

/** A color's plain name from its hex, so "red board" finds a board with no word for it in its data. */
export function plainColor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * light - 1));
  if (light > 0.9) return "white";
  if (light < 0.12) return "black";
  if (sat < 0.12) return "gray";
  const d = max - min;
  const hue = (60 * (max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360;
  if (hue < 12 || hue >= 345) return light > 0.7 ? "pink" : "red";
  if (hue < 42) return light < 0.6 && sat < 0.6 ? "brown" : "orange";
  if (hue < 65) return "yellow";
  if (hue < 165) return "green";
  if (hue < 195) return "teal";
  if (hue < 255) return "blue";
  return hue < 300 ? "purple" : "pink";
}

type Color = { id: string; name: string; hex: string };
const slim = (c: Color): Color => ({ id: c.id, name: c.name, hex: c.hex });
const colorWords = (c: Color) => `${c.name} ${plainColor(c.hex)}`;
/** The colors an item can come in: its own list, or the usual ones and, for a boss's ride, the colors only his crate gives. */
export const itemColors = (def: ItemDef): Color[] => (ownColors(def.id) ?? [...ITEM_COLORS, ...(bossOfRide(def.id) ? EXCLUSIVE_COLORS : [])]).map(slim);
/** Whether a copy of it could ever trade. */
export const canTrade = (def: string): boolean => tradeable(def) && !neverTrades("gift", def);

const SERIES = [...CRATES, MYTHIC_CRATE, CLAUS_CRATE];
const cratesOf = (def: string): string[] => [...SERIES, ...BOSS_CRATES].filter((c) => c.items.includes(def) || (c.riders as readonly string[] | undefined)?.includes(def)).map((c) => crateName(c.id));
const SHOP_KIND = { board: "Board", king: "God King look", chat: "Chat pack" } as const;

/** A coin-shop thing's name on its own, away from its shelf: "Cranberry" is the Cranberry Board. */
export const shopName = (i: ShopItem): string => (i.slot === "board" && !/board/i.test(i.name) ? `${i.name} Board` : i.name);

interface Entry {
  found: Found;
  /** Words by how much a match in them says: its name, what it is, and its description. */
  words: [string[], string[], string[]];
  /** Each color's words, for the color a search picks. */
  colors: [id: string, words: string[]][];
}

/** A text's words, as they're compared: lower case, no accents or marks, no possessive or plural "s", no filler. */
const FILLER = new Set(["a", "an", "the", "of", "and", "with", "in", "for"]);
export const wordsOf = (text: string): string[] =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]s\b|s['’](?=\s|$)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !FILLER.has(w))
    .map((w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w));

function entries(): Entry[] {
  const entry = (found: Found, what: string, about = "", colors: readonly Color[] = []): Entry => ({
    found,
    words: [wordsOf(found.name), wordsOf(what), wordsOf(about)],
    colors: colors.map((c) => [c.id, wordsOf(colorWords(c))]),
  });
  const items = ITEM_DEFS.map((def) => {
    const boss = bossOfRide(def.hunchess ?? def.id);
    const crates = def.hunchess ? [] : cratesOf(def.id);
    // (A HunChess ride is drawn gold and black whatever color it's stored with, so there's none to pick.)
    const colors = def.hunchess ? [] : itemColors(def);
    return entry(
      {
        kind: "item",
        id: def.id,
        name: def.name,
        about: `${tierInfo(def.tier).name} · ${SLOT_NAMES[def.slot]}`,
        ...(crates.length ? { crates } : {}),
        ...(colors.length ? { colors } : {}),
        ...(def.colors === 2 && colors.length ? { colors2: ITEM_COLORS.map(slim) } : {}),
        ...(def.id === "smiley-face" ? { faces: SMILEY_EXPRESSIONS.map((f) => ({ id: f.id, name: f.name })) } : {}),
        ...(canTrade(def.id) ? {} : { neverTrades: true as const }),
      },
      `item ${def.id} ${def.tier} ${def.slot} ${SLOT_WORDS[def.slot]} ${crates.join(" ")} ${boss ? `boss ${boss} ${BOSS_WORDS[boss] ?? ""}` : ""} ${def.hunchess ? "gold black welcome" : ""}`,
      def.description,
      colors,
    );
  });
  const shop = SHOP_ITEMS.filter((i) => i.price > 0).map((i: ShopItem) => {
    const look = Object.values(i.look).filter((v): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v));
    return entry({ kind: i.slot as "board" | "king" | "chat", id: i.id, name: shopName(i), about: `${SHOP_KIND[i.slot]} · coin shop` }, `${SHOP_KIND[i.slot]} ${i.slot} shop ${look.map(plainColor).join(" ")}`, i.description);
  });
  const crates = [
    ...SERIES.map((c) => entry({ kind: "crate", id: c.id, name: c.name, about: c.keyless ? "Crate · opens with no key" : "Crate · takes a key" }, `crate series ${c.id}`, c.blurb)),
    ...BOSS_CRATES.map((c) => entry({ kind: "crate", id: c.id, name: c.name, about: "Boss crate" }, `crate boss ${c.boss} ${BOSS_WORDS[c.boss] ?? ""}`, c.blurb)),
  ];
  const champions = giftChampions().map((id) =>
    entry({ kind: "champion", id, name: championName(id), about: "Champion", colors: CHROMAS.map(slim), neverTrades: true }, `champion ${id}`, "", CHROMAS),
  );
  const tokens = tokenBosses().map((b) => entry({ kind: "tokens", id: b.id, name: `${b.name} tokens`, about: "Boss tokens" }, `boss token ${b.id} ${BOSS_WORDS[b.id] ?? ""}`));
  return [
    entry({ kind: "coins", id: "coins", name: "Coins", about: "Counted as earned" }, "coin money gold"),
    entry({ kind: "keys", id: "keys", name: "Crate keys", about: "Each opens one crate" }, "crate key"),
    ...items,
    ...shop,
    ...crates,
    ...champions,
    ...tokens,
  ];
}
let made: Entry[] | null = null;
export const catalog = (): readonly Entry[] => (made ??= entries());
export const foundThing = (kind: Found["kind"], id: string): Found | undefined => catalog().find((e) => e.found.kind === kind && e.found.id === id)?.found;

/** Whether two words are one slip apart: a letter missing, added, changed or swapped with the next. */
function slip(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/**
 * What the words typed find, best first: each word has to match one of its words (the start of one, or a slip away when nothing starts with
 * it), by name before what it is, before its colors, before its description. Nothing typed: nothing.
 */
export function searchThings(typed: string, max = 40): Found[] {
  const asked = wordsOf(typed.slice(0, 80)).slice(0, 8);
  if (!asked.length) return [];
  const run = (same: (word: string, w: string) => number) => {
    const hits: { found: Found; score: number; at: number }[] = [];
    catalog().forEach((e, at) => {
      let score = 0;
      let color: string | undefined;
      for (const w of asked) {
        const [name, what, about] = e.words.map((list) => Math.max(0, ...list.map((x) => same(x, w)))) as [number, number, number];
        const hue = e.colors.find(([, words]) => words.some((x) => same(x, w) === 2));
        const best = Math.max(name * 10, what * 4, hue ? 5 : 0, about);
        if (!best) return;
        if (hue && name * 10 < 20 && what * 4 < 8) color ??= hue[0];
        score += best;
      }
      // (The fewer words its name has beyond those typed, the closer it is: "crown" finds the Little Crown before the Fire & Ice Crown.)
      hits.push({ found: color ? { ...e.found, color } : e.found, score: score - e.words[0].length / 10, at });
    });
    return hits.sort((a, b) => b.score - a.score || a.at - b.at).map((h) => h.found);
  };
  const exact = run((x, w) => (x === w ? 2 : w.length > 1 && x.startsWith(w) ? 1 : 0));
  return (exact.length ? exact : run((x, w) => (x === w ? 2 : (w.length > 1 && x.startsWith(w)) || (w.length > 3 && slip(x, w)) ? 1 : 0))).slice(0, max);
}
