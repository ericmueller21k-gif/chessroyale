import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, soloFromHome, test } from "../../e2e/helpers.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
import { SIX, THEME } from "./nine.ts";
/**
 * The names on Squads' reveal (four picks or a pair's, held on this page) in every frame from the first to the move: on each other, off the board, cut, under 11 px, "You" not marked, any that moved; both sides of the board.
 * And the 50 v 50's ghosts when several moves go to one square: names and "+N" on each other or off the board. RT_PARTS=reveal,ghosts; STILLS_OUT, STILLS_SIZES, STILLS_THEME. revealtags-<part>--<size>.json.
 */
const PARTS = (process.env.RT_PARTS ?? "reveal,ghosts").split(","), NAMES = { usual: ["Bishop Bea", "Ray", "Opal"], long: ["Coffeehousechamp", "Pawnstarsunrises", "Longcastlewizard"] };
const SETS: Record<string, string[]> = { "one-square": ["g1f3", "e2f3", "g2f3", "d2e3"], neighbors: ["d2d4", "c2c4", "b1b4", "a2a4"], corner: ["g7g8", "g7h8", "h7h8", "h7h8"], "pair-corner": ["a2a1", "b1a1"], "pair-same": ["g1f3", "g1f3"], tie: ["g1f3", "e2f3", "d2e3", "f2e3"] };
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) {
  if (PARTS.includes("reveal")) test(`the reveal's names on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(8 * 60_000); const page = await account(browser, v), { errors } = shooter(page, v, "rt"), got: Record<string, unknown> = {}; await asAdmin(page);
    await page.goto(`/squads/test/final?${new URLSearchParams({ nolanding: "", debug: "", mode: "classic", seat: "white" })}`);
    await expect.poll(() => page.evaluate((fen) => {
      const w = window as any, s = w.squads, m = s && [...s.matches.values()].find((x: any) => x.state === "half" && x.sides.some((d: any) => d.seats.includes(s.myId))), duty = m?.current?.duties?.find((x: any) => x.players.includes(s.myId)); if (!duty || duty.players.length < 4) return false;
      s.onMessage = () => {}; const players = [s.myId, ...duty.players.filter((p: string) => p !== s.myId)];
      w.__name = (names: string[]) => players.slice(1).forEach((id, i) => (s.lobby.players.find((p: any) => p.id === id).name = names[i]));
      w.__turn = (side: string) => { const o = document.querySelector(".board-area .orientation-white") ? "white" : "black"; if (o !== side) m.sides.reverse(); };
      w.__reveal = (picks: string[]) => {
        const tally = [...new Set(picks)].map((move) => ({ move, votes: picks.filter((p) => p === move).length })).sort((a, b) => b.votes - a.votes), tied = tally.filter((t) => t.votes === tally[0]!.votes).map((t) => t.move), base = { turn: m.turn, half: "w", board: duty.board, side: duty.side, players: players.slice(0, picks.length), move: tied.at(-1) };
        const event = picks.length === 2 ? { kind: "pair", ...base, picks, missed: [false, false], same: picks[0] === picks[1], token: null, coin: picks[0] === picks[1] ? null : 1 } : { kind: "vote", ...base, picks, tally, tied, coin: tied.length > 1 ? tied.length - 1 : null };
        m.state = "show"; m.last = { seq: (w.__seq = (w.__seq ?? 0) + 1), events: [event], before: m.boards.map(() => fen), at: Date.now(), until: Date.now() + 60_000, missed: [] }; s.emit();
      }; return true;
    }, "8/6QR/2k5/8/8/4pp2/R1PPPPP1/1R1K2N1 w - - 0 1"), { timeout: 150_000, intervals: [100] }).toBe(true); await page.waitForTimeout(500);
    for (const [kind, names] of Object.entries(NAMES)) for (const side of ["white", "black"]) for (const [set, picks] of Object.entries(SETS)) {
      const run = page.evaluate(async ({ picks, names, side }) => {
        const w = window as any, frame = () => new Promise(requestAnimationFrame); w.__name(names); w.__turn(side); w.__reveal(picks); for (let i = 0; i < 3; i++) await frame();
        const bad = new Set<string>(), first: Record<string, string> = {}, moved = new Set<string>(), you = new Set<string>(); let frames = 0, dim = 0, font = 99, seen = 0; const until = performance.now() + 2600;
        while (performance.now() < until) {
          await frame(); const g = document.querySelector(".board-area .shade-layer")?.getBoundingClientRect(), tags = [...document.querySelectorAll<HTMLElement>(".reveal-tag")]; if (!g || !tags.length) continue; frames++; seen = Math.max(seen, tags.length); if (document.querySelector(".reveal-tag.not-chosen")) dim++;
          const l = tags.map((e) => ({ e, t: e.innerText.replace(/\s+/g, " "), r: e.getBoundingClientRect() }));
          l.forEach(({ e, t, r }, i) => {
            const at = `${Math.round(r.left)},${Math.round(r.top)}`, k = `${i} ${t}`; if ((first[k] ??= at) !== at) moved.add(`${t}: ${first[k]} > ${at}`);
            if (r.left < g.left - 1 || r.right > g.right + 1 || r.top < g.top - 1 || r.bottom > g.bottom + 1) bad.add(`off the board: ${t} ${[r.left - g.left, r.top - g.top, g.right - r.right, g.bottom - r.bottom].map((n) => n.toFixed(1))}`);
            for (const x of e.querySelectorAll<HTMLElement>("span")) { font = Math.min(font, parseFloat(getComputedStyle(x).fontSize)); if (x.scrollWidth > x.clientWidth + 1) bad.add(`cut: ${x.innerText}`); if (x.matches(".you")) you.add(`${x.innerText} ${getComputedStyle(x).backgroundColor}`); }
            for (const o of l.slice(i + 1)) if (Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left) > 0.5 && Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top) > 0.5) bad.add(`${t} on ${o.t}`);
          });
        }
        return { bad: [...bad], moved: [...moved], you: [...you], frames, dim, font, seen, side: !!document.querySelector(`.board-area .orientation-${side}`) };
      }, { picks, names, side });
      if (set !== "pair-same") { await page.waitForTimeout(450); await page.locator(".board-area .board-wrap, .board-area").first().screenshot({ path: `${OUT}/rt-${kind}-${side}-${set}--${v.id}.png` }).catch(() => {}); await page.waitForTimeout(1500); await page.locator(".board-area .board-wrap, .board-area").first().screenshot({ path: `${OUT}/rt-${kind}-${side}-${set}-end--${v.id}.png` }).catch(() => {}); }
      got[`${kind} ${side} ${set}`] = await run;
    }
    writeFileSync(`${OUT}/revealtags-reveal--${v.id}.json`, JSON.stringify({ got, errors }, null, 1)); await page.context().close();
  });
  if (PARTS.includes("ghosts")) test(`the 50 v 50's ghosts on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000); const page = await account(browser, v), got: Record<string, unknown> = {}; await asAdmin(page); await page.goto("/?nolanding&debug&pace=quick&mode=crowd&augments=0"); await soloFromHome(page);
    await expect.poll(() => page.evaluate(() => !!(window as any).match?.standings?.().length), { timeout: 60_000 }).toBe(true);
    for (const [set, moves] of Object.entries({ middle: ["d2d4", "d2d4", "e2d4", "e2d4", "e2d4", "c2c4", "c2c4", "e2d5", "e2d5"], corners: ["a7a8", "b7a8", "b7a8", "h7h8", "g7h8", "a2a1", "b2a1", "h2h1", "g7g8"] })) {
      await page.evaluate((moves) => { const m = (window as any).match, ids = m.standings().filter((s: any) => !s.isYou).slice(0, 9).map((s: any) => s.id); m.livePicks = () => (m.phase.kind === "play" ? null : ids.map((playerId: string, i: number) => ({ playerId, move: moves[i], at: 0 }))); m.emit(); }, moves);
      const read = () => page.evaluate(() => { const w = [...document.querySelectorAll(".board-wrap")].find((e) => e.getClientRects().length); if (!w) return null; const g = w.getBoundingClientRect(), q = (s: string) => [...document.querySelectorAll<HTMLElement>(`.crowd-layer.faint ${s}`)], l = [...q(".crowd-tag"), ...q(".crowd-count")].map((e) => ({ t: e.innerText, r: e.getBoundingClientRect() })); if (!q(".crowd-tag").length) return null; const over = l.flatMap((a, i) => l.slice(i + 1).filter((b) => Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 0.5 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 0.5).map((b) => `${a.t} on ${b.t} ${Math.round(Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left))}x${Math.round(Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top))}`)), off = l.filter((a) => a.r.left < g.left - 1 || a.r.right > g.right + 1 || a.r.top < g.top - 1 || a.r.bottom > g.bottom + 1).map((a) => `${a.t} ${[a.r.left - g.left, a.r.top - g.top, g.right - a.r.right, g.bottom - a.r.bottom].map((n) => n.toFixed(1))}`); return { names: l.map((a) => a.t), over, off, cut: q(".crowd-tag").filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText) }; });
      let r: unknown = null; await expect.poll(async () => (r = await read()), { timeout: 90_000, intervals: [100] }).not.toBeNull(); for (let i = 0; i < 25; i++) { await page.waitForTimeout(100); const n = (await read()) as any; if (n && n.names.length >= (r as any).names.length) r = n; } await page.screenshot({ path: `${OUT}/ghosts-${set}--${v.id}.png` }); got[set] = r;
    }
    writeFileSync(`${OUT}/revealtags-ghosts--${v.id}.json`, JSON.stringify(got, null, 1)); await page.context().close();
  });
}
