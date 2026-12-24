import { appendFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { BOSS_ROSTER, CRYSTAL_BALL, KING_ITEMS, TOWER_ITEM_IDS, adminFirst, isPlayable, mulberry32, unlockReady } from "@chessroyale/core";
import { asAdmin, localSql, openSoloBoss, tapInTown, test } from "./helpers.ts";

/**
 * The crash hunt through the real screens (Dec 23, notes/briefs/crash-hunt.md): a boss battle played by a monkey made from its number
 * alone: moves at random, his ultimate brought by the admins' trigger, the God King's move and Strike, taps on the board at any moment,
 * and a reload at any moment, a power's included. The page never throws or goes blank, and on your move the screen holds just what the
 * same battle's screen holds after a reload: anything more is left over from a power that has ended.
 * `SCREEN_KIND=land`: a win, a loss or a draw on the move his power comes with, and the God King's save too, then the next battle from its
 * result. `SCREEN_KIND=two`: two bosses at once, both boards played at random, their powers on.
 * `SCREEN_KIND=items`: a Battle Tower floor of one to three bosses with three of the seal's items carried in, used at random (the Dice Block too).
 * `SCREEN_HUNT=from:to` which battles (none by default, so none in CI: about 2 minutes each), `HUNT_OUT` a file of what each did.
 */
const [FROM, TO] = (process.env.SCREEN_HUNT ?? "0:0").split(":").map(Number) as [number, number];
const KIND = (process.env.SCREEN_KIND ?? "one") as "one" | "land" | "two" | "items";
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

/** Into a tower floor against `bosses` with `items` in your hands: the run and the items put in the local database, then the clerk's Continue. */
async function toFloor(page: Page, bosses: string[], items: string[], early: boolean) {
  await page.goto(`/town?debug&brain=stockfish&sky=day${early ? "&item=1" : ""}`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  const uid = await page.evaluate(async () => {
    await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    return (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string;
  });
  const floors = Array.from({ length: 6 }, (_, i) => (i === 5 ? bosses : ["moo"]));
  await localSql(page, "UPDATE tower_runs SET floor = 6, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors, deck: [], decks: 1 }), uid);
  for (const item of items) await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, ?, 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid, item);
  const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const box = await room.boundingBox();
    await page.mouse.click(box!.x + xy.x, box!.y + xy.y);
    await expect(clerk).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 40_000 });
  await clerk.getByRole("button", { name: "Continue: floor 6" }).click();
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
      stand: p?.mine?.lastStand ? `${m.boss?.crowdMoves} ${p.mine.lastStand.move}` : null,
      // (A board new to this page plays its moves through first: the dock says so. The God King's strike has its own banner.)
      busy: /[Rr]eplaying/.test(screen?.textContent ?? "") || !!screen?.querySelector(".fight-banner"),
    };
  });
type Look = Awaited<ReturnType<typeof look>>;

for (let n = FROM; n < TO && KIND !== "two"; n++) {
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
    let ended = 0;
    let saves = 0;
    let saved: unknown = null;
    page.on("pageerror", (e) => bad.push(`threw: ${e.stack?.split("\n").slice(0, 6).join(" < ") ?? e.message}`));
    await asAdmin(page);
    await page.addInitScript(speedUp, FAST);
    const cdp = await page.context().newCDPSession(page);
    const animations = async () => {
      await cdp.send("Animation.enable");
      await cdp.send("Animation.setPlaybackRate", { playbackRate: FAST });
    };
    const deal = <T,>(from: readonly T[], k: number) => {
      const left = [...from];
      return Array.from({ length: k }, () => left.splice(int(0, left.length - 1), 1)[0]!);
    };
    const floor = KIND === "items" ? [boss.id, ...deal(BOSSES.filter((b) => b.id !== boss.id && isPlayable(b)), int(0, 2)).map((b) => b.id)] : [];
    const items = KIND === "items" ? deal(TOWER_ITEM_IDS.filter((i) => i !== "extra-life"), 3) : [];
    const used: string[] = [];
    if (KIND === "items") await toFloor(page, floor, items, chance(0.4));
    else {
      await page.goto(`/?debug&brain=stockfish&boss=${boss.id}${boss.unlock ? "&wip=1" : ""}`);
      await animations();
      await openSoloBoss(page);
      await page.getByRole("main").getByRole("button", { name: "START" }).click();
    }
    await expect.poll(async () => (await look(page)).kind, { timeout: 90_000 }).toBe("play");

    // (Smudgy's camouflage draws a piece as another on purpose: his board is held to how many pieces it has.)
    const held = (s: Look) => (boss.id === "smudgy" || floor.includes("smudgy") ? s.count === piecesOf(s.fen ?? "").count : s.pieces === piecesOf(s.fen ?? "").pieces);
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
      if (KIND !== "items") await page.getByTestId("game-in-progress").getByRole("button", { name: "Resume" }).click({ timeout: 60_000 });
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
      if (s.stand && s.stand !== saved) saves++;
      saved = s.stand;
      if (s.kind === "results") {
        if (KIND !== "land") break;
        // (His result, with a power maybe still on as it came: the whole screen, nothing of the battle's banners over it, and on to the next.)
        ended++;
        log.push(`over ${s.events.join(",")}`);
        await page.getByRole("button", { name: "Play again" }).click({ timeout: 30_000 }).catch((e: Error) => bad.push(`the result has no Play again: ${e.message.split("\n")[0]}`));
        if (bad.length) break;
        const on = await expect.poll(async () => (await look(page)).kind, { timeout: 60_000 }).toBe("play").then(() => true, () => false);
        if (!on) bad.push(`the next battle never began: ${(await look(page)).kind}`);
        acted = "";
        continue;
      }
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
        const item = items.length && chance(0.35) ? items[int(0, items.length - 1)]! : "";
        if (item === "dice-block" || item === CRYSTAL_BALL || (KING_ITEMS as readonly string[]).includes(item) || item === "cleanse") {
          await page.evaluate((id) => (id === "dice-block" ? (window as any).match.rollDice() : (window as any).match.useItem(id)), item);
          if (!used.includes(item)) used.push(item), log.push(`item ${item}`);
          // (Sometimes a move at once, before what it does has shown; sometimes once it has.)
          if (chance(0.5)) await page.waitForTimeout(int(50, 2500)), (acted = "");
          if (acted === "") continue;
        }
        const did = await page.evaluate(
          ([a, b, c, d]) => {
            const m = (window as any).match;
            if (m.phase.kind !== "play") return "late";
            if (a! < 0.4) m.triggerUltimate();
            // (The God King's save on this move, whatever it is: a battle opened with ?laststand=1 isn't kept for the reloads.)
            if (d! > 0.7 && d! < 1) m.runner.forceLastStand = true;
            if (d! < 0.06) m.forceEnd(d! < 0.02 ? "crowd" : d! < 0.04 ? "boss" : "draw");
            if (b! < 0.12) return m.callKing(b! < 0.06), "king";
            const all: string[] = m.runner.crowdAllowed() ?? m.runner.legal?.() ?? [];
            const list = all.length ? all : null;
            if (list) m.submit(list[Math.floor(c! * list.length)]);
            return list ? "" : "no list";
          },
          [g(), g(), g(), KIND === "land" ? g() : 1],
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
    if (process.env.HUNT_OUT) appendFileSync(process.env.HUNT_OUT, `${JSON.stringify({ n, boss: boss.id, ply: last?.ply, kind: last?.kind, reloads, compared, compares, ended, saves, floor: floor.join("+"), items: items.join("+"), used, blank: [blank.most, blank.at], parts: last?.parts.length, kinds, extra, bad, log: log.slice(-12) })}\n`);
    expect(bad, log.slice(-8).join("\n")).toEqual([]);
  });
}

/** Two boards at once: what each is at, and whether the page still shows them. */
const lookTwo = (page: Page) =>
  page.evaluate(() => {
    const tb = (window as any).twoBoards;
    return {
      round: (tb?.round ?? 0) as number,
      over: !!tb?.result,
      drawn: document.querySelectorAll("#app *").length,
      panes: document.querySelectorAll(".tb-pane .hb-board").length,
      boards: ((tb?.boards ?? []) as any[]).map((b, i) => {
        const v = b.view;
        const of: Record<string, number> = {};
        for (const e of document.querySelectorAll(".tb-pane")[i]?.querySelectorAll(".hb-board piece:not(.fading):not(.ghost)") ?? []) {
          const x = ["pawn", "knight", "bishop", "rook", "queen", "king"].findIndex((c) => e.classList.contains(c));
          const k = e.classList.contains("white") ? "PNBRQK"[x]! : "pnbrqk"[x]!;
          of[k] = (of[k] ?? 0) + 1;
        }
        return { kind: b.phase.kind as string, fen: (v.phase?.board?.fen ?? null) as string | null, waiting: tb.waiting(i) as boolean, ply: (v.moves?.length ?? 0) as number, boss: v.boss?.id as string, pieces: Object.entries(of).sort().map(([k, c]) => k + c).join("") };
      }),
    };
  });

for (let n = FROM; n < TO && KIND === "two"; n++) {
  test(`two boards ${n}: played at random, nothing thrown, blank, stuck or drawn wrong @phone-only`, async ({ page }) => {
    test.setTimeout(8 * 60_000);
    const g = mulberry32(n * 6007 + 29);
    const pair = [BOSSES[n % BOSSES.length]!, BOSSES[(n * 5 + 3 + Math.floor(n / BOSSES.length)) % BOSSES.length]!].map((b) => b.id);
    const bad: string[] = [];
    const log: string[] = [];
    let ended = 0;
    let moves = 0;
    page.on("pageerror", (e) => bad.push(`threw: ${e.stack?.split("\n").slice(0, 6).join(" < ") ?? e.message}`));
    await asAdmin(page);
    await page.addInitScript(speedUp, FAST);
    await page.goto(`/?nolanding&debug&twoboards=1&brain=stockfish&tbpowers=1&tbclock=1200&tb1=${pair[0]}&tb2=${pair[1]}`);
    await expect.poll(async () => (await lookTwo(page)).boards.some((b) => b.waiting), { timeout: 90_000 }).toBe(true);
    const end = Date.now() + 100_000;
    let still = { key: "", since: Date.now() };
    let blank = 0;
    const since = [0, 0];
    while (Date.now() < end && bad.length < 3) {
      const s = await lookTwo(page);
      const key = JSON.stringify([s.round, s.over, s.boards.map((b) => [b.kind, b.ply, b.fen])]);
      if (key !== still.key) (still = { key, since: Date.now() }), log.push(s.boards.map((b) => `${b.kind}:${b.ply}:${b.fen}`).join(" | "));
      else if (Date.now() - still.since > 45_000) bad.push(`nothing moves for 45 s: ${key}`);
      if (s.over) {
        ended++;
        await page.getByRole("button", { name: "Play again" }).click({ timeout: 40_000 }).catch((e: Error) => bad.push(`the result has no Play again: ${e.message.split("\n")[0]}`));
        await page.waitForTimeout(500);
        continue;
      }
      if (s.panes === 2 && s.drawn > 40) blank = 0;
      else if (Date.now() - (blank ||= Date.now()) > 5000) bad.push(`${s.panes} boards and ${s.drawn} elements for 5 s: ${key}`), (blank = 0);
      for (const [i, b] of s.boards.entries()) {
        // (On your move the board soon holds what the position does; Smudgy's camouflage draws a piece as another.)
        const wrong = b.waiting && b.boss !== "smudgy" && b.pieces !== piecesOf(b.fen ?? "").pieces;
        if (!wrong) since[i] = 0;
        else if (Date.now() - (since[i] ||= Date.now()) > 10_000) bad.push(`board ${i + 1} (${b.boss}) drawn ${b.pieces} for ${piecesOf(b.fen!).pieces} for 10 s`), (since[i] = 0);
        if (!b.waiting || g() < 0.5) continue;
        const { Chess } = await import("chess.js");
        const all = new Chess(b.fen!).moves({ verbose: true }).map((m) => m.lan);
        moves++;
        await page.evaluate(
          ([i, all, a, k, c, d]) => {
            const tb = (window as any).twoBoards;
            const v = tb.boards[i]?.view;
            if (!v || !tb.waiting(i)) return;
            if (a < 0.3) v.triggerUltimate();
            if (d < 0.06) v.forceEnd(d < 0.03 ? "crowd" : d < 0.045 ? "boss" : "draw");
            if (k < 0.08) return tb.callKing(k < 0.04);
            if (k > 0.95) return tb.pickBoard(i);
            const list: string[] = v.runner.crowdAllowed() ?? all;
            v.submit(list[Math.floor(c * list.length)]);
          },
          [i, all, g(), g(), g(), g()] as const,
        );
      }
      await page.waitForTimeout(40 + Math.floor(g() * 120));
    }
    if (process.env.HUNT_OUT) appendFileSync(process.env.HUNT_OUT, `${JSON.stringify({ n, boss: pair.join("+"), moves, ended, bad, log: log.slice(-12) })}\n`);
    expect(bad, log.slice(-4).join("\n")).toEqual([]);
  });
}
