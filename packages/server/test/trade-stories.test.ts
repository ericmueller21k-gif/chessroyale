import { afterAll, describe, expect, it, vi } from "vitest";
import { TRADES } from "@chessroyale/core";
import { ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { block, removeFriend } from "../src/friends.ts";
import { applyOp, ledgerAccount, ledgerCheck, leg, newId } from "../src/ledger.ts";
import { deleteLockerItems, equipLocker } from "../src/locker.ts";
import { reverseTrade } from "../src/trade-reversal.ts";
import { cancelTrade, confirmTrade, heldTradesOff, openTrade, pruneTrades, setOffer, setReady, type TradeAnswer, type TradeCtx } from "../src/trades.ts";
import { memoryDb } from "./memory-db.ts";
import { STORY_MS, seedCrypto, seeded, seeds, Turns, type Rng } from "./story.ts";

/**
 * Trades as random stories (Dec 24; packages/server/src/trades.ts): three friends offer, change, press Ready, confirm and cancel, while copies
 * are deleted, worn, or in two trades at once, friends fall out, accounts go or are held, time runs out and an admin reverses.
 *   - **One thing at a time:** a small model tells the same story; after every step each copy's owner, each trade and what's worn are the
 *     model's, and the ledger agrees.
 *   - **At once:** two or three requests meet in any order and calls fail or lose their answer. No copy is ever twice or gone, a trade that went
 *     through moved exactly the list both confirmed, and one that didn't moved nothing.
 */

const T0 = 1_800_000_000_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const DEFS = { "santa-hat": "head", "candy-cane": "weapon", "gift-tube": "weapon" } as Record<string, string>;
const OPEN = TRADES.openHours * HOUR;

interface Who {
  user: User;
  name: string;
  held: number;
  gone: boolean;
}
interface Copy {
  id: string;
  def: string;
  owner: Who | null;
  got: number;
}
interface Trade {
  id: string;
  a: Who;
  b: Who;
  status: "open" | "done" | "canceled" | "expired";
  version: number;
  ready: Set<Who>;
  ok: Set<Who>;
  list: Map<Copy, Who>;
  at: number;
}

class World {
  now = T0;
  turns: Turns;
  people: Who[] = [];
  copies: Copy[] = [];
  trades: Trade[] = [];
  friends = new Set<string>();
  worn = new Map<string, Copy>();
  log: string[] = [];
  /** At once: who confirmed which version, and what each version listed. */
  confirms = new Map<string, Set<string>>();
  lists = new Map<string, string>();
  parties = new Map<string, [string, string]>();
  requests = 0;
  constructor(
    readonly rng: Rng,
    readonly raw: Sql,
  ) {
    this.turns = new Turns(rng);
  }
  get sql() {
    return this.turns.sql(this.raw);
  }
  get ctx(): TradeCtx {
    return { now: this.now, sessionAt: this.now - 7 * DAY, isAdmin: () => true };
  }
  pair = (a: Who, b: Who) => [a.user.id, b.user.id].sort().join(" ");
  say(line: string) {
    this.log.push(`${new Date(this.now).toISOString().slice(5, 19)} ${line}`);
  }
  async join(name: string): Promise<Who> {
    const user = await signInWithIdentity(this.raw, null, "email", `${name}@example.com`, {}, this.now);
    // (Past the new account's wait, which counts for admins too once TRADES.enabled is on: trades.test.ts has it.)
    await this.raw.run("UPDATE users SET created_at = ? WHERE id = ?", this.now - TRADES.newAccountDays * DAY, user.id);
    const p: Who = { user, name, held: 0, gone: false };
    this.people = [...this.people.filter((x) => x.name !== name), p];
    for (let i = 0; i < 3; i++) await this.make(p);
    return p;
  }
  /** A copy out of a crate. */
  async make(p: Who): Promise<Copy> {
    const id = newId(9);
    const def = this.rng.pick(Object.keys(DEFS));
    await applyOp(this.raw, (await ledgerAccount(this.raw, p.user.id))!, { id: `test-item:${id}`, reason: "test", now: this.now, legs: [leg.item(p.user.id, { id, def, color: "red", blemish: 10, seed: 3, fischer: false }, "winter-1", this.now)] });
    const c = { id, def, owner: p, got: -Infinity };
    this.copies.push(c);
    return c;
  }
  async befriend(a: Who, b: Who) {
    await this.raw.run("INSERT OR IGNORE INTO friends (user_id, friend_id, since) VALUES (?1, ?2, ?3), (?2, ?1, ?3)", a.user.id, b.user.id, this.now);
    await this.raw.run("DELETE FROM blocks WHERE (user_id = ?1 AND blocked_id = ?2) OR (user_id = ?2 AND blocked_id = ?1)", a.user.id, b.user.id);
    this.friends.add(this.pair(a, b));
  }
  /** A hold, as a refund's count writes it (purchases.ts countToHold): the account's, and its open trades end with it. */
  hold = (sql: Sql, p: Who, until: number) => sql.batch([{ sql: "UPDATE users SET hold_until = ? WHERE id = ?", params: [until, p.user.id] }, heldTradesOff(p.user.id, this.now)]);
}

// ---------------- The model ----------------

const fresh = (w: World, t: Trade) => t.status === "open" && w.now - t.at < OPEN;
const other = (t: Trade, me: Who) => (t.a === me ? t.b : t.a);
const canTrade = (w: World, me: Who, them: Who) => !me.gone && !them.gone && w.now >= them.held && w.now >= me.held && w.friends.has(w.pair(me, them));
const goodCopy = (w: World, c: Copy, from: Who) => c.owner === from && w.now >= c.got + TRADES.receivedDays * DAY;
const goodList = (w: World, list: Map<Copy, Who>) => [...list].every(([c, from]) => goodCopy(w, c, from));
function changed(w: World, t: Trade, list: Map<Copy, Who>) {
  Object.assign(t, { version: t.version + 1, ready: new Set(), ok: new Set(), list, at: w.now });
}
/** Copies that just went to someone: out of every other open trade, and off whoever wore them. */
function went(w: World, moved: Map<Copy, Who>, by: Trade) {
  for (const [c, to] of moved) {
    Object.assign(c, { owner: to, got: w.now });
    takenOff(w, c);
  }
  for (const t of w.trades) if (t !== by && fresh(w, t) && [...t.list.keys()].some((c) => moved.has(c))) changed(w, t, new Map([...t.list].filter(([c]) => !moved.has(c))));
}
const takenOff = (w: World, c: Copy) => {
  for (const [k, x] of w.worn) if (x === c) w.worn.delete(k);
};
const ends = (w: World, which: (t: Trade) => boolean) => {
  for (const t of w.trades) if (t.status === "open" && which(t)) Object.assign(t, { status: "canceled", at: w.now });
};

// ---------------- The steps, one at a time ----------------

type Step = (w: World) => Promise<string | null>;
const mustBe = (got: unknown, want: unknown, what: string) => {
  if (got !== want) throw new Error(`${what}: the server says ${String(got)}, the story ${String(want)}`);
};
const how = (r: TradeAnswer) => (r.ok ? `ok${r.done ? ", done" : ""}` : r.message);
/** A trade to press on: mostly one still going. And the version pressed: mostly the one it's at. */
const aTrade = (w: World) => w.rng.pick(w.rng.chance(0.85) ? w.trades.filter((t) => fresh(w, t)) : w.trades) ?? null;
const aVersion = (w: World, t: Trade) => (w.rng.chance(0.93) ? t.version : Math.max(1, t.version - 1));
const aSide = (w: World, t: Trade) => (w.rng.chance(0.5) ? t.a : t.b);
const some = <T,>(w: World, xs: T[], n: number) => [...xs].map((x) => [w.rng(), x] as const).sort((p, q) => p[0] - q[0]).slice(0, n).map((p) => p[1]);
const anOffer = (w: World, me: Who, them: Who) => {
  // (Now and then a copy that isn't theirs any more, or isn't yet tradeable.)
  const of = (p: Who) => some(w, w.copies.filter((c) => c.owner === p && (w.rng.chance(0.1) || goodCopy(w, c, p))), w.rng.int(4));
  const wrong = w.rng.chance(0.05) ? some(w, w.copies.filter((c) => c.owner !== me && c.owner !== them), 1) : [];
  return { give: [...of(me), ...wrong], get: of(them) };
};

const STEPS: [number, Step][] = [
  [
    12,
    async function opens(w) {
      const [me, them] = some(w, w.people, 2) as [Who, Who];
      const r = await openTrade(w.sql, me.user.id, them.user.id, w.ctx);
      mustBe(r.ok, canTrade(w, me, them), `${me.name} opens with ${them.name} (${how(r)})`);
      if (!r.ok) return null;
      const have = w.trades.find((t) => fresh(w, t) && w.pair(t.a, t.b) === w.pair(me, them));
      if (have) return mustBe(r.trade.id, have.id, "the pair's open trade"), null;
      w.trades.push({ id: r.trade.id, a: me, b: them, status: "open", version: 1, ready: new Set(), ok: new Set(), list: new Map(), at: w.now });
      return `${me.name} opens ${r.trade.id} with ${them.name}`;
    },
  ],
  [
    16,
    async function offers(w) {
      const t = aTrade(w);
      if (!t) return null;
      const me = aSide(w, t);
      const them = other(t, me);
      const v = aVersion(w, t);
      const { give, get } = anOffer(w, me, them);
      const list = new Map([...give.map((c) => [c, me] as const), ...get.map((c) => [c, them] as const)]);
      const may = fresh(w, t) && canTrade(w, me, them) && v === t.version && goodList(w, list);
      const r = await setOffer(w.sql, me.user.id, t.id, { version: v, give: give.map((c) => c.id), get: get.map((c) => c.id) }, w.ctx);
      mustBe(r.ok, may, `${me.name} offers in ${t.id} (${how(r)})`);
      if (r.ok) changed(w, t, list);
      return `${me.name} offers ${give.map((c) => c.id)} for ${get.map((c) => c.id)} in ${t.id}: ${how(r)}`;
    },
  ],
  [
    34,
    async function readies(w) {
      const t = aTrade(w);
      if (!t) return null;
      const me = aSide(w, t);
      const v = aVersion(w, t);
      const on = w.rng.chance(0.9);
      const may = fresh(w, t) && canTrade(w, me, other(t, me)) && v === t.version && (!on || (t.list.size > 0 && goodList(w, t.list)));
      const r = await setReady(w.sql, me.user.id, t.id, { version: v, ready: on }, w.ctx);
      mustBe(r.ok, may, `${me.name} Ready ${on} in ${t.id} (${how(r)})`);
      if (r.ok) {
        t.at = w.now;
        if (on) t.ready.add(me);
        else t.ready.delete(me), t.ok.clear();
      }
      return `${me.name} Ready ${on} in ${t.id}: ${how(r)}`;
    },
  ],
  [
    34,
    async function confirms(w) {
      const t = w.rng.pick(w.trades.filter((x) => fresh(w, x) && x.ready.size === 2)) ?? aTrade(w);
      if (!t) return null;
      const me = aSide(w, t);
      const v = aVersion(w, t);
      const again = !me.gone && t.status === "done" && v === t.version;
      const press = !again && fresh(w, t) && canTrade(w, me, other(t, me)) && v === t.version && t.ready.size === 2;
      const good = press && goodList(w, t.list);
      const r = await confirmTrade(w.sql, me.user.id, t.id, { version: v }, w.ctx);
      mustBe(r.ok, again || good, `${me.name} confirms ${t.id} (${how(r)})`);
      if (good) {
        t.ok.add(me);
        t.at = w.now;
        if (t.ok.size === 2) {
          t.status = "done";
          went(w, new Map([...t.list].map(([c, from]) => [c, other(t, from)])), t);
        }
        mustBe(r.ok && !!r.done, t.status === "done", "the trade goes through");
      } else if (press && [...t.list].some(([c, from]) => c.owner !== from)) changed(w, t, new Map([...t.list].filter(([c, from]) => c.owner === from)));
      return `${me.name} confirms ${t.id} at ${v}: ${how(r)}`;
    },
  ],
  [
    3,
    async function cancels(w) {
      const t = aTrade(w);
      if (!t) return null;
      const me = aSide(w, t);
      const r = await cancelTrade(w.sql, me.user.id, t.id, w.now);
      mustBe(r.ok, !me.gone, "a cancel");
      if (r.ok && t.status === "open") Object.assign(t, { status: "canceled", at: w.now });
      return `${me.name} cancels ${t.id}`;
    },
  ],
  [
    4,
    async function friends(w) {
      const [a, b] = some(w, w.people, 2) as [Who, Who];
      if (!w.friends.has(w.pair(a, b))) return await w.befriend(a, b), `${a.name} and ${b.name} are friends`;
      if (w.rng.chance(0.5)) return null;
      await (w.rng.chance(0.5) ? removeFriend : block)(w.sql, a.user.id, b.user.id, w.now);
      w.friends.delete(w.pair(a, b));
      ends(w, (t) => fresh(w, t) && w.pair(t.a, t.b) === w.pair(a, b));
      return `${a.name} unfriends ${b.name}`;
    },
  ],
  [
    6,
    async function deletesACopy(w) {
      const c = w.rng.pick(w.copies);
      const p = w.rng.pick(w.people);
      await deleteLockerItems(w.sql, p.user.id, [c.id], false, w.now);
      if (c.owner !== p) return null;
      c.owner = null;
      takenOff(w, c);
      return `${p.name} deletes ${c.id}`;
    },
  ],
  [
    6,
    async function wears(w) {
      const p = w.rng.pick(w.people);
      const c = w.rng.pick(w.copies.filter((x) => x.owner === p || w.rng.chance(0.1)));
      if (!c) return null;
      const slot = DEFS[c.def]!;
      const r = await equipLocker(w.sql, p.user.id, slot, c.id);
      mustBe(r.ok, c.owner === p, `${p.name} wears ${c.id} (${r.ok ? "" : r.message})`);
      if (r.ok) w.worn.set(`${p.user.id} ${slot}`, c);
      return r.ok ? `${p.name} wears ${c.id}` : null;
    },
  ],
  [8, async (w) => ((w.now += w.rng.pick([MINUTE, HOUR, DAY, 4 * DAY, 8 * DAY])), "time passes")],
  [6, async (w) => `${(await w.make(w.rng.pick(w.people))).id} comes out of a crate`],
  [
    3,
    async function prunes(w) {
      await pruneTrades(w.sql, w.now);
      for (const t of w.trades) if (t.status === "open" && !fresh(w, t)) t.status = "expired";
      return "the schedule runs";
    },
  ],
  [
    2,
    async function held(w) {
      const p = w.rng.pick(w.people);
      p.held = w.now + w.rng.pick([HOUR, DAY, 9 * DAY]);
      await w.hold(w.sql, p, p.held);
      ends(w, (t) => fresh(w, t) && (t.a === p || t.b === p));
      return `${p.name} is held`;
    },
  ],
  [
    2,
    async function leaves(w) {
      const p = w.rng.pick(w.people);
      await deleteAccount(w.sql, p.user, w.now);
      ends(w, (t) => t.a === p || t.b === p);
      p.gone = true;
      for (const c of w.copies) if (c.owner === p) (c.owner = null), takenOff(w, c);
      // (A hold follows the person.)
      const n = await w.join(p.name);
      n.held = p.held;
      for (const o of w.people) if (o !== n && w.rng.chance(0.7)) await w.befriend(n, o);
      return `${p.name} deletes the account and comes back as another`;
    },
  ],
  [
    7,
    async function reverses(w) {
      const t = w.rng.pick(w.trades.filter((x) => x.status === "done" || w.rng.chance(0.1)));
      if (!t) return null;
      const back = t.status !== "done" ? [] : [...t.list].filter(([c, from]) => !from.gone && c.owner === other(t, from));
      const line = await reverseTrade(w.sql, "admin:a@example.com", t.id, { request: `story-request-${++w.requests}`, reason: "a stolen account" }, w.now);
      mustBe(line.startsWith("Reversed"), back.length > 0, `reversing ${t.id} (${line})`);
      if (back.length) went(w, new Map(back), t);
      return `an admin reverses ${t.id}: ${line}`;
    },
  ],
];
const MINUTE = 60_000;

// ---------------- What must hold ----------------

const db = async (w: World) => ({
  items: await w.raw.all<{ id: string; user_id: string }>("SELECT id, user_id FROM items ORDER BY id"),
  trades: await w.raw.all<{ id: string; a: string; b: string; status: string; version: number; a_ready: number; b_ready: number; a_ok: number; b_ok: number }>("SELECT * FROM trades ORDER BY id"),
  lists: await w.raw.all<{ trade_id: string; item_id: string; from_user: string }>("SELECT trade_id, item_id, from_user FROM trade_items ORDER BY trade_id, item_id"),
  worn: await w.raw.all<{ user_id: string; slot: string; item_id: string }>("SELECT user_id, slot, item_id FROM equipped_items ORDER BY user_id, slot"),
});

/** The database is what the model says. */
async function same(w: World) {
  const d = await db(w);
  const id = (p: Who) => (p.gone ? "deleted" : p.user.id);
  const got = [
    ...d.items.map((i) => `${i.id} is ${i.user_id}'s`),
    ...d.worn.map((x) => `${x.user_id} ${x.slot} wears ${x.item_id}`),
    ...d.trades.map((t) => {
      const at = (x: number) => (x === t.version && x ? 1 : 0);
      const list = d.lists.filter((l) => l.trade_id === t.id).map((l) => `${l.item_id} from ${l.from_user}`);
      return `${t.id} ${t.a} ${t.b} ${t.status} v${t.version} ready ${at(t.a_ready)}${at(t.b_ready)} ok ${at(t.a_ok)}${at(t.b_ok)}: ${list.sort().join(", ")}`;
    }),
  ];
  const want = [
    ...w.copies.flatMap((c) => (c.owner ? [`${c.id} is ${c.owner.user.id}'s`] : [])),
    ...[...w.worn].map(([k, c]) => `${k} wears ${c.id}`),
    ...w.trades.map((t) => {
      const at = (s: Set<Who>, p: Who) => (s.has(p) ? 1 : 0);
      return `${t.id} ${id(t.a)} ${id(t.b)} ${t.status} v${t.version} ready ${at(t.ready, t.a)}${at(t.ready, t.b)} ok ${at(t.ok, t.a)}${at(t.ok, t.b)}: ${[...t.list].map(([c, p]) => `${c.id} from ${id(p)}`).sort().join(", ")}`;
    }),
  ];
  if (got.sort().join("\n") !== want.sort().join("\n")) throw new Error(`the server and the story differ:\n- ${got.filter((x) => !want.includes(x)).join("\n- ")}\n+ ${want.filter((x) => !got.includes(x)).join("\n+ ")}\n`);
  expect(await ledgerCheck(w.raw, 50)).toEqual([]);
}

/** True at any moment, however requests met. */
async function sound(w: World) {
  expect(await ledgerCheck(w.raw, 50)).toEqual([]);
  const d = await db(w);
  const users = new Set((await w.raw.all<{ id: string }>("SELECT id FROM users")).map((u) => u.id));
  const there = (id: string, what: string) => expect(users.has(id) || id === "deleted", `${what} names an account that's gone`).toBe(true);
  // Every copy ever made is somebody's, once, or was deleted (by its owner, or with its owner's account).
  const legs = await w.raw.all<{ op_id: string; asset_id: string; delta: number; account: string }>("SELECT op_id, asset_id, delta, account FROM ledger WHERE asset_kind = 'item'");
  for (const c of w.copies) {
    const at = d.items.filter((i) => i.id === c.id);
    if (at.length) expect(users.has(at[0]!.user_id), `${c.id}'s owner is gone`).toBe(true);
    // (Its legs: each account's sum is 1 for who holds it and 0 for everyone else. One that's gone left by its owner's delete, or with their account.)
    const mine = legs.filter((l) => l.asset_id === c.id);
    const sums = new Map<string, number>();
    for (const l of mine) sums.set(l.account, (sums.get(l.account) ?? 0) + l.delta);
    const holders = [...sums].filter(([, n]) => n !== 0);
    expect(holders.every(([, n]) => n === 1) && holders.length <= 1, `${c.id} is held once`).toBe(true);
    expect(holders.length, `${c.id} is ${at.length ? "held" : "gone"}`).toBe(at.length);
    if (!at.length) expect(mine.filter((l) => l.op_id === `delete:${c.id}` || l.op_id.startsWith("erase:")).length, `${c.id} is gone, and nobody deleted it`).toBe(1);
  }
  for (const x of d.worn) expect(d.items.some((i) => i.id === x.item_id && i.user_id === x.user_id), `${x.item_id} is worn by its owner`).toBe(true);
  for (const t of d.trades) {
    for (const p of [t.a, t.b]) there(p, t.id);
    const list = d.lists.filter((l) => l.trade_id === t.id);
    for (const l of list) there(l.from_user, t.id);
    const at = `${t.id}:${t.version}`;
    const names = list.map((l) => l.item_id).sort().join(" ");
    // (A version lists one thing for good: what someone was Ready on or confirmed never changes under them.)
    expect(names, `${at} lists what it listed`).toBe(w.lists.get(at) ?? names);
    w.lists.set(at, names);
    const moved = legs.filter((l) => l.op_id.startsWith(`trade:${t.id}:`));
    expect(moved.map((l) => l.op_id).every((o) => o === `trade:${at}`), `${t.id} moved at the version it ended on`).toBe(true);
    expect([...new Set(moved.map((l) => l.asset_id))].sort().join(" "), `${t.id} is ${t.status}`).toBe(t.status === "done" ? names : "");
    expect(moved.length).toBe(t.status === "done" ? 2 * list.length : 0);
    // (Its two people, as they were before either left.)
    if (!w.parties.has(t.id) && t.a !== "deleted" && t.b !== "deleted") w.parties.set(t.id, [t.a, t.b]);
    if (t.status === "done") for (const p of w.parties.get(t.id) ?? ["nobody"]) expect(w.confirms.get(at)?.has(p), `${at}: ${p} confirmed it`).toBe(true);
  }
}

// ---------------- At once ----------------

/** Two friends bring a trade to its final list, one of them mostly confirmed already: where requests that meet matter most. */
async function agreed(w: World): Promise<void> {
  const [me, them] = some(w, w.people, 2) as [Who, Who];
  const t = await openTrade(w.raw, me.user.id, them.user.id, w.ctx);
  if (!t.ok) return;
  const of = async (p: Who) => some(w, (await w.raw.all<{ id: string }>("SELECT id FROM items WHERE user_id = ? AND got_at IS NULL ORDER BY id", p.user.id)).map((i) => i.id), w.rng.int(3));
  const o = await setOffer(w.raw, me.user.id, t.trade.id, { version: t.trade.version, give: await of(me), get: await of(them) }, w.ctx);
  if (!o.ok) return;
  const press = { version: o.trade.version, ready: true };
  for (const p of [me, them]) await setReady(w.raw, p.user.id, t.trade.id, press, w.ctx);
  if (w.rng.chance(0.7)) await confirm(w, w.raw, me, t.trade.id, o.trade.version);
}
/** A press of Confirm, kept: a trade goes through only on the version both pressed it on. */
function confirm(w: World, sql: Sql, p: Who, id: string, version: number) {
  const k = `${id}:${version}`;
  w.confirms.set(k, (w.confirms.get(k) ?? new Set()).add(p.user.id));
  return confirmTrade(sql, p.user.id, id, { version }, w.ctx);
}

async function moment(w: World): Promise<string> {
  const { rng } = w;
  const d = await db(w);
  const byId = new Map(w.people.map((p) => [p.user.id, p]));
  // (The trade the moment is about, and mostly its two people.)
  const going = d.trades.filter((t) => t.status === "open");
  const both = going.filter((t) => t.a_ready === t.version && t.b_ready === t.version);
  const t = rng.chance(0.6) && both.length ? rng.pick(both) : rng.pick(rng.chance(0.9) ? going : d.trades);
  const list = t ? d.lists.filter((l) => l.trade_id === t.id) : [];
  const any = () => rng.pick(w.people);
  const side = () => (t && byId.get(rng.chance(0.5) ? t.a : t.b)) || any();
  const v = () => (t && rng.chance(0.93) ? t.version : 1);
  const item = () => rng.pick(rng.chance(0.7) && list.length ? list.map((l) => l.item_id) : d.items.map((i) => i.id))!;
  const owned = (p: Who, n: number) => some(w, d.items.filter((i) => i.user_id === p.user.id).map((i) => i.id), n);
  const kinds: [number, () => [string, () => Promise<unknown>] | null][] = [
    [5, () => { const p = side(), o = some(w, w.people.filter((x) => x !== p), 1)[0]!; return [`${p.name} opens with ${o.name}`, () => openTrade(w.sql, p.user.id, o.user.id, w.ctx)]; }],
    [8, () => {
      const p = side();
      const o = t && byId.get(t.a === p.user.id ? t.b : t.a);
      if (!t || !o) return null;
      const body = { version: v(), give: owned(p, rng.int(3)), get: owned(o, rng.int(3)) };
      return [`${p.name} offers`, () => setOffer(w.sql, p.user.id, t.id, body, w.ctx)];
    }],
    [12, () => { const p = side(), version = v(), ready = rng.chance(0.93); return t ? [`${p.name} Ready ${ready}`, () => setReady(w.sql, p.user.id, t.id, { version, ready }, w.ctx)] : null; }],
    [16, () => { const p = side(), version = v(); return t ? [`${p.name} confirms`, () => confirm(w, w.sql, p, t.id, version)] : null; }],
    [2, () => { const p = side(); return t ? [`${p.name} cancels`, () => cancelTrade(w.sql, p.user.id, t.id, w.now)] : null; }],
    [4, () => { const i = item(), p = byId.get(d.items.find((x) => x.id === i)?.user_id ?? "") ?? any(); return [`${p.name} deletes ${i}`, () => deleteLockerItems(w.sql, p.user.id, [i], false, w.now)]; }],
    [4, () => { const i = item(), p = byId.get(d.items.find((x) => x.id === i)?.user_id ?? "") ?? any(), slot = DEFS[w.copies.find((c) => c.id === i)!.def]; return [`${p.name} wears ${i}`, () => equipLocker(w.sql, p.user.id, slot, i)]; }],
    [2, () => { const p = side(), o = some(w, w.people.filter((x) => x !== p), 1)[0]!; return [`${p.name} unfriends ${o.name}`, () => (rng.chance(0.5) ? removeFriend : block)(w.sql, p.user.id, o.user.id, w.now)]; }],
    [2, () => { const p = side(); return [`${p.name} is held`, () => w.hold(w.sql, p, w.now + DAY)]; }],
    [2, () => { const p = side(); return [`${p.name} leaves`, () => deleteAccount(w.sql, p.user, w.now)]; }],
    [1, () => ["the schedule", () => pruneTrades(w.sql, w.now)]],
    [5, () => { const x = rng.pick(d.trades.filter((y) => y.status === "done")), request = `story-request-${rng.chance(0.2) ? w.requests : ++w.requests}`; return x ? [`an admin reverses ${x.id}`, () => reverseTrade(w.sql, "admin:a@example.com", x.id, { request, reason: "a stolen account" }, w.now)] : null; }],
  ];
  const all = kinds.flatMap(([n, k]) => Array.from({ length: n }, () => k));
  const acts: [string, () => Promise<unknown>][] = [];
  const count = 2 + rng.int(2);
  while (acts.length < count) {
    const a = rng.pick(all)();
    if (a) acts.push(a);
  }
  const fault = rng.chance(0.3) ? 0.08 : 0;
  const out = await w.turns.together(acts.map((a) => a[1]), fault);
  if (!fault) for (const [i, o] of out.entries()) if (o.status === "rejected") throw new Error(`${acts[i]![0]} broke: ${o.reason instanceof Error ? o.reason.stack : String(o.reason)}`);
  const said = (o: PromiseSettledResult<unknown>) => {
    if (o.status === "rejected") return String(o.reason);
    const x = o.value as { ok?: boolean; done?: boolean; message?: string } | string | undefined;
    return typeof x === "object" && x ? (x.ok === false ? x.message : x.done ? "done" : "ok") : (x ?? "ok");
  };
  return `${t ? `${t.id} v${t.version}` : ""} ${acts.map((a, i) => `${a[0]} -> ${said(out[i]!)}`).join(" | ")}`;
}

async function world(seed: number) {
  const rng = seeded(seed);
  seedCrypto(rng);
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const w = new World(rng, sql);
  for (const n of ["ann", "bo", "cy"]) await w.join(n);
  const [a, b, c] = w.people as [Who, Who, Who];
  for (const [x, y] of [[a, b], [b, c], [a, c]] as const) await w.befriend(x, y);
  return w;
}
const told = async (seed: number, w: World, tell: () => Promise<void>) => {
  try {
    await tell();
  } catch (e) {
    throw new Error(`seed ${seed}: ${e instanceof Error ? e.message : String(e)}\n${w.log.slice(-Number(process.env.STORY_LOG ?? 25)).join("\n")}`, { cause: e });
  }
};
const weighted = STEPS.flatMap(([n, s]) => Array.from({ length: n }, () => s));

afterAll(() => void vi.unstubAllGlobals());

describe("trades, as random stories", () => {
  it("one thing at a time: every copy's owner, every trade and what's worn are the story's after every step", async () => {
    let done = 0;
    for (const seed of seeds(25)) {
      const w = await world(seed);
      await told(seed, w, async () => {
        for (let i = 0; i < 90; i++) {
          w.now += 1 + w.rng.int(2000);
          const line = await w.rng.pick(weighted)(w);
          if (!line) continue;
          w.say(line);
          await same(w);
        }
      });
      done += w.trades.filter((t) => t.status === "done").length;
    }
    // (The stories really trade.)
    expect(done).toBeGreaterThan(0);
  }, STORY_MS);

  it("at once, with calls that fail: no copy twice or gone, and a trade moves exactly the list both confirmed, or nothing", async () => {
    let done = 0;
    for (const seed of seeds(25)) {
      const w = await world(seed);
      const sql = w.raw;
      await told(seed, w, async () => {
        for (let i = 0; i < 40; i++) {
          w.now += 1000 + w.rng.int(1000) + (w.rng.chance(0.08) ? w.rng.pick([DAY, 4 * DAY, 8 * DAY]) : 0);
          for (const p of [...w.people])
            if (!(await w.raw.first("SELECT 1 AS ok FROM users WHERE id = ?", p.user.id))) await w.join(p.name);
          const [a, b, c] = w.people as [Who, Who, Who];
          // (Friends again, off hold and with something to trade, or soon nobody could.)
          for (const [x, y] of [[a, b], [b, c], [a, c]] as const) if (w.rng.chance(0.6)) await w.befriend(x, y);
          if (w.rng.chance(0.6)) await sql.run("UPDATE users SET hold_until = NULL");
          for (const p of w.people) if (((await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM items WHERE user_id = ?", p.user.id))?.n ?? 0) < 3) await w.make(p);
          if (w.rng.chance(0.6)) await agreed(w);
          w.now += 1000;
          w.say(await moment(w));
          await sound(w);
        }
        done += (await w.raw.first<{ n: number }>("SELECT COUNT(*) AS n FROM trades WHERE status = 'done'"))!.n;
      });
    }
    expect(done).toBeGreaterThan(seeds(25).length);
    if (process.env.STORY_SEEDS) console.log(`${done} trades went through`);
  }, STORY_MS);
});
