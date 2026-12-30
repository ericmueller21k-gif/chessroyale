import { createHash, createHmac } from "node:crypto";
import { vi } from "vitest";
import { BOSS_CRATES, SHOP, SHOP_ITEMS, TUTORIAL, TUTORIAL_CRATE_ID, WELCOME_CHEST_ID, WELCOME_CRATE_ID, XP, boardOfItem, boardPrice, canBuyBoard, championPrice, chatPack, crateDef, itemDef, mulberry32, offerPrice, tokenBosses, type XpGrant } from "@chessroyale/core";
import { d1Sql, ensureSchema, recordResult, type Sql } from "../src/accounts.ts";
import { COVERED_TABLES } from "../src/account-data.ts";
import { forgetSecrets } from "../src/api.ts";
import { ensureEvents } from "../src/events.ts";
import { applyOp, leg, ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
import { recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { grantXp } from "../src/xp.ts";
import { memoryDb } from "./memory-db.ts";
import { soloLog } from "./solo-log.ts";

/**
 * Random play against the account server (Dec 24): a small crowd of accounts doing what an account can do (sign in and out, play, earn,
 * buy, open, wear, delete copies, return, friends, delete the account), several requests at once, their database calls interleaved in a
 * random order; and a separate tally of what each account should hold, kept from the answers alone. After every round the database holds
 * what the tally says, the ledger adds up to it, and nothing names a deleted account. With `faults`, a database call fails before it's
 * made, or is made and its answer lost; the request is then sent again, as the app does. The same number plays the same run.
 */

const ORIGIN = "https://hunchess.com";
const MIN = 60_000;
const START = Date.UTC(2026, 11, 24, 12);
type Json = Record<string, any>;
type Held = Map<string, number>;

export interface HuntRun {
  seed: number;
  failures: string[];
  /** Answers by action and status ("buy 200"), for how much of the game a batch of runs covers. */
  did: Record<string, number>;
  /** The last words of each refusal. */
  why: Record<string, string>;
  faults: number;
}

/** The tables whose rows are the account's holdings, by asset: this test's own list, not ledger.ts's. */
const HELD = [
  ...["coins", "xp", "crate_keys", "boss_picks", "boost_crates", "boost_minutes", "crate_bonus", "tickets"].map((c) => `SELECT '${c}' AS k, ${c} AS n FROM wallets WHERE user_id = ?1`),
  "SELECT 'token:' || boss AS k, n FROM boss_tokens WHERE user_id = ?1",
  "SELECT 'shop:' || item_id AS k, 1 AS n FROM inventory WHERE user_id = ?1",
  "SELECT 'item:' || id AS k, 1 AS n FROM items WHERE user_id = ?1",
  "SELECT 'crate:' || crate AS k, COUNT(*) AS n FROM boss_crates WHERE user_id = ?1 GROUP BY crate",
  "SELECT 'crate:' || crate AS k, n FROM series_crates WHERE user_id = ?1",
  "SELECT 'champion:' || champion || ':' || chroma AS k, 1 AS n FROM champions WHERE user_id = ?1",
];

interface Account {
  email: string;
  id: string;
  held: Held;
  /** What happened exactly once so far: a request sent again changes nothing more. */
  done: Set<string>;
  /** A solo result whose answer was lost: its XP is read back from the ledger, not from the tally (xp.ts's known limit). */
  unsure: boolean;
  dead: boolean;
}
interface Browser {
  jar: Map<string, string>;
  who: Account | null;
}
interface Action {
  name: string;
  /** Once per key and account: the same request sent again gives nothing more. */
  key: string;
  send: () => Promise<{ status: number; body: Json }>;
  /** What the answer says changed. */
  effect?: (body: Json, a: Account) => [string, number][];
  /** What it costs: with it, and nothing else going on, a refusal is a bug. */
  cost?: [string, number][];
  after?: (r: { status: number; body: Json }) => void;
}

export async function accountHunt(
  seed: number,
  worker: { fetch(r: Request, env: never, ctx: never): Promise<Response> },
  opts: { faults?: boolean; people?: number; rounds?: number } = {},
): Promise<HuntRun> {
  const rand = mulberry32(seed * 7919 + (opts.faults ? 1 : 0));
  const int = (n: number) => Math.floor(rand() * n);
  const pick = <T>(xs: readonly T[]): T => xs[int(xs.length)]!;
  const failures: string[] = [];
  const did: Record<string, number> = {};
  const why: Record<string, string> = {};
  const fail = (what: string) => void (failures.length < 5 && failures.push(`seed ${seed}${opts.faults ? " with faults" : ""}: ${what}`));

  // ---- The same run each time: the seeded stream behind every random id, hashes that answer at once, and a clock moved by hand ----
  const random = vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint8Array) => {
    const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let i = 0; i < bytes.length; i++) bytes[i] = int(256);
    return a;
  }) as never);
  const uuid = vi.spyOn(crypto, "randomUUID").mockImplementation((() => `${int(2 ** 32)}-${int(2 ** 32)}-4000-8000-${int(2 ** 32)}`) as never);
  const buf = (b: Buffer) => new Uint8Array(b).buffer;
  const digest = vi.spyOn(crypto.subtle, "digest").mockImplementation((async (_: string, d: Uint8Array) => buf(createHash("sha256").update(d).digest())) as never);
  const importKey = vi.spyOn(crypto.subtle, "importKey").mockImplementation((async (_: string, raw: Uint8Array) => ({ raw })) as never);
  const sign = vi.spyOn(crypto.subtle, "sign").mockImplementation((async (_: string, k: { raw: Uint8Array }, d: Uint8Array) => buf(createHmac("sha256", k.raw).update(d).digest())) as never);
  let now = START + seed * 37 * MIN;
  vi.useFakeTimers({ toFake: ["Date"], now });
  const wait = (ms: number) => vi.setSystemTime((now += ms));

  // ---- The database, each call held until the run lets it go, in a random order ----
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  await ensureEvents(sql, now);
  const cup = (db.prepare("SELECT id FROM events ORDER BY starts_at LIMIT 1").get() as Json).id;
  let held: (() => void)[] = [];
  let gated = false;
  let chance = 0;
  let faults = 0;
  let lastCalls: string[] = [];
  const through = async <T>(what: string, call: () => Promise<T>): Promise<T> => {
    if (gated) await new Promise<void>((go) => held.push(go));
    lastCalls.push(what.replace(/\s+/g, " ").slice(0, 90));
    if (chance && rand() < chance) {
      faults++;
      const e = new Error(rand() < 0.3 ? "D1_ERROR: D1 DB is overloaded. Requests queued for too long." : "D1_ERROR: Network connection lost.");
      if (rand() < 0.5) {
        lastCalls.push("^ failed before it ran");
        throw e;
      }
      await call();
      lastCalls.push("^ ran, answer lost");
      throw e;
    }
    return call();
  };
  type St = { sql: string; bind(...p: unknown[]): St; run(): Promise<unknown>; first(): Promise<unknown>; all(): Promise<unknown> };
  const wrap = (s: St): St =>
    Object.assign(Object.create(s) as St, {
      inner: s,
      bind: (...p: unknown[]) => wrap(s.bind(...p)),
      run: () => through(s.sql, () => s.run()),
      first: () => through(s.sql, () => s.first()),
      all: () => through(s.sql, () => s.all()),
    });
  const gate = {
    prepare: (q: string) => wrap((d1 as unknown as { prepare(q: string): St }).prepare(q)),
    batch: (list: { inner: never }[]) => through(`batch ${(list[0]!.inner as St).sql}`, () => d1.batch(list.map((s) => s.inner))),
  } as unknown as D1Database;
  const room: Sql = d1Sql(gate);

  /** Runs these at once, letting one held database call go at a time, a random one. */
  async function together<T>(jobs: (() => Promise<T>)[]): Promise<T[]> {
    gated = true;
    let left = jobs.length;
    const all = Promise.all(jobs.map((j) => j().finally(() => left--)));
    all.catch(() => undefined);
    while (left > 0 || held.length || background.length) {
      let seen = -1;
      // (Until nothing more arrives: every job is waiting on the database.)
      while (seen !== held.length) {
        seen = held.length;
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));
      }
      if (held.length) held.splice(int(held.length), 1)[0]!();
      else if (!left) background = [];
    }
    gated = false;
    return all;
  }
  let background: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void background.push(p.catch(() => undefined)), passThroughOnException() {} };

  forgetSecrets();
  const codes = new Map<string, string>();
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    codes.set(b.to[0]!, /(\d{6}) is your/.exec(b.subject)?.[1] ?? "");
    return new Response("{}");
  });
  const sales = seed % 3 === 0;
  const env = { DB: gate, LOAD_TEST: "1", RESEND_API_KEY: "re_test", ...(seed % 2 ? { TEST_SWITCHES: "1" } : {}), ...(sales ? { TEST_SWITCHES: "1", SALES_TEST: "1" } : {}) };

  async function call(b: Browser, path: string, json?: unknown) {
    const headers = new Headers({ origin: ORIGIN });
    if (b.jar.size) headers.set("cookie", [...b.jar].map(([k, v]) => `${k}=${v}`).join("; "));
    if (json !== undefined) headers.set("content-type", "application/json");
    const request = new Request(ORIGIN + path, { method: json === undefined ? "GET" : "POST", headers, body: json === undefined ? undefined : JSON.stringify(json) });
    Object.defineProperty(request, "cf", { value: { country: "US" } });
    let res: Response;
    try {
      res = await worker.fetch(request, env as never, ctx as never);
    } catch (e) {
      return { status: 599, body: { threw: String(e) } as Json };
    }
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(";");
      const i = pair!.indexOf("=");
      if (attrs.some((x) => x.trim().toLowerCase() === "max-age=0")) b.jar.delete(pair!.slice(0, i));
      else b.jar.set(pair!.slice(0, i), pair!.slice(i + 1));
    }
    const text = await res.text();
    try {
      return { status: res.status, body: (JSON.parse(text) ?? {}) as Json };
    } catch {
      return { status: res.status, body: { text } as Json };
    }
  }

  // ---- The tally ----
  const holdings = (id: string): Held => {
    const m: Held = new Map();
    // (Each on its own: D1 takes few UNIONs, and this reads the same way.)
    for (const q of HELD) for (const r of db.prepare(q).all(id) as Json[]) if (r.n) m.set(r.k, r.n);
    return m;
  };
  const add = (a: Account, changes: [string, number][]) => {
    for (const [k, n] of changes) {
      const v = (a.held.get(k) ?? 0) + n;
      if (v) a.held.set(k, v);
      else a.held.delete(k);
    }
  };
  const has = (a: Account, cost: [string, number][]) => cost.every(([k, n]) => (a.held.get(k) ?? 0) >= n);
  const xpEffect = (x: XpGrant | null | undefined): [string, number][] => {
    if (!x) return [];
    const r = x.rewards;
    const c = x.coins;
    const quests = r?.quests ?? [];
    const sum = (f: (q: (typeof quests)[number]) => number | undefined) => quests.reduce((n, q) => n + (f(q) ?? 0), 0);
    return [
      ["xp", x.after - x.before],
      ["coins", (c?.play ?? 0) + (c?.bonus ?? 0) + (c?.boost?.coins ?? 0)],
      ["boost_minutes", -(c?.boost?.minutes ?? 0)],
      [`crate:${XP.rewardCrate}`, (r?.daily ?? 0) + (r?.crates ?? 0) + sum((q) => q.crates)],
      ["crate_keys", (r?.dailyKeys ?? 0) + (r?.keys ?? 0) + (r?.streak?.keys ?? 0) * (r?.wait || x.coins?.soloPay ? 0 : 1) + sum((q) => q.keys)],
      ["boss_picks", (r?.bossPicks ?? 0) + (r?.streak?.bossPicks ?? 0) * (x.coins?.soloPay ? 0 : 1)],
      ["boost_crates", sum((q) => q.boost)],
      ["crate_bonus", sum((q) => q.crateBonus) - (r?.doubled ?? 0) / XP.levelCrates],
    ];
  };

  // ---- What an account can do ----
  const everyone: Account[] = [];
  const browsers: Browser[] = [];
  let made = 0;
  const id = () => `r${made++}-${int(2 ** 31)}`;
  const accountOf = (email: string, userId: string): Account => {
    let a = everyone.find((x) => x.id === userId);
    if (!a) everyone.push((a = { email, id: userId, held: new Map(), done: new Set(), unsure: false, dead: false }));
    return a;
  };
  async function signIn(b: Browser, email: string) {
    for (let i = 0; i < 6; i++) {
      const s = await call(b, "/api/auth/email/start", { email });
      if (s.status >= 500) continue;
      const v = await call(b, "/api/auth/email/verify", { email, code: codes.get(email) });
      if (v.status === 200) {
        b.who = accountOf(email, v.body.user.id);
        return v;
      }
      if (v.status < 500) wait(61 * MIN);
    }
    return { status: 0, body: {} };
  }
  const bosses = tokenBosses().map((b) => b.id).filter((b) => BOSS_CRATES.some((c) => c.boss === b));
  // (What anyone may buy: a board with no rank or unlock, or a free chat pack that isn't off sale.)
  const priceOf = (i: (typeof SHOP_ITEMS)[number]) => (i.slot === "board" ? boardPrice(boardOfItem(i.id)!) : 0);
  const paid = SHOP_ITEMS.filter((i) => !i.starter && (i.slot === "board" ? canBuyBoard(boardOfItem(i.id)!, { peak: null, santa: false }) : i.slot === "chat" && !chatPack(i.look.pack ?? "")?.retired));
  const tokenOf = (crate: string) => BOSS_CRATES.find((c) => c.id === crate)!.boss;
  const keys = (a: Account, prefix: string) => [...a.held.keys()].filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));

  const post = (b: Browser, name: string, path: string, json: Json, more: Partial<Action> = {}): Action => ({ name, key: `${name}:${json.request ?? id()}`, send: () => call(b, path, json), ...more });
  const items = (list: Json[]): [string, number][] => list.map((i) => [`item:${i.id}`, 1]);
  const count = (list: unknown): [string, number][] =>
    Array.isArray(list) ? list.map((c) => [`crate:${typeof c === "string" ? c : c.crate}`, typeof c === "string" ? 1 : (c.n ?? 1)]) : Object.entries((list ?? {}) as Record<string, number>).map(([c, n]) => [`crate:${c}`, n]);

  const actions: [number, (b: Browser, a: Account) => Action | null][] = [
    [6, (b) => {
      const item = pick(paid);
      return post(b, "buy", "/api/shop/buy", { item: item.id, price: priceOf(item) }, { key: `buy:${item.id}`, cost: [["coins", priceOf(item)]], effect: (_, a) => (a.held.has(`shop:${item.id}`) ? [] : [["coins", -priceOf(item)], [`shop:${item.id}`, 1]]) });
    }],
    [3, (b) => post(b, "key", "/api/shop/key", { request: id(), price: offerPrice("key") }, { cost: [["coins", offerPrice("key")]], effect: () => [["coins", -offerPrice("key")], ["crate_keys", 1]] })],
    [5, (b) => {
      const offer = pick(["boss", "gift", "beta", "bundle"] as const);
      return post(b, `crate ${offer}`, "/api/shop/crate", { offer, request: id(), price: offerPrice(offer) }, { cost: [["coins", offerPrice(offer)]], effect: (r) => [["coins", -offerPrice(offer)], ...count(r.bought.crates), ["crate_keys", r.bought.keys ?? 0]] });
    }],
    [10, (b, a) => {
      const mine = keys(a, "crate:");
      const crate = mine.length && rand() < 0.95 ? pick(mine) : "winter-1";
      const boss = !crateDef(crate);
      const cost: [string, number][] = [[`crate:${crate}`, 1], ...(boss ? [] : [["crate_keys", 1] as [string, number]])];
      return post(b, "open", "/api/locker/open", { crate, request: id(), ...(rand() < 0.2 ? { bonus: true } : {}) }, { cost, effect: (r) => [...cost.map(([k, n]): [string, number] => [k, -n]), ...items([r.item, ...(r.opened ? [r.opened.item] : [])])] });
    }],
    // (Opened already, it answers with the same copy again, deleted since or not.)
    [2, (b) => post(b, "welcome", "/api/locker/open", { crate: WELCOME_CRATE_ID }, { effect: (r, a) => {
      const again = a.held.has(`item:${r.item.id}`) || a.done.has(`welcome:${r.item.id}`);
      a.done.add(`welcome:${r.item.id}`);
      return again ? [] : items([r.item]);
    } })],
    [5, (b, a) => {
      const boss = pick(keys(a, "token:").length ? keys(a, "token:") : bosses);
      return post(b, "claw", "/api/shop/claw", { boss, request: id() }, { cost: [[`token:${boss}`, 1]], effect: (r) => [[`token:${boss}`, -1], ...(r.won ? count([r.crate]) : [])] });
    }],
    [4, (b) => {
      const crate = pick(BOSS_CRATES).id;
      const way = pick(["tokens", "key"]);
      const cost: [string, number][] = way === "key" ? [[`token:${tokenOf(crate)}`, 1], ["crate_keys", 1]] : [[`token:${tokenOf(crate)}`, 3]];
      return post(b, `boss crate ${way}`, "/api/shop/boss-crate", { crate, way, request: id() }, { cost, effect: () => [...cost.map(([k, n]): [string, number] => [k, -n]), [`crate:${crate}`, 1]] });
    }],
    [3, (b) => {
      const crate = pick(BOSS_CRATES).id;
      return post(b, "pick", "/api/locker/pick", { crate, request: id() }, { effect: () => [["boss_picks", -1], [`crate:${crate}`, 1]] });
    }],
    [2, (b) => post(b, "boost", "/api/locker/boost", { request: id() }, { cost: [["boost_crates", 1]], effect: () => [["boost_crates", -1], ["boost_minutes", 120]] })],
    [3, (b) => post(b, "champion", "/api/shop/champion", { request: id(), price: championPrice(), champions: SHOP.champions.roll }, { cost: [["coins", championPrice()]], effect: (r) => [["coins", -championPrice()], [`champion:${r.bought.champion ?? r.bought.id}:${r.bought.chroma}`, 1]] })],
    [2, (b) => post(b, "capsule", "/api/shop/capsule", {}, { key: "capsule", effect: (r) => [[`champion:${r.got.champion ?? r.got.id}:${r.got.chroma}`, 1]] })],
    [3, (b, a) => {
      const gone = keys(a, "item:").filter(() => rand() < 0.3);
      return gone.length ? post(b, "delete copies", "/api/locker/delete", { items: gone }, { effect: (_, x) => gone.filter((g) => x.held.has(`item:${g}`)).map((g): [string, number] => [`item:${g}`, -1]) }) : null;
    }],
    [4, (b, a) => {
      const item = keys(a, "item:").length ? pick(keys(a, "item:")) : null;
      const def = item && (db.prepare("SELECT def FROM items WHERE id = ?").get(item) as Json | undefined)?.def;
      return def ? post(b, "wear", "/api/locker/equip", { slot: itemDef(def)!.slot, item: rand() < 0.8 ? item : null }) : null;
    }],
    [2, (b, a) => (keys(a, "shop:").length ? post(b, "equip", "/api/shop/equip", { item: pick(keys(a, "shop:")) }) : null)],
    [1, (b) => post(b, "equip starter", "/api/shop/equip", { item: "king-holy" })],
    [2, (b) => post(b, "cup sign-up", `/api/events/${cup}/${pick(["register", "register", "register", "unregister"])}`, {})],
    [2, (b, a) => {
      const other = pick(everyone).id;
      return other === a.id ? null : post(b, "report", "/api/report", { target: other, reason: "Cheating", match: `A${pick(["B", "C", "D", "E"])}CDE` });
    }],
    [1, (b, a) => post(b, "bug report", "/api/problems", { kind: "bug", note: "stuck", account: a.id })],
    [1, (b) => post(b, "board off", "/api/shop/board-off", {})],
    [2, (b, a) => post(b, "board place", "/api/shop/board", { place: pick(["w", "b", "both"]), item: pick([null, "random", ...keys(a, "shop:board-").map((k) => `board-${k}`)]) })],
    [1, (b) => post(b, "quest list", "/api/quests/reroll", { quest: "0123456789abcdef01" })],
    [2, (b, a) => ({
      name: "reroll",
      key: id(),
      send: async () => {
        const q = (db.prepare("SELECT id FROM quests WHERE user_id = ? AND period = 'daily' AND done_at IS NULL").all(a.id) as Json[]).map((r) => r.id);
        return call(b, "/api/quests/reroll", { quest: q.length ? q[0] : "none" });
      },
    })],
    [3, (b) => post(b, "chat picks", "/api/shop/chat", rand() < 0.8 ? { lines: ["gg", "wow", "oops"].filter(() => rand() < 0.6) } : { emoji: null })],
    [3, (b, a) => {
      const [champion, chroma] = (keys(a, "champion:").length ? pick(keys(a, "champion:")) : "ninja:white").split(":");
      return post(b, "wear champion", "/api/shop/champion-on", { champion, chroma });
    }],
    [4, (b, a) => post(b, "tutorial", `/api/tutorial/${pick(["start", "finish"])}`, { part: pick(TUTORIAL.parts), user: a.id })],
    [2, (b) => ({ name: "welcome chest", key: "chest", send: () => call(b, "/api/locker/open", { crate: WELCOME_CHEST_ID }), effect: (r) => [...items(r.items), ...(r.champion ? [[`champion:${r.champion.champion}:${r.champion.chroma}`, 1] as [string, number]] : [])] })],
    [2, (b, a) => {
      const part = pick(TUTORIAL.parts);
      return { name: "tutorial crate", key: `crate ${part}`, send: () => call(b, "/api/locker/open", { crate: TUTORIAL_CRATE_ID, part, user: a.id }), effect: (r) => (r.item ? items([r.item]) : []) };
    }],
    [3, (b) => post(b, "tower", `/api/tower/${pick(["run", "end", "floor/start", "shop/visit"])}`, { device: "hunt", confirm: true })],
    [3, (b) => {
      let battle = "";
      return {
        name: "solo battle",
        key: id(),
        send: async () => {
          const s = await call(b, "/api/boss/solo/start", {});
          battle = s.body.battle;
          return s.status === 200 ? call(b, "/api/boss/solo/finish", { battle, outcome: "won", log: soloLog(25, "boss", true) }) : s;
        },
        effect: (r) => (r.token ? [[`token:${r.token}`, 1]] : []),
      };
    }],
    [1, (b, a) => ({ name: "second device", key: id(), send: async () => (await signIn({ jar: new Map(), who: null }, a.email), { status: 200, body: {} }) })],
    [2, (b) => ({ name: "profile", key: id(), send: () => call(b, "/api/me", {}) })],
    [1, (b) => ({ name: "download", key: id(), send: () => call(b, "/api/me/data") })],
    [6, (b, a) => {
      const asked = (db.prepare("SELECT from_id FROM friend_requests WHERE to_id = ?").get(a.id) as Json | undefined)?.from_id;
      const other = asked && rand() < 0.6 ? asked : pick(everyone).id;
      if (other === a.id) return null;
      const what = other === asked && rand() < 0.7 ? "answer" : pick(["request", "request", "request", "cancel", "remove", "block", "unblock", "unblock"]);
      return post(b, `friends ${what}`, `/api/friends/${what}`, { id: other, ...(what === "answer" ? { accept: rand() < 0.8 } : {}) });
    }],
    ...(sales
      ? ([
          [3, (b) => post(b, "coins", "/api/buy/fake", { pack: pick(["coins-200", "coins-520", "coins-1100"]) }, { effect: (r) => [["coins", r.coins]] })],
          [3, (b, a) => {
            const item = keys(a, "shop:board-").length ? `board-${pick(keys(a, "shop:board-"))}` : null;
            // (Sent again after no answer, it says so, as the app does: the return already made is answered.)
            let sent = false;
            return item ? post(b, "return", "", {}, { key: `buy:${item}`, send: () => {
              const again = sent;
              sent = true;
              return call(b, "/api/buy/return", { item, ...(again ? { again } : {}) });
            }, effect: (r, x) => (x.held.has(`shop:${item}`) ? [["coins", r.coins], [`shop:${item}`, -1]] : []) }) : null;
          }],
          [1, (b) => post(b, "band", "/api/buy/band", { band: "18+" })],
        ] as [number, (b: Browser, a: Account) => Action | null][])
      : []),
  ];
  const weights = actions.flatMap(([w], i) => Array.from({ length: w }, () => i));

  const say = (r: { status: number; body: Json }) => `${r.status} ${JSON.stringify(r.body.message ?? r.body).slice(0, 160)}`;
  /** Its answer into the tally. */
  function settle(act: Action, a: Account, r: { status: number; body: Json }) {
    const k = `${act.name} ${r.status}`;
    did[k] = (did[k] ?? 0) + 1;
    if (r.status >= 400) why[k] = String(r.body.message ?? "");
    act.after?.(r);
    // (A solo result that crossed another of its game says no XP: the other answer has it. With none, the ledger says what it was paid.)
    if (r.status === 200 && act.name === "solo result" && !r.body.xp) return;
    if (r.status === 200 && !a.done.has(act.key)) {
      if (!/^buy:/.test(act.key)) a.done.add(act.key);
      if (act.effect) add(a, act.effect(r.body, a));
    }
  }
  /** Everything the run knows about an account, checked in the database. */
  async function check(a: Account, step: string) {
    const at = (what: string) => fail(`${step}: ${a.email}: ${what}\n  calls: ${lastCalls.slice(-14).join("\n         ")}`);
    const real = holdings(a.id);
    if (a.dead) {
      if (real.size) at(`deleted, and still holds ${JSON.stringify([...real])}`);
      return;
    }
    if (a.unsure) {
      a.held = real;
      a.unsure = false;
    }
    const wrong = [...new Set([...real.keys(), ...a.held.keys()])].filter((k) => (real.get(k) ?? 0) !== (a.held.get(k) ?? 0));
    if (wrong.length) at(`the database and the tally differ: ${wrong.map((k) => `${k} is ${real.get(k) ?? 0}, should be ${a.held.get(k) ?? 0}`).join("; ")}`);
    a.held = real;
    if ([...real].some(([, n]) => n < 0)) at(`below zero: ${JSON.stringify([...real].filter(([, n]) => n < 0))}`);
    const ledger = await ledgerMismatches(sql, a.id);
    if (ledger.length) at(`the ledger disagrees: ${JSON.stringify(ledger)}`);
  }
  const columns = COVERED_TABLES.flatMap((t) =>
    (db.prepare(`PRAGMA table_info(${t})`).all() as Json[]).filter((c) => /TEXT/i.test(c.type)).map((c) => [t, c.name as string] as const),
  );
  /** Rows that name an account that's gone. */
  function strays(): string[] {
    const gone = everyone.filter((a) => a.dead).map((a) => a.id);
    if (!gone.length) return [];
    const list = gone.map(() => "?").join();
    return columns.filter(([t, c]) => db.prepare(`SELECT 1 FROM ${t} WHERE "${c}" IN (${list}) LIMIT 1`).get(...(gone as never[]))).map(([t, c]) => `${t}.${c}`);
  }
  const twice = [
    ["two accounts with one email", "SELECT email FROM users WHERE email IS NOT NULL GROUP BY email HAVING COUNT(*) > 1"],
    ["a copy worn that isn't its account's", "SELECT l.item_id FROM equipped_items l WHERE NOT EXISTS (SELECT 1 FROM items i WHERE i.id = l.item_id AND i.user_id = l.user_id)"],
    ["an item equipped that isn't owned", "SELECT e.item_id FROM equipped e WHERE e.item_id NOT IN (SELECT value FROM json_each(?)) AND NOT (e.slot = 'board' AND e.item_id = 'random') AND NOT (e.slot = 'board_b' AND e.item_id IN ('random', 'none')) AND NOT EXISTS (SELECT 1 FROM inventory i WHERE i.item_id = e.item_id AND i.user_id = e.user_id)"],
    ["friends and blocked at once", "SELECT 1 FROM friends f JOIN blocks b ON b.user_id IN (f.user_id, f.friend_id) AND b.blocked_id IN (f.user_id, f.friend_id)"],
    ["friends one way only", "SELECT 1 FROM friends f WHERE NOT EXISTS (SELECT 1 FROM friends g WHERE g.user_id = f.friend_id AND g.friend_id = f.user_id)"],
  ] as const;

  try {
    for (let i = 0; i < (opts.people ?? 4); i++) {
      const b: Browser = { jar: new Map(), who: null };
      browsers.push(b);
      await signIn(b, `p${i}@example.com`);
      const me = await ledgerAccount(sql, b.who!.id);
      // (Old enough, with enough rated games, for the Weekly Cup.)
      await sql.run("UPDATE users SET created_at = created_at - ? WHERE id = ?", 30 * 24 * 60 * MIN, b.who!.id);
      await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 60, 12, 0, 0, 0, 500)", b.who!.id);
      await applyOp(sql, me!, {
        id: `test-stock:${me!.account}`,
        reason: "test",
        now,
        legs: [leg.coins(b.who!.id, 300 + int(3000), "test"), leg.keys(b.who!.id, 1 + int(6)), ...(int(2) ? [leg.xp(b.who!.id, 2600, "test")] : []), leg.boostCrates(b.who!.id, 1), leg.bossPicks(b.who!.id, 2), leg.seriesCrates(b.who!.id, "winter-1", 1 + int(5)), ...[...new Set([pick(bosses), pick(bosses)])].map((t) => leg.tokens(b.who!.id, t, 1 + int(6)))],
      });
      if (sales) await call(b, "/api/buy/band", { band: "18+" });
      b.who!.held = holdings(b.who!.id);
    }
    for (let round = 0; round < (opts.rounds ?? 25) && !failures.length; round++) {
      lastCalls = [];
      wait(int(25) * MIN + (rand() < 0.15 ? 24 * 60 * MIN : 0));
      const jobs: { act: Action; a: Account; b: Browser }[] = [];
      const n = 1 + int(4);
      const crowd = rand() < 0.5 ? [pick(browsers)] : browsers;
      const special = rand();
      for (let i = 0; i < n; i++) {
        const b = pick(crowd);
        const act = b.who && !b.who.dead ? actions[pick(weights)]![1](b, b.who) : null;
        // (A buy and a return of one item at once: either order is right, and the answers don't say which it was.)
        if (!act || (/^buy:/.test(act.key) && jobs.some((j) => j.act.key === act.key && j.act.name !== act.name))) continue;
        jobs.push({ act, a: b.who!, b });
        // (The same request twice at once: a double tap, or a retry that crossed its first answer.)
        if (rand() < 0.2 && act.name !== "coins") jobs.push({ act, a: b.who!, b });
      }
      const b = pick(browsers);
      const a = b.who;
      if (a && !a.dead && special < 0.3) {
        // A solo game: started, played for some minutes, its result sent (sometimes twice).
        const mode = pick(["boss", "crowd", "classic"] as const);
        const g = await call(b, "/api/xp/solo/start", { mode });
        wait(1000 + int(40) * MIN);
        const turns = 5 + int(25);
        const won = mode !== "classic" && rand() < 0.6;
        const act = post(b, "solo result", "/api/results", { mode, placement: 1, players: 1, moves: turns, won, teamWon: won, bossId: "tiger", game: g.body.game, log: soloLog(turns, mode, won) }, { key: `solo:${g.body.game}` });
        act.effect = (r) => xpEffect(r.xp);
        jobs.push({ act, a, b });
        if (rand() < 0.3) jobs.push({ act, a, b });
      } else if (a && !a.dead && special < 0.5) {
        // A 1 v 1 game's end, as its room records it (the two players' XP at once).
        const other = pick(browsers).who;
        if (other && !other.dead && other !== a) {
          const result = pick(["1-0", "0-1", "1/2-1/2"] as const);
          const g = { id: `G${seed}-${round}`, players: { w: a.id, b: other.id }, control: "blitz", result, reason: "resign", moves: Array.from({ length: 60 }, () => "e2e4"), times: Array.from({ length: 60 }, () => 1500), startedAt: now - (3 + int(20)) * MIN, endedAt: now } as FinishedDuel;
          for (const [p, won] of [[a, result === "1-0"], [other, result === "0-1"]] as const)
            jobs.push({
              a: p,
              b,
              act: {
                name: "1 v 1",
                key: `duel:${g.id}`,
                send: async () => {
                  try {
                    await recordDuel(room, g);
                    const xp = await grantXp(room, p.id, { key: `duel:${g.id}`, facts: { ms: g.endedAt - g.startedAt, moves: 30, won }, signedInOnly: true, now, coin: { draw: result === "1/2-1/2" }, quest: "duel" as never });
                    if (xp) await recordResult(room, p.id, { mode: "classic", online: true, placement: won ? 1 : 2, players: 2, lobby: "DUEL2", xp } as never, now);
                    return { status: 200, body: { xp } };
                  } catch (e) {
                    return { status: 500, body: { message: String(e) } };
                  }
                },
                effect: (r) => xpEffect(r.xp),
              },
            });
        }
      } else if (a && !a.dead && special < 0.56) jobs.push({ a, b, act: { name: "log out", key: id(), send: () => call(b, `/api/auth/logout${rand() < 0.3 ? "/everywhere" : ""}`, {}), after: (r) => void (r.status === 200 && (b.who = null)) } });
      else if (a && !a.dead && special < 0.64) jobs.push({ a, b, act: { name: "delete account", key: "deleted", send: () => call(b, "/api/me/delete", { confirm: "delete", user: a.id }), after: (r) => void (r.status === 200 && (a.dead = true)) } });
      else if (!a || a.dead) {
        // Signed in again (a new account, where the old one was deleted), here or on two devices at once.
        const email = a?.email ?? pick(everyone).email;
        const second: Browser = { jar: new Map(), who: null };
        await together([() => signIn(b, email), ...(rand() < 0.3 ? [() => signIn(second, email)] : [])]);
        if (!b.who || b.who.dead) fail(`round ${round}: ${email} can't sign in`);
        else if (b.who.done.size === 0 && !b.who.held.size) b.who.held = holdings(b.who.id);
      }

      // (An account deleted while anything else is under way.)
      const doomed = jobs.length && rand() < 0.08 ? pick(jobs) : null;
      if (doomed && !doomed.a.dead && !jobs.some((j) => j.act.name === "delete account")) {
        const d = doomed.b.who === doomed.a ? doomed : null;
        if (d) jobs.push({ a: d.a, b: d.b, act: { name: "delete account", key: "deleted", send: () => call(d.b, "/api/me/delete", { confirm: "delete", user: d.a.id }), after: (r) => void (r.status === 200 && (d.a.dead = true)) } });
      }

      const names = jobs.map((j) => `${j.act.name} (${j.a.email})`).join(" + ");
      const step = `round ${round}: ${names}`;
      const before = jobs.length === 1 ? new Map(jobs[0]!.a.held) : null;
      const deletes = jobs.some((j) => j.act.name === "delete account");
      chance = opts.faults && rand() < 0.7 ? pick([0.03, 0.08, 0.2]) : 0;
      const answers = await together(jobs.map((j) => j.act.send));
      const failed = chance > 0;
      chance = 0;
      for (const [i, r] of answers.entries()) if (r.status < 500) settle(jobs[i]!.act, jobs[i]!.a, r);
      // (A failure: sent again, as the app does, until it's answered. With nothing failing any more, it must be.)
      for (const [i, r] of answers.entries()) {
        if (r.status < 500) continue;
        const { act, a: x } = jobs[i]!;
        if (!failed) fail(`${step}: ${act.name} failed with nothing wrong: ${say(r)}`);
        if (x.dead) continue;
        const [again] = await together([act.send]);
        if (again!.status >= 500) fail(`${step}: ${act.name} failed again with nothing wrong: ${say(again!)}`);
        // (Logged out meanwhile, so it can't be sent again: whatever its lost answer did, all of it or none, is read back.)
        if (again!.status === 401 || again!.status === 403 || act.name === "coins") x.unsure = true;
        settle(act, x, again!);
      }
      for (const j of jobs) if (j.act.name === "solo result" && !j.a.done.has(j.act.key)) j.a.unsure = true;
      // (A read that failed inside a game's grant leaves part of its box out, though the account was paid: read back, not tallied.)
      if (failed) for (const j of jobs) if (/solo result|1 v 1/.test(j.act.name)) j.a.unsure = true;
      const only = jobs.length === 1 && !failed ? jobs[0]! : null;
      if (only?.act.cost && before && !only.a.dead && answers[0]!.status !== 403) {
        const could = has({ held: before } as Account, only.act.cost);
        const got = answers[0]!.status === 200;
        const owned = only.act.name === "buy" && before.has(`shop:${only.act.key.slice(4)}`);
        if (could !== got && !owned) fail(`${step}: ${could ? "refused, though it could pay" : "done, though it couldn't pay"}: ${say(answers[0]!)}`);
      }
      for (const x of new Set([...jobs.map((j) => j.a), ...(deletes ? everyone : [])])) await check(x, step);
      const s = strays();
      if (s.length) fail(`${step}: rows still name a deleted account: ${s.join(", ")}\n  calls: ${lastCalls.slice(-30).join("\n         ")}`);
      const free = JSON.stringify(SHOP_ITEMS.filter((i) => i.starter).map((i) => i.id));
      for (const [what, q] of twice) if (db.prepare(q).get(...((q.includes("?") ? [free] : []) as never[]))) fail(`${step}: ${what}`);
    }
  } finally {
    for (const s of [random, uuid, digest, importKey, sign]) s.mockRestore();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    db.close();
  }
  return { seed, failures, did, why, faults };
}
