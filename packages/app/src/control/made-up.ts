/**
 * Made-up answers for the dev server alone (server.ts), so every page works before its routes run: a gift really arrives, shows in the
 * story and can be undone. The names, numbers and dates are invented. Never in a build: control-room.test.ts checks.
 */
import { BOSS_CRATES, CHROMAS, CRATES, EXCLUSIVE_COLORS, ITEM_COLORS, ITEM_DEFS, SHOP, SHOP_ITEMS, SLOT_NAMES, SMILEY_EXPRESSIONS, bossOfRide, itemColorName, itemDef, ownColors, tierInfo, type ItemLook } from "@chessroyale/core";
import type { Act, Done, Found, Given, HomeAnswer, Logged, Owned, PlayerAnswer, Preview, StoryRow } from "./shapes.ts";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const START = Date.now();
const fin = (def: string, color = "red", blemish = 18) => ({ def, color, color2: "emerald", blemish, seed: 5 });
const look = (o: Record<string, [string, string]>) => Object.fromEntries(Object.entries(o).map(([slot, [def, color]]) => [slot, fin(def, color)])) as ItemLook;
const title = (id: string) => id.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");

const slim = (c: { id: string; name: string; hex: string }) => ({ id: c.id, name: c.name, hex: c.hex });
const THINGS: Found[] = [
  { kind: "coins", id: "coins", name: "Coins", about: "Counted as earned" },
  { kind: "keys", id: "keys", name: "Crate keys", about: "Each opens one crate" },
  ...ITEM_DEFS.map((d): Found => {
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
  ...SHOP_ITEMS.filter((i) => i.price > 0).map((i): Found => ({ kind: i.slot as "board", id: i.id, name: i.name, about: "Coin shop" })),
  ...CRATES.map((c): Found => ({ kind: "crate", id: c.id, name: c.name, about: c.keyless ? "Opens with no key" : "Takes a key" })),
  ...BOSS_CRATES.map((c): Found => ({ kind: "crate", id: c.id, name: c.name, about: "Boss crate" })),
  ...SHOP.champions.roll.map((id): Found => ({ kind: "champion", id, name: title(id), about: "Champion", colors: CHROMAS.map(slim), neverTrades: true })),
];
const TABS: Record<string, readonly Found["kind"][]> = { items: ["item"], coins: ["coins"], crates: ["keys", "crate", "tokens"], champions: ["champion"], boards: ["board", "king", "chat"] };
function things(kind: string | null, q: string): Found[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return THINGS.filter((f) => !kind || TABS[kind]?.includes(f.kind)).flatMap((f) => {
    let color: string | undefined;
    const text = `${f.name} ${f.about} ${f.crates?.join(" ") ?? ""}`.toLowerCase();
    const all = words.every((w) => text.includes(w) || !!(color = f.colors?.find((c) => c.name.toLowerCase() === w)?.id));
    return all ? [color ? { ...f, color } : f] : [];
  });
}

const player = (id: string, name: string, level: number, l: ItemLook, more: Partial<PlayerAnswer> = {}): PlayerAnswer => ({
  id,
  name,
  level,
  look: l,
  email: `${name.toLowerCase()}@example.com`,
  joined: START - 52 * DAY,
  profile: "https://example.com/p/made-up",
  standing: { ok: true, line: "Good standing" },
  coins: 300,
  bought: 0,
  crates: 1,
  keys: 0,
  ranks: [
    { mode: "1 v 1", name: "Gold 3", emblem: "gold-d3" },
    { mode: "50 v 50", name: "Silver 1", emblem: "silver-d1" },
    { mode: "Squads", name: "Wood 2", emblem: "wood-d2" },
  ],
  story: [],
  owns: [],
  matches: [],
  purchases: [],
  waiting: { payments: 0, messages: 0 },
  links: { fairplay: "/admin/fairplay", payments: "/admin/payments", trades: "/admin/trades", messages: "/admin/inbox" },
  ...more,
});
const own = (def: string, color: string, blemish: number): Owned => ({ id: `own-${def}`, def, color, color2: "emerald", blemish, seed: 5 });
const TULIP = { id: "tulip", name: "TulipRook" };
const PLAYERS: PlayerAnswer[] = [
  player("maple", "MapleKnight", 12, look({ face: ["scarf", "red"], weapon: ["candy-cane", "red"] }), {
    coins: 1240,
    bought: 520,
    crates: 3,
    keys: 1,
    waiting: { payments: 1, messages: 1 },
    owns: [own("candy-cane", "red", 9), own("scarf", "red", 22), own("katana", "cobalt", 31), own("snowman", "red", 12), own("ski-goggles", "emerald", 40), own("gift-tube", "opal", 15), own("skateboard", "sage", 8), own("beanie", "yellow", 55), own("wizard-hat", "midnight", 26)],
    story: [
      { id: "m1", at: START - 2 * HOUR, says: "Opened a Winter Crate and got a Red Candy Cane (91% purity)." },
      { id: "m2", at: START - DAY, says: "Deleted a Red Santa Hat (82% purity).", act: { kind: "back", op: "delete:m2", leg: 0 } },
      { id: "m3", at: START - DAY - 11 * MIN, says: "Traded a Sage Fedora for a Cobalt Katana.", player: TULIP, act: { kind: "open", label: "Trade", href: "/admin/trades" } },
      { id: "m4", at: START - 4 * DAY, says: "Bought 520 coins for $4.99.", act: { kind: "open", label: "Payment", href: "/admin/payments" } },
      { id: "m5", at: START - 5 * DAY, by: "claude", says: "Gave 1 crate key.", why: "Their crate didn't open.", act: { kind: "undo", id: "m5", no: "They used the crate key already." } },
      { id: "m6", at: START - 6 * DAY, says: "Reached level 12 and got a Winter Crate." },
    ],
    matches: [
      { id: "a", won: true, what: "1 v 1 against QuietRook", at: START - DAY },
      { id: "b", won: false, what: "50 v 50, 31st of 100", at: START - DAY },
      { id: "c", won: true, what: "Boss battle: Ginger", at: START - 4 * DAY },
    ],
    purchases: [
      { id: "p1", what: "520 coins", price: "$4.99", at: START - 4 * DAY },
      { id: "p2", what: "200 coins", price: "$1.99", at: START - 30 * DAY },
    ],
  }),
  player("tulip", "TulipRook", 7, look({ head: ["flower-crown", "yellow"], weapon: ["tulip", "red"] })),
  player("quiet", "QuietRook", 21, look({ head: ["ninja-hood", "midnight"], weapon: ["katana", "cobalt"] }), { standing: { ok: false, line: "Fair play review" } }),
  player("desk", "DeskPawn", 3, look({})),
  player("long", "WWWWWWWWWWWWWWWW", 100, look({ head: ["santa-hat", "red"] }), { email: "a-very-long-address-for-a-made-up-player@mail.example.com", coins: 1_234_567, bought: 120_000, crates: 1200, keys: 999 }),
];
const LOG: Logged[] = [
  { id: "g1", by: "claude", at: START - 2 * HOUR, says: "Gave 1 crate key.", player: { id: "desk", name: "DeskPawn" }, undo: null },
  { id: "g2", by: "you", at: START - DAY, says: "Put request 28 live: the new words on the Shop page.", player: null, undo: "A newer request changed the same words since. Undo that one first." },
  { id: "g3", by: "you", at: START - 3 * DAY, says: "Gave Yellow Party Hat (88% purity).", player: TULIP, undo: null },
];

const LIMIT = 50;
let gifts = 3;
const made = new Map<string, Done>();
/** What an undo takes back: the gift's row in the player's story. */
const given = new Map<string, { words: string; thing?: Given; own?: string }>([["g1", { words: "1 crate key" }], ["g3", { words: "Yellow Party Hat (88% purity)" }]]);

function wordsFor(t: Given): string {
  switch (t.kind) {
    case "item": {
      const color = THINGS.find((f) => f.kind === "item" && f.id === t.id)?.colors ? `${itemColorName(t.color ?? "red")} ` : "";
      return `${color}${itemDef(t.id)!.name} (${t.purity ?? 100}% purity)`;
    }
    case "champion":
      return `${CHROMAS.find((c) => c.id === t.chroma)?.name ?? ""} ${title(t.id)} champion`;
    case "coins":
      return `${t.n.toLocaleString("en-US")} ${t.n === 1 ? "coin" : "coins"}`;
    case "keys":
      return `${t.n} crate ${t.n === 1 ? "key" : "keys"}`;
    default: {
      const name = THINGS.find((f) => f.id === t.id)?.name ?? t.id;
      return "n" in t ? `${t.n} ${t.n === 1 ? name : name.replace(/Crate\b/, "Crates")}` : name;
    }
  }
}
function preview(p: PlayerAnswer, act: Act): Preview {
  const ok = (...says: string[]): Preview => ({ ok: true, says, look: JSON.stringify(says), today: { gifts, of: LIMIT }, ...(gifts >= LIMIT && act.do !== "undo" ? { limit: `That goes past today's limit of ${LIMIT} gifts.` } : {}) });
  const no = (message: string): Preview => ({ ok: false, message });
  switch (act.do) {
    case "give": {
      const t = act.thing;
      if (t.kind === "coins") return ok(`They get ${wordsFor(t)}.`, "They count as earned coins, so they can't be refunded. What they buy can be traded as usual.");
      if (t.kind === "item") return ok(`They get ${wordsFor(t)}.`, act.tradeable ? "It can be traded." : "It can't be traded.");
      return ok(`They get ${wordsFor(t)}.`);
    }
    case "putBack":
      return p.story.find((r) => r.act?.kind === "back" && r.act.op === act.op) ? ok("They get back Red Santa Hat (82% purity).") : no("That was put back already.");
    case "undo":
      return given.has(act.id) ? ok(`They lose ${given.get(act.id)!.words}.`) : no("That was undone already.");
    case "take":
      return no("Taking isn't made up yet.");
  }
}
function run(p: PlayerAnswer, form: { request: string; act: Act; why: string; over?: true }): Done {
  const before = made.get(form.request);
  if (before) return before;
  const seen = preview(p, form.act);
  if (!seen.ok) return seen;
  if (seen.limit && !form.over) return { ok: false, message: `${seen.limit} Confirm with your passkey to go past it.`, passkey: true };
  const { act } = form;
  const id = `op-${form.request}`;
  let says = seen.says[0]!;
  const row: StoryRow = { id, at: Date.now(), by: "you", says, why: form.why };
  if (act.do === "give" || act.do === "putBack") {
    const t: Given = act.do === "give" ? act.thing : { kind: "item", id: "santa-hat", color: "red", purity: 82 };
    gifts++;
    if (t.kind === "item") p.owns.unshift({ id, def: t.id, color: t.color ?? "red", color2: t.color2, blemish: 100 - (t.purity ?? 100), seed: 5 });
    if (t.kind === "coins") p.coins += t.n;
    if (t.kind === "keys") p.keys += t.n;
    if (t.kind === "crate") p.crates += t.n;
    given.set(id, { words: wordsFor(t), thing: t, own: id });
    says = `${act.do === "give" ? "Gave" : "Put back"} ${wordsFor(t)}.`;
    row.act = { kind: "undo", id, no: null };
    if (act.do === "putBack") for (const r of p.story) if (r.act?.kind === "back" && r.act.op === act.op) delete r.act;
  } else if (act.do === "undo") {
    const g = given.get(act.id)!;
    given.delete(act.id);
    p.owns = p.owns.filter((o) => o.id !== g.own);
    if (g.thing?.kind === "coins") p.coins -= g.thing.n;
    if (g.thing?.kind === "keys") p.keys -= g.thing.n;
    if (g.thing?.kind === "crate") p.crates -= g.thing.n;
    says = `Undid a gift: ${g.words} came back out.`;
    for (const r of p.story) if (r.act?.kind === "undo" && r.act.id === act.id) r.act.no = "It was undone.";
    for (const l of LOG) if (l.id === act.id) l.undo = "It was undone.";
  }
  row.says = says;
  p.story.unshift(row);
  LOG.unshift({ id, by: "you", at: row.at, says, player: { id: p.id, name: p.name }, undo: act.do === "undo" ? "That was an undo. Give it again instead." : null });
  const done: Done = { ok: true, id, says };
  made.set(form.request, done);
  return done;
}

const home = (): HomeAnswer => ({
  needs: [
    { id: "n1", icon: "player", look: PLAYERS[0]!.look, title: "A purchase or refund", about: "MapleKnight, message 142", due: "1 day late", tone: "late", waiting: "4 days", href: "/admin/inbox" },
    { id: "n2", icon: "message", title: "A parent or guardian", about: "Not signed in, message 147", due: "Answer first", tone: "soon", waiting: "2 hours", href: "/admin/inbox" },
    { id: "n3", icon: "gift", title: "A gift: 2,500 coins", about: "Claude prepared it for TulipRook", due: "Your OK", tone: "soon", waiting: "3 hours", href: "/control/players/tulip" },
    { id: "n4", icon: "question", title: "A question for you", about: "Request 31: the Events button", due: "Your answer", tone: "soon", waiting: "1 hour", href: "/control/requests/31" },
    { id: "n5", icon: "player", look: PLAYERS[2]!.look, title: "Fair play", about: "QuietRook, message 145", due: "Due in 5 days", tone: "plain", waiting: "2 days", href: "/admin/fairplay" },
  ],
  lately: LOG.slice(0, 5),
  tiles: { fairplay: "1 to review", payments: "1 to answer", requests: "1 ready to look at", events: "Cup on Sunday", testers: "14 people", site: "Live, 12 on now" },
  requests: 2,
});

const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const playerIn = (path: string) => {
  const p = PLAYERS.find((x) => x.id === path.split("/")[4]);
  if (!p) throw new Error("There's no player at this address.");
  return p;
};
export const madeUp = {
  async get(path: string): Promise<unknown> {
    const u = new URL(path, "https://made.up");
    const q = (u.searchParams.get("q") ?? "").trim();
    if (u.pathname === "/api/control/home") return copy(home());
    if (u.pathname === "/api/control/things") return { things: q || u.searchParams.has("kind") ? things(u.searchParams.get("kind"), q) : [] };
    if (u.pathname === "/api/control/players") return { players: PLAYERS.filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(q.toLowerCase())).map(({ id, name, look, level }) => ({ id, name, look, level })) };
    return copy(playerIn(u.pathname));
  },
  async send(path: string, body: unknown): Promise<unknown> {
    return preview(playerIn(path), (body as { act: Act }).act);
  },
  async change(path: string, body: unknown): Promise<unknown> {
    await new Promise((r) => setTimeout(r, 400));
    return run(playerIn(path), body as Parameters<typeof run>[1]);
  },
};
