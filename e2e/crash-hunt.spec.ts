import { appendFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { BOSS_ROSTER, adminFirst, isPlayable, mulberry32, unlockReady } from "@chessroyale/core";
import { asAdmin, openSoloBoss, test } from "./helpers.ts";

/**
 * The crash hunt through the real screens (Dec 23, notes/briefs/crash-hunt.md): a boss battle played by a monkey made from its number
 * alone: moves at random, his ultimate brought by the admins' trigger, the God King's move and Strike, taps on the board at any moment,
 * and a reload at any moment, a power's included. The page never throws or goes blank, and on your move the screen holds just what the
 * same battle's screen holds after a reload: anything more is left over from a power that has ended.
 * `SCREEN_HUNT=from:to` which battles (none by default, so none in CI: about 2 minutes each), `HUNT_OUT` a file of what each did.
 */
const [FROM, TO] = (process.env.SCREEN_HUNT ?? "0:0").split(":").map(Number) as [number, number];
const BOSSES = BOSS_ROSTER.filter((b) => (adminFirst(b) && !b.adminOnly) || isPlayable(b) || unlockReady(b));
/** The page's time runs this many times faster: its clocks and timers, and the animations (the engines keep their own). */
const FAST = Number(process.env.HUNT_FAST ?? 3);

/** In the page, before the app: its time sped up. */
function speedUp(k: number) {
  const w = window as any;
  const now = Date.now.bind(Date), t0 = now(), perf = performance.now.bind(performance), p0 = perf();
  // (Later pages go on from where this one's clock had come to.)
  const ahead = Math.max(0, Number(sessionStorage.getItem("hunt.clock") ?? 0) - t0);
  const D = Date;
  const fast = () => Math.floor(t0 + ahead + (now() - t0) * k);
  w.Date = class extends D {
    constructor(...a: any[]) {
      if (a.length) super(...(a as [number]));
      else super(fast());
    }
    static now() {
      return fast();
    }
  };
  setInterval(() => sessionStorage.setItem("hunt.clock", String(fast())), 100);
  performance.now = () => p0 + (perf() - p0) * k;
  const st = w.setTimeout.bind(w), si = w.setInterval.bind(w), raf = w.requestAnimationFrame.bind(w);
  w.setTimeout = (f: any, ms = 0, ...a: any[]) => st(f, ms / k, ...a);
  w.setInterval = (f: any, ms = 0, ...a: any[]) => si(f, ms / k, ...a);
  w.requestAnimationFrame = (f: any) => raf(() => f(performance.now()));
}

/** A position's pieces, counted as `look` counts the drawn ones. */
const piecesOf = (fen: string) => {
  const n: Record<string, number> = {};
  for (const c of fen.split(" ")[0]!.replace(/[^a-z]/gi, "")) n[c] = (n[c] ?? 0) + 1;
  return { pieces: Object.entries(n).sort().map(([k, v]) => k + v).join(""), count: Object.values(n).reduce((x, y) => x + y, 0) };
};

/** What the page's battle is at, and what its screen holds (each element's tag and classes, the pieces' and squares' own left out). */
const look = (page: Page) =>
  page.evaluate(() => {
    const m = (window as any).match;
    const p = m?.phase;
    const root = document.querySelector("#app") ?? document.body;
    const screen = document.querySelector(".screen.game, .boss-screen");
    // (Speech comes and goes on its own; the board's pieces are counted against its position below.)
    const own = [...(screen?.querySelectorAll("*") ?? [])].filter((e) => !e.closest(".gk-bubble, .bc-bubble, .hb-board piece, .hb-board square"));
    const drawn: Record<string, number> = {};
    for (const e of screen?.querySelectorAll(".hb-board piece:not(.fading):not(.ghost)") ?? []) {
      const c = ["pawn", "knight", "bishop", "rook", "queen", "king"].findIndex((x) => e.classList.contains(x));
      const k = "pnbrqk"[c]!;
      const x = e.classList.contains("white") ? k.toUpperCase() : k;
      drawn[x] = (drawn[x] ?? 0) + 1;
    }
    const parts = own.map((e) => `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(/\s+/).filter((c) => c && c !== "hb-jump").sort().join(".")}`);
    return {
      kind: (p?.kind ?? "none") as string,
      fen: (p?.board?.fen ?? null) as string | null,
      into: p?.kind === "play" ? Date.now() - p.startsAt : 0,
      ply: (m?.moves?.length ?? 0) as number,
      events: ((m?.boss?.powers?.events ?? []) as { kind: string }[]).map((e) => e.kind),
      drawn: root.querySelectorAll("*").length,
      pieces: Object.entries(drawn).sort().map(([k, v]) => k + v).join(""),
      count: Object.values(drawn).reduce((x, y) => x + y, 0),
      screen: !!screen,
      parts,
      // (A board new to this page plays its moves through first: the dock says so. The God King's strike has its own banner.)
      busy: /[Rr]eplaying/.test(screen?.textContent ?? "") || !!screen?.querySelector(".fight-banner"),
    };
  });
type Look = Awaited<ReturnType<typeof look>>;

for (let n = FROM; n < TO; n++) {
  test(`battle ${n}: played at random, nothing thrown, blank or left over @phone-only`, async ({ page }) => {
    test.setTimeout(8 * 60_000);
    const g = mulberry32(n * 7919 + 13);
    const chance = (p: number) => g() < p;
    const int = (a: number, b: number) => a + Math.floor(g() * (b - a + 1));
    const boss = BOSSES[n % BOSSES.length]!;
    const log: string[] = [];
    const bad: string[] = [];
    const extra: Record<string, number> = {};
    const kinds: Record<string, number> = {};
    let compares = 0;
    page.on("pageerror", (e) => bad.push(`threw: ${e.stack?.split("\n").slice(0, 6).join(" < ") ?? e.message}`));
    await asAdmin(page);
    await page.addInitScript(speedUp, FAST);
    const cdp = await page.context().newCDPSession(page);
    const animations = async () => {
      await cdp.send("Animation.enable");
      await cdp.send("Animation.setPlaybackRate", { playbackRate: FAST });
    };
    await page.goto(`/?debug&brain=stockfish&boss=${boss.id}${boss.unlock ? "&wip=1" : ""}`);
    await animations();
    await openSoloBoss(page);
    await page.getByRole("main").getByRole("button", { name: "START" }).click();
    await expect.poll(async () => (await look(page)).kind, { timeout: 90_000 }).toBe("play");

    // (Smudgy's camouflage draws a piece as another on purpose: his board is held to how many pieces it has.)
    const held = (s: Look) => (boss.id === "smudgy" ? s.count === piecesOf(s.fen ?? "").count : s.pieces === piecesOf(s.fen ?? "").pieces);
    /** Your move with the board caught up and nothing playing, looked at a few times over 2 s: what comes and goes isn't left over. */
    const settled = async (fen?: string): Promise<Look[] | null> => {
      const from = Date.now();
      let seen: Look[] = [];
      while (Date.now() - from < 20_000 && seen.length < 8) {
        const s = await look(page);
        if (s.kind !== "play" || (fen && s.fen !== fen)) return null;
        seen = held(s) && !s.busy ? [...seen, s] : [];
        await page.waitForTimeout(250);
      }
      if (seen.length) return seen;
      const s = await look(page);
      bad.push(`never settled on your move: drawn ${s.pieces} for ${piecesOf(s.fen ?? "").pieces} (${s.events.join(",")})${s.busy ? ", still playing something" : ""}`);
      return null;
    };
    const reload = async (why: string, before?: Look[]) => {
      log.push(`reload ${why}`);
      await page.reload();
      await animations();
      await page.getByTestId("game-in-progress").getByRole("button", { name: "Resume" }).click({ timeout: 60_000 });
      await expect.poll(async () => (await look(page)).kind, { timeout: 60_000 }).not.toBe("none");
      if (!before) return;
      await expect.poll(async () => ((s) => s.kind === "play" && s.into > 2500 && !s.busy)(await look(page)), { timeout: 60_000 }).toBe(true);
      const after = await settled();
      if (!after) return;
      compares++;
      if (after[0]!.fen !== before[0]!.fen) return void bad.push(`the reload's board differs: ${before[0]!.fen} then ${after[0]!.fen}`);
      const counts = (seen: Look[]) => seen.map((s) => s.parts.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>()));
      const [a, b] = [counts(before), counts(after)];
      for (const k of new Set([...a, ...b].flatMap((m) => [...m.keys()]))) {
        const [x, y] = [a, b].map((ms) => ms.map((m) => m.get(k) ?? 0)) as [number[], number[]];
        const d = Math.min(...x) > Math.max(...y) ? Math.min(...x) - Math.max(...y) : Math.max(...x) < Math.min(...y) ? Math.max(...x) - Math.min(...y) : 0;
        if (d) extra[`${d > 0 ? "+" : ""}${d} ${k}`] = (extra[`${d > 0 ? "+" : ""}${d} ${k}`] ?? 0) + 1;
      }
    };

    const end = Date.now() + 100_000;
    let reloads = 0;
    // (A battle picked up again in the middle of a boss's search says "Connecting…" until it's in: blank is what lasts past 5 s.)
    let blank = { since: 0, told: false, most: 0, at: "" };
    let still = { key: "", since: Date.now() };
    let acted = "";
    let actedAt = 0;
    let compared = 0;
    while (Date.now() < end && bad.length < 3) {
      const s = await look(page).catch(() => null);
      if (!s) continue;
      for (const k of s.events) kinds[k] = (kinds[k] ?? 0) + 1;
      if (s.kind === "results") break;
      const key = `${s.kind}:${s.ply}:${s.fen}`;
      if (key !== still.key) (still = { key, since: Date.now() }), log.push(key);
      if (Date.now() - still.since > 45_000) {
        bad.push(`nothing moves for 45 s: ${key}`);
        break;
      }
      if (s.drawn >= 20 && (s.screen || !["play", "boss"].includes(s.kind))) blank = { ...blank, since: 0, told: false };
      else {
        blank.since ||= Date.now();
        const ms = Date.now() - blank.since;
        if (ms > blank.most) blank = { ...blank, most: ms, at: key };
        if (ms > 5000 && !blank.told) {
          blank.told = true;
          if (process.env.HUNT_SHOTS) await page.screenshot({ path: `${process.env.HUNT_SHOTS}/blank-${n}.png` });
          bad.push(`blank for 5 s: ${s.drawn} elements, ${key}`);
        }
      }
      // A reload at any moment: a power's, his thinking, your move's scoring.
      if (s.ply > 1 && reloads < 6 && chance(s.kind === "boss" ? 0.012 : 0.004)) {
        reloads++;
        await reload(`in ${s.kind} (${s.events.join(",")})`);
        continue;
      }
      if (chance(0.05)) {
        const box = await page.locator(".hb-board").first().boundingBox({ timeout: 500 }).catch(() => null);
        if (box) await page.mouse.click(box.x + box.width * g(), box.y + box.height * g());
      }
      if (s.kind === "play" && s.into > 300 && (acted !== key || Date.now() - actedAt > 4000)) {
        // (Settled on your move: every few turns, the screen against a fresh one's.)
        if (s.ply > 1 && compared < 5 && chance(0.25)) {
          compared++;
          if (process.env.HUNT_PLANT) await page.evaluate(() => document.querySelector(".hb-container")!.append(Object.assign(document.createElement("i"), { className: "planted" })));
          const before = await settled(s.fen ?? undefined);
          if (before) {
            expect(before[0]!.parts.length, "the screen's parts are read").toBeGreaterThan(20);
            await reload("on your move", before);
            continue;
          }
        }
        acted = key;
        actedAt = Date.now();
        const did = await page.evaluate(
          ([a, b, c]) => {
            const m = (window as any).match;
            if (m.phase.kind !== "play") return "late";
            if (a! < 0.4) m.triggerUltimate();
            if (b! < 0.12) return m.callKing(b! < 0.06), "king";
            const all: string[] = m.runner.crowdAllowed() ?? m.runner.legal?.() ?? [];
            const list = all.length ? all : null;
            if (list) m.submit(list[Math.floor(c! * list.length)]);
            return list ? "" : "no list";
          },
          [g(), g(), g()],
        );
        if (did === "no list") {
          const { Chess } = await import("chess.js");
          const moves = new Chess(s.fen!).moves({ verbose: true });
          const mv = moves[int(0, moves.length - 1)];
          if (mv) await page.evaluate((x) => (window as any).match.phase.kind === "play" && (window as any).match.submit(x), mv.lan);
        }
        if (did === "king") acted = "";
      }
      await page.waitForTimeout(int(30, 120));
    }
    const last = await look(page).catch(() => null);
    if (process.env.HUNT_OUT) appendFileSync(process.env.HUNT_OUT, `${JSON.stringify({ n, boss: boss.id, ply: last?.ply, kind: last?.kind, reloads, compared, compares, blank: [blank.most, blank.at], parts: last?.parts.length, kinds, extra, bad, log: log.slice(-12) })}\n`);
    expect(bad, log.slice(-8).join("\n")).toEqual([]);
  });
}
