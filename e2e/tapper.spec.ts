import { appendFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { BOSS_ROSTER, mulberry32 } from "@chessroyale/core";
import { asSignedIn, giveCrates, setCoins, test } from "./helpers.ts";
import { SCENES } from "../packages/app/src/scenes.ts";
import SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

/**
 * The tapper (Dec 24): a robot that uses every screen as nobody should: taps, two quick taps, drags, typing, Back, Escape, reloads, turns and
 * resizes, all picked from its number alone, signed in or a guest, at every key size. It looks after each step for an error, a blank page,
 * a page that scrolls sideways, a window that stays over another screen or that nothing closes, a button that does nothing, and two songs at
 * once. The battles themselves are crash-hunt.spec.ts's. A run isn't the same twice where the bots or the clock had a part: `TAPPER_OUT`
 * keeps every step it took, by name.
 *
 * `TAPPER=from:to` which runs (none by default, so none in CI), `TAPPER_STEPS` how many steps each (200, about 4 minutes), `TAPPER_AT` one
 * address for all of them, `TAPPER_OUT` the file its lines go to: `find` lines are what it saw, `end` lines count what it reached.
 *   E2E_PREBUILT=1 TAPPER=0:30 TAPPER_OUT=/tmp/tapper.jsonl npx playwright test e2e/tapper.spec.ts --project phone --workers 3 --trace off
 */
const [FROM, TO] = (process.env.TAPPER ?? "0:0").split(":").map(Number) as [number, number];
const STEPS = Number(process.env.TAPPER_STEPS ?? 200);
const OUT = process.env.TAPPER_OUT;
const PATHS = ["/?nolanding", "/", "/shop", "/shop?crates", "/boss", "/boss?mode=raid", "/profile", "/settings", "/friends", "/ladder", "/events", "/handbook", "/town", "/tower", "/colosseum", "/autochess", "/dungeon-tokens", "/1v1", "/lobby/ABCDE", "/profile/nobody-here", "/terms"];
const NAMES = ["", " ", "a", "Robert'); --", "🙂🙂🙂", "ثعلب", "W".repeat(300), "0", "-1", "1e99", "<b>x</b>", "e4"];
/** What a window's own way out says. */
const OUTS = /^(×|✕|✖|x|close|cancel|ok|okay|done|back|not now|no thanks|no|skip.*|got it|later|maybe later|stay.*|keep.*|continue|dismiss.*|close.*|nice!?|great!?)$/i;

/** In the page, before the app: what plays, what changes, and what's on screen. */
function probe() {
  const w = window as any;
  const songs = new Set<{ node: AudioBufferSourceNode; long: number; at: number; end: number }>();
  const to = new WeakMap<AudioNode, Set<AudioNode | AudioParam>>();
  const T: any = (w.__tapper = { sounds: 0, stores: 0, songs, ids: new WeakMap<Element, number>(), next: Math.floor(Math.random() * 1e9) * 1000 });
  const { connect, disconnect } = AudioNode.prototype;
  (AudioNode.prototype as any).connect = function (this: AudioNode, d: any, ...a: any[]) {
    (to.get(this) ?? to.set(this, new Set()).get(this)!).add(d);
    return (connect as any).call(this, d, ...a);
  };
  (AudioNode.prototype as any).disconnect = function (this: AudioNode, ...a: any[]) {
    if (a[0] instanceof AudioNode) to.get(this)?.delete(a[0]);
    else to.delete(this);
    return (disconnect as any).apply(this, a);
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a: any[]) {
    T.sounds++;
    const long = this.buffer?.duration ?? 0;
    if (this.loop || long > 8) {
      const s = { node: this, long, at: a[0] ?? 0, end: Infinity };
      songs.add(s);
      const stop = this.stop;
      this.stop = (when = 0) => ((s.end = when), stop.call(this, when));
      this.addEventListener("ended", () => songs.delete(s));
    }
    return start.apply(this, a as any);
  };
  const osc = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...a: any[]) {
    T.sounds++;
    return osc.apply(this, a as any);
  };
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    T.stores++;
    return set.call(this, k, v);
  };
  /** How loud a node is heard, by the gains between it and the speakers. */
  const heard = (n: AudioNode, depth = 0): number => {
    if (n instanceof AudioDestinationNode) return 1;
    if (depth > 12) return 0;
    const g = n instanceof GainNode ? n.gain.value : 1;
    if (!g) return 0;
    let best = 0;
    for (const d of to.get(n) ?? []) if (d instanceof AudioNode) best = Math.max(best, heard(d, depth + 1));
    return g * best;
  };
  const shown = (e: Element) => {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.right < 1 || r.bottom < 1 || r.left > innerWidth - 1 || r.top > innerHeight - 1) return null;
    if (!(e as any).checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) return null;
    return r;
  };
  const words = (e: Element) => (e.getAttribute("aria-label") || ((e as HTMLInputElement).labels?.[0]?.textContent ?? "").replace(/\s+/g, " ").trim() || (e.textContent ?? "").replace(/\s+/g, " ").trim() || e.getAttribute("title") || e.getAttribute("placeholder") || e.getAttribute("data-testid") || (e.getAttribute("class") ?? "")).slice(0, 60);
  const idOf = (e: Element) => (T.ids.get(e) as number) ?? (T.ids.set(e, T.next), T.next++);
  const windows = () =>
    [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].flatMap((e) => {
      const r = shown(e);
      if (!r) return [];
      const by = e.getAttribute("aria-labelledby");
      const label = e.getAttribute("aria-label") || (by && document.getElementById(by)?.textContent) || e.getAttribute("class") || "?";
      const at = document.elementFromPoint(Math.min(innerWidth - 2, Math.max(1, r.x + r.width / 2)), Math.min(innerHeight - 2, Math.max(1, r.y + r.height / 2)));
      return [{ id: idOf(e), label: label.slice(0, 60), cls: (e.getAttribute("class") ?? "").split(" ")[0]!, top: !!at && (e.contains(at) || at.contains(e)), modal: e.getAttribute("aria-modal") === "true" }];
    });
  T.look = () => {
    const own = [...document.querySelectorAll(".screen, .town-canvas, .town-shop-canvas, .dt-canvas, .ban-screen, .trial-ended")].filter((e) => !e.closest('[role="dialog"]') && shown(e));
    const front = [...(document.querySelector(".fd-root")?.classList ?? [])].filter((c) => c.startsWith("fd-on"));
    const root = document.scrollingElement!;
    const wide = [...document.querySelectorAll("main, .screen, [role=dialog], [class*=scroll], [class*=list]")]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX) && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientWidth > innerWidth * 0.5 && shown(e))
      .map((e) => `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(" ").slice(0, 3).join(".")} ${e.scrollWidth}>${e.clientWidth}`);
    return {
      path: location.pathname,
      screen: [...front, ...own.slice(0, 2).map((e) => (e.getAttribute("class") ?? "").split(/\s+/).slice(0, 4).join("."))].join(" ") || "?",
      head: (document.querySelector("h1")?.textContent ?? "").slice(0, 40),
      windows: windows(),
      wide: root.scrollWidth > root.clientWidth + 1 ? `page ${root.scrollWidth}>${root.clientWidth}` : (wide[0] ?? null),
      blank: !(document.body.innerText ?? "").trim() && ![...document.querySelectorAll("canvas, img, svg, video")].some(shown),
      crash: document.querySelector(".crash")?.textContent?.slice(0, 200) ?? null,
      locked: !!document.querySelector("#rotate-lock") && !!shown(document.querySelector("#rotate-lock")!),
      // (One put on the clock for later, as the town's next pass is, isn't playing yet.)
      songs: [...songs].filter((s) => s.at <= s.node.context.currentTime && s.end > s.node.context.currentTime).map((s) => ({ long: Math.round(s.long * 10) / 10, loop: s.node.loop, heard: Math.round(heard(s.node) * 1000) / 1000 })).filter((s) => s.heard > 0.004),
      steps: history.length,
    };
  };
  /** Buttons a finger can press but no eye can see, and ones in plain sight with something over their middle (not a window's scrim). */
  T.odd = () => {
    const out: string[] = [];
    // (Meant to lie over what's under them: the chat's own menus, a page over a game, the search's bar once the page is scrolled, the list of names found, a loading cover.)
    const OVER = ".gchat-menu, .gchat-pop, .chat-emo, .fd-overlay, .dq-bar, .fp-results, .boss-loading";
    for (const e of document.querySelectorAll('button, a[href], [role="button"], [role="tab"]')) {
      if ((e as any).disabled || e.closest("[inert]")) continue;
      const r = e.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (r.width < 8 || r.height < 8 || x < 1 || y < 1 || x > innerWidth - 1 || y > innerHeight - 1) continue;
      let clipped = false, seen = 1;
      for (let a: Element | null = e; a; a = a.parentElement) {
        const c = getComputedStyle(a);
        seen *= Number(c.opacity);
        if (c.visibility === "hidden" && a === e) clipped = true;
        const b = a.getBoundingClientRect();
        if (a !== e && c.overflow !== "visible" && c.position !== "static" && (x < b.left || x > b.right || y < b.top || y > b.bottom)) clipped = true;
        if (a !== e && /auto|scroll|hidden|clip/.test(c.overflowX + c.overflowY) && (x < b.left || x > b.right || y < b.top || y > b.bottom)) clipped = true;
      }
      if (clipped) continue;
      const at = document.elementFromPoint(x, y);
      const mine = !!at && (e.contains(at) || !!at.closest("label")?.contains(e));
      const name = (q: Element) => `${q.tagName.toLowerCase()}.${(q.getAttribute("class") ?? "").split(/\s+/).slice(0, 2).join(".")}`;
      if (mine && seen < 0.05) out.push(`unseen button|${words(e)} [${name(e)}]`);
      else if (!mine && at && seen > 0.5 && !at.contains(e) && !at.closest(OVER) && getComputedStyle(e).pointerEvents !== "none") out.push(`covered button|${words(e)} [${name(e)}] under ${name(at)}`);
    }
    return out;
  };
  /** What a finger could tap now: its middle is its own. */
  T.taps = () =>
    [...document.querySelectorAll('button, a[href], [role="button"], [role="tab"], [role="switch"], [role="radio"], [role="menuitem"], [role="option"], input, select, textarea, summary')].flatMap((e) => {
      const r = shown(e);
      if (!r) return [];
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (x < 1 || y < 1 || x > innerWidth - 1 || y > innerHeight - 1) return [];
      const at = document.elementFromPoint(x, y);
      if (!at || !(e.contains(at) || at.closest("label")?.contains(e))) return [];
      const off = (e as any).disabled || e.getAttribute("aria-disabled") === "true";
      const field = e.matches("textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit])");
      const on = e.matches('[aria-selected="true"], [aria-pressed="true"], [aria-checked="true"], [aria-current]:not([aria-current="false"]), .on, .active, .selected, .picked') || (e as any).checked;
      return [{ x, y, w: r.width, h: r.height, name: words(e), cls: (e.getAttribute("class") ?? "").split(/\s+/)[0]!, tag: e.tagName.toLowerCase(), off: !!off, field, on: !!on, href: e.getAttribute("href"), win: idOf(e.closest('[role="dialog"], [role="alertdialog"]') ?? document.body) }];
    });
  /** Every kind of change since the last call, but what was changing by itself already. */
  let now = new Set<string>();
  addEventListener("DOMContentLoaded", () =>
    new MutationObserver((ms) => {
      for (const m of ms) {
        const e = m.target instanceof Element ? m.target : m.target.parentElement;
        now.add(`${m.type[0]}${m.attributeName ?? ""}:${e?.tagName}.${(e?.getAttribute("class") ?? "").split(" ")[0]}`);
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }),
  );
  let scrolls = 0;
  addEventListener("scroll", () => scrolls++, true);
  T.changed = () => {
    const c = { changes: [...now], sounds: T.sounds, stores: T.stores, scrolls, focus: document.activeElement ? idOf(document.activeElement) : 0 };
    now = new Set();
    return c;
  };
}

type Look = { path: string; screen: string; head: string; windows: { id: number; label: string; cls: string; top: boolean; modal: boolean }[]; wide: string | null; blank: boolean; crash: string | null; locked: boolean; songs: { long: number; loop: boolean; heard: number }[]; steps: number };
type Tap = { x: number; y: number; w: number; h: number; name: string; cls: string; tag: string; off: boolean; field: boolean; on: boolean; href: string | null; win: number };
type Changed = { changes: string[]; sounds: number; stores: number; scrolls: number; focus: number };

/** How often this worker has tapped each button, so the rare ones get their turn. */
const tapped = new Map<string, number>();

async function run(page: Page, n: number, newcomer: boolean) {
  test.setTimeout(STEPS * 6000 + 120_000);
  const g = mulberry32(n * 6007 + (newcomer ? 77 : 5));
  const chance = (p: number) => g() < p;
  const int = (a: number, b: number) => a + Math.floor(g() * (b - a + 1));
  const pick = <T,>(from: readonly T[]) => from[int(0, from.length - 1)]!;
  const phone = test.info().project.name === "phone";
  const mine = SIZES.filter((s) => s.mobile === phone);
  let size = mine[n % mine.length]!;
  const signedIn = n % 3 !== 0;
  const trail: string[] = [];
  const finds = new Map<string, number>();
  const screens = new Map<string, number>();
  const buttons = new Map<string, { tries: number; dead: number }>();
  const ways = new Map<string, number>();
  const line = (o: object) => OUT && appendFileSync(OUT, JSON.stringify({ n, project: test.info().project.name, newcomer, size: size.name, signedIn, ...o }) + "\n");
  let last: Look | null = null;
  const find = async (kind: string, what: string, more: object = {}) => {
    const key = `${kind}: ${what}`;
    const c = (finds.get(key) ?? 0) + 1;
    finds.set(key, c);
    if (c > 2) return;
    line({ find: kind, what, at: last && `${last.path} ${last.screen}`, step: trail.length, trail: trail.slice(-8), ...more });
    if (c === 1 && OUT) await page.screenshot({ path: `${OUT}.${test.info().project.name}-${newcomer ? "new" : ""}${n}-${trail.length}-${kind.replace(/\W+/g, "-")}.png`, timeout: 8000 }).catch(() => undefined);
  };
  const late: Promise<void>[] = [];
  const say = (kind: string, what: string) => void late.push(find(kind, what));
  page.on("pageerror", (e) => say("error", (e.stack ?? e.message).split("\n").slice(0, 5).join(" < ")));
  page.on("crash", () => say("error", "the page crashed"));
  page.on("console", (m) => m.type() === "error" && !/ERR_FAILED|ERR_BLOCKED|status of 4\d\d/.test(m.text()) && say("console", m.text().slice(0, 300)));
  page.on("response", (r) => r.status() >= 500 && say("server", `${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`));
  let asked = 0;
  page.on("request", (r) => void (/\/api\//.test(r.url()) && !/\/(live|online|beat|ping)/.test(r.url()) && asked++));
  let opened = 0;
  page.on("dialog", (d) => (opened++, void d.accept().catch(() => undefined)));
  page.on("popup", (p) => (opened++, void p.close().catch(() => undefined)));
  page.on("download", () => void opened++);
  // (Nothing leaves this machine.)
  await page.context().route((u) => !/^(localhost|127\.0\.0\.1)$/.test(u.hostname) && /^https?:$/.test(u.protocol), (r) => r.abort());
  await page.addInitScript(probe);
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize(size);

  const wait = (ms: number) => page.waitForTimeout(ms);
  const look = async (): Promise<Look | null> => {
    for (let i = 0; i < 20; i++) {
      const l = await page.evaluate(() => (window as any).__tapper?.look() ?? null).catch(() => null);
      if (l) return l;
      await wait(250);
    }
    return null;
  };
  const taps = () => page.evaluate(() => (window as any).__tapper.taps()).catch(() => []) as Promise<Tap[]>;
  const changed = () => page.evaluate(() => (window as any).__tapper.changed()).catch(() => null) as Promise<Changed | null>;
  const tapAt = (x: number, y: number) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const where = (l: Look | null) => (l ? `${l.path.replace(/\/(1v1|lobby|squads|profile)\/.*/, "/$1/…")} ${l.screen}` : "?");
  const go = async (to: string) => {
    trail.push(`open ${to}`);
    await page.goto(to, { waitUntil: "domcontentloaded" }).catch(() => undefined);
    await wait(1500);
  };
  const start = () => (process.env.TAPPER_AT ? process.env.TAPPER_AT : chance(0.12) ? `/?scene=${pick(SCENES.filter((s) => s.view)).id}` : chance(0.15) ? `/boss?boss=${pick(BOSS_ROSTER).id}` : pick(PATHS));

  await go("/?nolanding");
  if (signedIn) {
    await asSignedIn(page, "tapper");
    if (!newcomer) {
      await giveCrates(page, "winter-1", 3).catch(() => undefined);
      await setCoins(page, 5000).catch(() => undefined);
    }
  }
  await go(process.env.TAPPER_AT ?? PATHS[Math.floor(n / 3) % PATHS.length]!);

  /** Presses one button and says whether anything came of it. */
  const press = async (t: Tap, l: Look | null) => {
    const key = `${where(l)} · ${t.name} [${t.tag}.${t.cls}]`;
    tapped.set(`${t.name}|${t.cls}`, (tapped.get(`${t.name}|${t.cls}`) ?? 0) + 1);
    trail.push(`tap "${t.name}"${t.off ? " (off)" : ""}`);
    await changed();
    await wait(250);
    const before = await changed();
    const [reqs, wins, url] = [asked, opened, page.url()];
    await tapAt(t.x, t.y);
    await wait(500);
    let after = await changed();
    const answered = () =>
      !before || !after || asked !== reqs || opened !== wins || page.url() !== url || after.focus !== before.focus || after.scrolls !== before.scrolls || after.stores !== before.stores || after.changes.some((c) => !before.changes.includes(c));
    let ok = answered();
    if (!ok && !t.off && !t.on) (await wait(1200), (after = await changed()), (ok = answered()));
    // (A scene's screen is drawn with buttons that do nothing: scenes.ts.)
    if (t.off || t.on || t.field || /[?&]scene=/.test(url)) return;
    const b = buttons.get(key) ?? { tries: 0, dead: 0 };
    b.tries++;
    if (!ok) b.dead++;
    buttons.set(key, b);
    if (!ok) await find("dead button", key, { x: Math.round(t.x), y: Math.round(t.y), sound: after!.sounds !== before!.sounds });
  };

  /** Closes the window on top each way it should close; says so when none does. */
  const close = async (l: Look) => {
    const win = l.windows.filter((x) => x.top).at(-1);
    if (!win) return;
    const open = async () => !!(await look())?.windows.some((x) => x.id === win.id);
    const order = [["escape", "button", "back"], ["button", "escape", "back"], ["back", "button", "escape"]][int(0, 2)]!;
    for (const way of [...order, "wait", ...order]) {
      trail.push(`close "${win.label}" by ${way}`);
      if (way === "wait") await wait(6000);
      else if (way === "escape") await page.keyboard.press("Escape");
      else if (way === "back") await page.goBack({ timeout: 1500, waitUntil: "commit" }).catch(() => undefined);
      else {
        const t = (await taps()).filter((x) => !x.off && OUTS.test(x.name.trim()));
        const own = t.filter((x) => x.win === win.id);
        const b = own.at(-1) ?? t.at(-1);
        if (!b) {
          ways.set(`${win.label} [${win.cls}] button: none`, (ways.get(`${win.label} [${win.cls}] button: none`) ?? 0) + 1);
          continue;
        }
        await tapAt(b.x, b.y);
      }
      await wait(900);
      const still = await open();
      const k = `${win.label} [${win.cls}] ${way}: ${still ? "stays" : "closes"}`;
      ways.set(k, (ways.get(k) ?? 0) + 1);
      if (!still) return;
    }
    await find("window won't close", `${win.label} [${win.cls}]`);
    await go(start());
  };

  let oddBefore: string[] = [];
  let same = 0;
  let duo = 0;
  let wasWide = 0;
  let wasBlank = 0;
  const over = new Map<number, string>();
  for (let step = 0; step < STEPS; step++) {
    if (!/^http:\/\/localhost/.test(page.url())) await go(start());
    const l = await look();
    if (!l) {
      await find("no answer", "the page gave nothing back for 5 s");
      await go(start());
      continue;
    }
    // ---- What's wrong with what's on screen ----
    const at = where(l);
    screens.set(at, (screens.get(at) ?? 0) + 1);
    const prev = last;
    last = l;
    same = prev && where(prev) === at ? same + 1 : 0;
    if (l.crash) await find("crash page", l.crash);
    wasBlank = l.blank ? wasBlank + 1 : 0;
    if (l.blank && wasBlank < 5) {
      await wait(1000);
      step--;
      continue;
    }
    if (l.blank) await find("blank", at);
    wasWide = l.wide && prev?.wide ? wasWide + 1 : 0;
    if (l.wide && wasWide >= 1) await find("scrolls sideways", `${at}: ${l.wide}`);
    duo = l.songs.length > 1 ? duo + 1 : 0;
    if (duo > 6) await find("two songs", `${at}: ${l.songs.map((s) => `${s.long}s${s.loop ? " loop" : ""}`).sort().join(" + ")}`, { songs: l.songs });
    const base = l.screen;
    for (const x of l.windows) {
      const first = over.get(x.id);
      if (first === undefined) over.set(x.id, `${l.path}|${base}`);
      else if (x.top && first !== `${l.path}|${base}`) await find("window over another screen", `${x.label} [${x.cls}]: ${first} → ${l.path}|${base}`);
    }
    if (l.locked) {
      size = pick(mine);
      await page.setViewportSize(size);
      await wait(300);
      continue;
    }
    // (Twice in a row, so nothing on its way in or out counts.)
    const odd = l.windows.length ? [] : ((await page.evaluate(() => (window as any).__tapper.odd()).catch(() => [])) as string[]);
    for (const o of odd) if (oddBefore.includes(o)) await find(o.split("|")[0]!, `${at}: ${o.split("|")[1]}`);
    oddBefore = odd;
    // ---- What it does next ----
    const all = await taps();
    const r = g();
    if (same > 40) await go(start());
    else if (l.windows.some((x) => x.top) && chance(0.22)) await close(l);
    else if (r < 0.03) await go(start());
    else if (r < 0.05) {
      trail.push("reload");
      await page.reload({ waitUntil: "domcontentloaded" }).catch(() => undefined);
      await wait(2500);
      const b = await look();
      if (b && !l.windows.length && !b.windows.length && where(b) !== at) await find("reload shows another screen", `${at} → ${where(b)}`);
    } else if (r < 0.11) {
      const twice = chance(0.35);
      trail.push(twice ? "back, twice quickly" : "back");
      // (The second before the first is drawn: whichever window or page it reaches must take it whole.)
      if (twice) await page.evaluate(() => history.back()).catch(() => undefined);
      await page.goBack({ timeout: 1500, waitUntil: "commit" }).catch(() => undefined);
      await wait(500);
    } else if (r < 0.13) {
      const twice = chance(0.35);
      trail.push(twice ? "escape, twice quickly" : "escape");
      await page.keyboard.press("Escape");
      if (twice) await page.keyboard.press("Escape");
    } else if (r < 0.16) {
      const s = pick(mine);
      const across = phone && chance(0.4);
      trail.push(`size ${s.name}${across ? ", turned and back" : ""}`);
      if (across) (await page.setViewportSize({ width: s.height, height: s.width }), await wait(600));
      size = s;
      await page.setViewportSize(s);
      await wait(400);
    } else if (r < 0.2) {
      const [x, y] = [int(5, size.width - 5), int(5, size.height - 5)];
      trail.push(`tap at ${x},${y}`);
      await tapAt(x, y);
    } else if (r < 0.26) {
      const [x, y, u, v] = [int(5, size.width - 5), int(5, size.height - 5), int(5, size.width - 5), int(5, size.height - 5)];
      trail.push(`drag ${x},${y} to ${u},${v}`);
      const steps = int(3, 10);
      const p = (i: number) => ({ x: x + ((u - x) * i) / steps, y: y + ((v - y) * i) / steps });
      if (phone) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p(0)] }).catch(() => undefined);
        for (let i = 1; i <= steps; i++) (await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p(i)] }).catch(() => undefined), await wait(16));
        await cdp.send("Input.dispatchTouchEvent", { type: chance(0.2) ? "touchCancel" : "touchEnd", touchPoints: [] }).catch(() => undefined);
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(u, v, { steps });
        await page.mouse.up();
      }
    } else if (r < 0.34 && all.some((t) => t.field && !t.off)) {
      const f = pick(all.filter((t) => t.field && !t.off));
      const text = pick(NAMES);
      trail.push(`type ${JSON.stringify(text.slice(0, 20))} in "${f.name}"`);
      await tapAt(f.x, f.y);
      await page.keyboard.insertText(text);
      if (chance(0.5)) await page.keyboard.press("Enter");
    } else if (!all.length) {
      const [x, y] = [int(5, size.width - 5), int(5, size.height - 5)];
      trail.push(`tap at ${x},${y}`);
      await tapAt(x, y);
    } else {
      // (The rarely tapped first; one that's off now and then, to see that it stays off.)
      const weigh = all.map((t) => (t.off ? 0.05 : 1) / (1 + (tapped.get(`${t.name}|${t.cls}`) ?? 0)));
      const one = () => {
        let left = g() * weigh.reduce((a, b) => a + b, 0);
        return all.find((_, i) => (left -= weigh[i]!) <= 0) ?? all.at(-1)!;
      };
      if (r < 0.46) {
        const [a, b] = [one(), chance(0.5) ? null : one()];
        const second = b ?? a;
        trail.push(`quick "${a.name}" then "${second.name}"`);
        await tapAt(a.x, a.y);
        await wait(int(0, 180));
        await tapAt(second.x, second.y);
      } else await press(one(), l);
    }
    await wait(int(80, 500));
  }
  await Promise.all(late);
  line({ end: true, steps: trail.length, finds: [...finds], screens: [...screens], buttons: [...buttons], ways: [...ways], trail });
}

for (let n = FROM; n < TO; n++) test(`run ${n}: tapped at random`, async ({ page }) => run(page, n, false));
test.describe("a new player's", () => {
  test.use({ tutorialSeen: false, tutorialsTaken: false, questsSeen: false, newPlayer: true, firstDifficulty: true });
  for (let n = FROM; n < TO; n += 3) test(`run ${n}: tapped at random`, async ({ page }) => run(page, n, true));
});
