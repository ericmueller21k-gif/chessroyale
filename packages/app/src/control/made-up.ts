/**
 * Made-up answers for the dev server alone (server.ts), so every page can be tried with no server: a gift really arrives, shows in the story
 * and can be undone. The names, numbers and dates are invented. Never in a build: control-room.test.ts checks. (The server's own answers to
 * the same calls: packages/server/test/control-answers.json.)
 */
import { BOSS_CRATES, CHROMAS, CRATES, EXCLUSIVE_COLORS, ITEM_COLORS, ITEM_DEFS, SHOP, SHOP_ITEMS, SLOT_NAMES, SMILEY_EXPRESSIONS, bossOfRide, itemColorName, itemDef, ownColors, purity, tierInfo } from "@chessroyale/core";
import type { ControlAct, ControlActRow, ControlAsk, ControlButton, ControlCopy, ControlDoIt, ControlDone, ControlGiven, ControlPart, ControlPlayer, ControlPlayerRow, ControlPreview, ControlRefusal, ControlStoryRow, ControlThing, ControlWaiting, ItemLook, RankView } from "@chessroyale/core";
import type { NeedsAnswer } from "./needs.ts";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const START = Date.now();
const fin = (def: string, color = "red", blemish = 18) => ({ def, color, color2: "emerald", blemish, seed: 5 });
const look = (o: Record<string, [string, string]>) => Object.fromEntries(Object.entries(o).map(([slot, [def, color]]) => [slot, fin(def, color)])) as ItemLook;
const title = (id: string) => id.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");

const slim = (c: { id: string; name: string; hex: string }) => ({ id: c.id, name: c.name, hex: c.hex });
const THINGS: ControlThing[] = [
  { kind: "coins", id: "coins", name: "Coins", about: "Counted as earned" },
  { kind: "keys", id: "keys", name: "Crate keys", about: "Each opens one crate" },
  ...ITEM_DEFS.map((d): ControlThing => {
    const crates = [...CRATES, ...BOSS_CRATES].filter((c) => c.items.includes(d.id) || (c.riders as readonly string[] | undefined)?.includes(d.id)).map((c) => c.name);
    return {
      kind: "item",
      id: d.id,
      name: d.name,
      about: `${tierInfo(d.tier).name} · ${SLOT_NAMES[d.slot]}`,
      ...(crates.length ? { crates } : {}),
      ...(d.hunchess ? { neverTrades: true as const } : { colors: (ownColors(d.id) ?? [...ITEM_COLORS, ...(bossOfRide(d.id) ? EXCLUSIVE_COLORS : [])]).map(slim) }),
      ...(d.colors === 2 ? { colors2: ITEM_COLORS.map(slim) } : {}),
      ...(d.id === "smiley-face" ? { faces: SMILEY_EXPRESSIONS.map((f) => ({ id: f.id, name: f.name })) } : {}),
    };
  }),
  ...SHOP_ITEMS.filter((i) => i.price > 0).map((i): ControlThing => ({ kind: i.slot as "board", id: i.id, name: i.name, about: "Coin shop" })),
  ...CRATES.map((c): ControlThing => ({ kind: "crate", id: c.id, name: c.name, about: c.keyless ? "Opens with no key" : "Takes a key" })),
  ...BOSS_CRATES.map((c): ControlThing => ({ kind: "crate", id: c.id, name: c.name, about: "Boss crate" })),
  ...SHOP.champions.roll.map((id): ControlThing => ({ kind: "champion", id, name: title(id), about: "Champion", colors: CHROMAS.map(slim), neverTrades: true })),
];
const TABS: Record<string, readonly ControlThing["kind"][]> = { items: ["item"], coins: ["coins"], crates: ["keys", "crate", "tokens"], champions: ["champion"], boards: ["board", "king", "chat"] };
function things(kind: string | null, q: string): ControlThing[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return THINGS.filter((f) => !kind || TABS[kind]?.includes(f.kind)).flatMap((f) => {
    let color: string | undefined;
    const text = `${f.name} ${f.about} ${f.crates?.join(" ") ?? ""}`.toLowerCase();
    const all = words.every((w) => text.includes(w) || !!(color = f.colors?.find((c) => c.name.toLowerCase() === w)?.id));
    return all ? [color ? { ...f, color } : f] : [];
  });
}

const rank = (tier: string, division: number, emblem: string): RankView => ({ placement: null, tier, division, points: 40, ladder: 100, color: "#d9a520", emblem }) as RankView;
const copy = (id: string, def: string, color: string, blemish: number, more: Partial<ControlCopy> = {}): ControlCopy => {
  const name = `${itemColorName(color)} ${itemDef(def)!.name}`;
  return { id, def, color, color2: "emerald", blemish, seed: 5, name, words: `${name} (${purity(blemish)}% purity)`, at: START - 9 * DAY, from: "Winter Crate", worn: false, etched: 0, locked: false, ...more };
};
interface Made {
  p: ControlPlayer;
  story: ControlStoryRow[];
}
const player = (id: string, name: string, level: number, l: ItemLook, more: Partial<ControlPlayer> = {}, story: ControlStoryRow[] = [], row: Partial<ControlPlayerRow> = {}): Made => ({
  p: {
    player: { id, name, icon: "♟", look: l, level, joinedAt: START - 52 * DAY, standing: "open", email: `${name.toLowerCase()}@example.com`, ...row },
    lastSeen: START - 3 * HOUR,
    coins: { all: 300, bought: 0, earned: 300 },
    holds: [],
    copies: [],
    champions: [],
    shop: [],
    ranks: [],
    matches: [],
    purchases: [],
    links: { payments: `/admin/payments/account/${id}`, case: null },
    wrong: [],
    ...more,
  },
  story,
});
const says = (...parts: (string | ControlPart)[]): ControlPart[] => parts.map((x) => (typeof x === "string" ? { text: x } : x));
const item = (c: ControlCopy): ControlPart => ({ text: c.words, copy: c });
const LOST = copy("lost", "santa-hat", "red", 18);
const TULIP = { id: "tulip", name: "TulipRook" };
const MADE: Made[] = [
  player(
    "maple",
    "MapleKnight",
    12,
    look({ face: ["scarf", "red"], weapon: ["candy-cane", "red"] }),
    {
      coins: { all: 1240, bought: 520, earned: 720 },
      holds: [
        { thing: { kind: "crate", id: "winter-1", n: 3 }, name: "Winter Crate", n: 3, given: 0 },
        { thing: { kind: "keys", n: 1 }, name: "Crate key", n: 1, given: 0 },
        { thing: { kind: "tokens", id: BOSS_CRATES[0]!.boss, n: 4 }, name: `${title(BOSS_CRATES[0]!.boss)} tokens`, n: 4, given: 0 },
      ],
      shop: SHOP_ITEMS.filter((i) => i.slot === "board").slice(1, 2).map((i) => ({ id: i.id, kind: "board", name: i.name })),
      copies: [
        copy("o1", "candy-cane", "red", 9, { worn: true }),
        copy("o2", "scarf", "red", 22, { worn: true }),
        copy("o3", "katana", "cobalt", 31, { from: "a trade" }),
        copy("o4", "snowman", "red", 12),
        copy("o5", "ski-goggles", "emerald", 40),
        copy("o6", "gift-tube", "opal", 15),
        copy("o7", "skateboard", "sage", 8),
        copy("o8", "beanie", "yellow", 55),
        copy("o9", "wizard-hat", "midnight", 26),
      ],
      champions: [{ id: "ninja", chroma: "cobalt", name: "Cobalt Ninja", worn: false }],
      ranks: [
        { mode: "1 v 1", rank: rank("Gold", 3, "gold-d3"), games: 40, wins: 22 },
        { mode: "50 v 50", rank: rank("Silver", 1, "silver-d1"), games: 31, wins: 15 },
        { mode: "Squads", rank: rank("Wood", 2, "wood-d2"), games: 8, wins: 3 },
      ],
      matches: [
        { at: START - DAY, mode: "1 v 1", says: "Won against QuietRook." },
        { at: START - DAY - HOUR, mode: "50 v 50", says: "Lost, and finished 31st of 100." },
        { at: START - 4 * DAY, mode: "Boss battle", says: "Won against Ginger." },
      ],
      purchases: [
        { order: "p1", coins: 520, cents: 499, status: "Paid", at: START - 4 * DAY },
        { order: "p2", coins: 200, cents: 199, status: "Paid", at: START - 30 * DAY },
      ],
    },
    [
      { id: "m1", at: START - 2 * HOUR, says: says("Opened a crate and got ", item(copy("o1", "candy-cane", "red", 9)), "."), button: null },
      { id: "delete:lost", at: START - DAY, says: says("Deleted ", item(LOST), "."), button: { label: "Put back", act: { do: "putBack", op: "delete:lost" } } },
      { id: "m3", at: START - DAY - 11 * MIN, says: says("Traded ", item(copy("x", "fedora", "sage", 30)), " to ", { text: TULIP.name, player: TULIP.id }, " for ", item(copy("o3", "katana", "cobalt", 31)), "."), button: { label: "Trade", href: "/admin/payments/trade/made-up" } },
      { id: "m4", at: START - 4 * DAY, says: says("Bought 520 coins for $4.99."), button: { label: "Payment", href: "/admin/payments/account/maple" } },
      { id: "m5", at: START - 5 * DAY, by: "Claude, for you", says: says("We gave them 1 crate key."), why: "Their crate didn't open.", button: { label: "Undo", no: "They used the crate key already." } },
      { id: "m6", at: START - 6 * DAY, says: says("Got 1 Winter Crate for a new level."), button: null },
    ],
  ),
  player(TULIP.id, TULIP.name, 7, look({ head: ["flower-crown", "yellow"], weapon: ["tulip", "red"] })),
  player("quiet", "QuietRook", 21, look({ head: ["ninja-hood", "midnight"], weapon: ["katana", "cobalt"] }), { links: { payments: "/admin/payments/account/quiet", case: "/admin/fairplay/case/made-up" } }, [], { standing: "banned" }),
  player("desk", "DeskPawn", 3, look({}), { holds: [{ thing: { kind: "keys", n: 1 }, name: "Crate key", n: 1, given: 1 }] }),
  player("long", "WWWWWWWWWWWWWWWW", 100, look({ head: ["santa-hat", "red"] }), {
    coins: { all: 1_234_567, bought: 120_000, earned: 1_114_567 },
    holds: [
      { thing: { kind: "crate", id: "winter-1", n: 1200 }, name: "Winter Crate", n: 1200, given: 0 },
      { thing: { kind: "keys", n: 999 }, name: "Crate key", n: 999, given: 0 },
    ],
    wrong: ["Their crate keys don't add up: they have 999, and their history says 998."],
  }, [], { email: "a-very-long-address-for-a-made-up-player@mail.example.com" }),
];

const LIMIT = 50;
let gifts = 3;
const today = (): ControlPreview["today"] => ({ gifts: { done: gifts, max: LIMIT }, coins: { done: 0, max: 50_000 }, things: { done: 2, max: 25 }, counts: { done: 1, max: 100 } });
const undo = (id: string): ControlButton => ({ label: "Undo", act: { do: "undo", id } });
const ACTS: ControlActRow[] = [
  { id: "g1", by: "Claude, for you", at: START - 2 * HOUR, says: "Gave 1 crate key.", why: "Their Winter Crate didn't open", player: { id: "desk", name: "DeskPawn" }, over: false, button: undo("g1") },
  { id: "g2", by: "You", at: START - DAY, says: "Gave 500 coins.", why: "Lost a match to a crash", player: { id: "maple", name: "MapleKnight" }, over: false, button: { label: "Undo", no: "They spent the 500 coins already." } },
  { id: "g3", by: "You", at: START - 3 * DAY, says: "Gave Yellow Party Hat (88% purity).", why: "First place in the picture contest", player: TULIP, over: false, button: undo("g3") },
];
const WAITING: ControlWaiting[] = [{ id: "request-w1", at: START - 3 * HOUR, by: "Claude", player: TULIP, why: "Lost a tower run when the site went down", preview: { says: ["They get 2,500 coins.", "They count as earned coins, so they can't be refunded."], look: "w", asks: "tap", today: today() } }];

/** What each gift was, for its undo. */
const given = new Map<string, { words: string; thing?: ControlGiven }>([["g1", { words: "1 crate key", thing: { kind: "keys", n: 1 } }], ["g3", { words: "Yellow Party Hat (88% purity)" }]]);
const done = new Map<string, ControlDone>();

/** A refusal as control-client.ts throws one. */
const refuse = (data: ControlRefusal): never => {
  throw Object.assign(new Error(data.message), { status: 409, data });
};
const find = (id: string | undefined): Made => MADE.find((m) => m.p.player.id === id) ?? refuse({ message: "There's no such player." });
const n = (x: number) => x.toLocaleString("en-US");

function wordsFor(t: ControlGiven): string {
  if (t.kind === "item") {
    const colored = THINGS.find((f) => f.kind === "item" && f.id === t.id)?.colors;
    return `${colored ? `${itemColorName(t.color ?? "red")} ` : ""}${itemDef(t.id)!.name} (${t.purity ?? 100}% purity)`;
  }
  if (t.kind === "champion") return `${CHROMAS.find((c) => c.id === t.chroma)?.name ?? ""} ${title(t.id)} champion`;
  if (t.kind === "coins" || t.kind === "keys") return `${n(t.n)} ${t.kind === "keys" ? "crate key" : "coin"}${t.n === 1 ? "" : "s"}`;
  const id = "id" in t ? t.id : "";
  const name = THINGS.find((f) => f.id === id)?.name ?? id;
  return "n" in t ? `${n(t.n)} ${t.n === 1 ? name : name.replace(/Crate\b/, "Crates")}` : name;
}
function sayAct(m: Made, act: ControlAct): string[] {
  switch (act.do) {
    case "give": {
      const t = act.thing;
      if (t.kind === "coins") return [`They get ${wordsFor(t)}.`, "They count as earned coins, so they can't be refunded. What they buy can be traded as usual."];
      if (t.kind === "item") return [`They get ${wordsFor(t)}.`, act.tradeable ? "It can be traded." : "It can't be traded."];
      return [`They get ${wordsFor(t)}.`];
    }
    case "take": {
      const t = act.thing;
      if (t.kind !== "item") return [`They lose ${wordsFor(t)}.`];
      const c = m.p.copies.find((x) => x.id === t.id) ?? refuse({ message: "They don't have that item anymore." });
      return [`They lose ${c.words}.`, ...(c.worn ? ["They have it on now, so it comes off."] : [])];
    }
    case "putBack":
      return m.story.some((r) => r.id === act.op && r.button && "act" in r.button) ? [`They get back ${LOST.words}.`] : refuse({ message: "That was put back already." });
    case "undo":
      return given.has(act.id) ? [`They lose ${given.get(act.id)!.words}.`] : refuse({ message: "That was undone already." });
  }
}
function preview(ask: ControlAsk): ControlPreview {
  const words = sayAct(find(ask.player), ask.act);
  const past = gifts >= LIMIT && (ask.act.do === "give" || ask.act.do === "putBack");
  return { says: words, look: JSON.stringify(words), asks: past ? "over" : "tap", today: today(), ...(past ? { limit: `That's more than ${LIMIT} gifts today.` } : {}) };
}
/** Puts an amount in or takes it out. */
function move(p: ControlPlayer, t: ControlGiven | { kind: "item"; id: string }, sign: 1 | -1) {
  if (t.kind === "coins") {
    p.coins = { ...p.coins, all: p.coins.all + sign * t.n, earned: p.coins.earned + sign * t.n };
  } else if ("n" in t) {
    const same = p.holds.find((h) => h.thing.kind === t.kind && ("id" in h.thing ? h.thing.id : "") === ("id" in t ? t.id : ""));
    if (same) same.n += sign * t.n;
    else p.holds.push({ thing: t, name: "id" in t ? wordsFor({ ...t, n: 1 }).slice(2) : "Crate key", n: t.n, given: t.n });
    p.holds = p.holds.filter((h) => h.n > 0);
  }
}
function run(ask: ControlDoIt): ControlDone {
  const before = done.get(ask.request);
  if (before) return { ...before, again: true };
  const m = find(ask.player);
  const { p } = m;
  const { act } = ask;
  const seen = preview(ask);
  if (seen.asks === "over" && !ask.over) refuse({ message: `${seen.limit} Give it anyway?`, over: true });
  const id = `op-${ask.request}`;
  const what = seen.says[0]!.replace(/^They (get back|get|lose) |\.$/g, "");
  let words = `Took ${what}.`;
  let button: ControlButton = { label: "Undo", no: "That was an undo. Give or take it again instead." };
  if (act.do === "give" || act.do === "putBack") {
    gifts++;
    const t: ControlGiven = act.do === "give" ? act.thing : { kind: "item", id: LOST.def, color: LOST.color, purity: 82 };
    if (t.kind === "item") p.copies.unshift(copy(id, t.id, t.color ?? "red", 100 - (t.purity ?? 100), { color2: t.color2, at: Date.now(), from: "a gift from us", locked: act.do === "give" && !act.tradeable }));
    else move(p, t, 1);
    given.set(id, { words: what, thing: t });
    words = `${act.do === "give" ? "Gave" : "Put back"} ${what}.`;
    button = undo(id);
    for (const r of m.story) if (act.do === "putBack" && r.id === act.op) r.button = { label: "Put back", no: "It was put back." };
  } else if (act.do === "take") {
    const t = act.thing;
    if (t.kind === "item") p.copies = p.copies.filter((c) => c.id !== t.id);
    else if (t.kind === "champion") p.champions = [];
    else move(p, t, -1);
    button = { label: "Undo", no: "Undoing a take isn't made up." };
  } else {
    const g = given.get(act.id)!;
    given.delete(act.id);
    p.copies = p.copies.filter((c) => c.id !== act.id);
    if (g.thing) move(p, g.thing, -1);
    words = `Undid a gift: ${what} came back out.`;
    for (const r of [...m.story, ...ACTS]) if (r.button && "act" in r.button && r.button.act.do === "undo" && r.button.act.id === act.id) r.button = { label: "Undo", no: "It was undone." };
  }
  m.story.unshift({ id, at: Date.now(), by: "You", says: says(words), why: ask.why, button });
  ACTS.unshift({ id, at: Date.now(), by: "You", says: words, why: ask.why, player: { id: p.player.id, name: p.player.name }, over: !!ask.over, button });
  const out: ControlDone = { id, says: words };
  done.set(ask.request, out);
  return out;
}

const NEEDS: NeedsAnswer = {
  needs: [
    { id: "n1", icon: "player", look: MADE[0]!.p.player.look, title: "A purchase or refund", about: "MapleKnight, message 142", due: "1 day late", tone: "late", since: START - 4 * DAY, href: "/admin/payments" },
    { id: "n2", icon: "message", title: "A parent or guardian", about: "Not signed in, message 147", due: "Answer first", tone: "soon", since: START - 2 * HOUR, href: "/admin/payments" },
    { id: "n4", icon: "question", title: "A question for you", about: "Request 31: the Events button", due: "Your answer", tone: "soon", since: START - HOUR, href: "/control/requests/31" },
    { id: "n5", icon: "player", look: MADE[2]!.p.player.look, title: "Fair play", about: "QuietRook, message 145", due: "Due in 5 days", tone: "plain", since: START - 2 * DAY, href: "/admin/fairplay" },
  ],
  tiles: { fairplay: { line: "1 to review" }, payments: { line: "1 to answer" }, requests: { line: "1 ready to look at", n: 2 }, events: { line: "Cup on Sunday" }, testers: { line: "14 people" }, site: { line: "Live, 12 on now" } },
};

const plain = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** A list a page at a time, as the server sends one. */
const PAGE = 5;
const paged = <T extends { id: string }>(rows: T[], before: string | null) => {
  const from = before ? rows.findIndex((r) => r.id === before) + 1 : 0;
  const page = rows.slice(from, from + PAGE);
  return { page, more: from + PAGE < rows.length ? page.at(-1)!.id : null };
};
export const madeUp = {
  async get(path: string): Promise<unknown> {
    const u = new URL(path, "https://made.up");
    const q = (u.searchParams.get("q") ?? "").trim();
    const before = u.searchParams.get("before");
    const [, , , what, id, story] = u.pathname.split("/");
    if (what === "needs") return NEEDS;
    if (what === "waiting") return plain({ waiting: WAITING });
    if (what === "acts") {
      const { page, more } = paged(ACTS, before);
      return plain({ acts: page, more });
    }
    if (what === "things") return { things: q || u.searchParams.has("kind") ? things(u.searchParams.get("kind"), q) : [] };
    if (!id) return plain({ players: MADE.map((m) => m.p.player).filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(q.toLowerCase())) });
    const m = find(id);
    if (!story) return plain(m.p);
    const { page, more } = paged(m.story, before);
    return plain({ rows: page, more, still: before || m.story.length ? [] : ["Nothing has left this account since November 9."] });
  },
  async send(path: string, body: unknown): Promise<unknown> {
    if (path.endsWith("/waiting/no")) {
      WAITING.splice(0);
      return { no: true };
    }
    return preview(body as ControlAsk);
  },
  async change(path: string, body: unknown): Promise<unknown> {
    await new Promise((r) => setTimeout(r, 400));
    if (!path.endsWith("/waiting/yes")) return run(body as ControlDoIt);
    const [w] = WAITING.splice(0);
    if (!w) return refuse({ message: "That was answered already." });
    return run({ player: w.player.id, act: { do: "give", thing: { kind: "coins", n: 2500 } }, why: w.why, look: "", request: w.id });
  },
};
