import { expect, type Page } from "@playwright/test";
import { BOSS_ROSTER, adminFirst, isPlayable, unlockReady, type PowerEventKind, type PowerId } from "@chessroyale/core";
import { asAdmin, openBossRaid, submitMove, test } from "./helpers.ts";
import { chooseMove, phase, takes } from "./boss-battle.ts";

/**
 * The shared boss test kit's smoke test (Oct 18; docs/decisions/2026-10-18-boss-test-kit.md): every playable boss in
 * the roster (a new one is covered once he's playable), on a phone: his tile on the Boss raid screen, a battle through
 * the test switches (Boss alone, ?boss=, his passive switched on early with ?power=), his passive at work and his
 * ultimate brought by the admins' trigger, and no page errors. The computer runs the first boss only. Each boss's own
 * spec tests his powers in depth; this only proves that each one starts, works and doesn't break the page.
 */

/** The events that show each passive at work (a boss's passive that isn't here fails the test: add it). */
const PASSIVE_EVENTS: Partial<Record<PowerId, PowerEventKind[]>> = {
  freeze: ["freeze"],
  pie: ["pie"],
  sparkler: ["spark"],
  dark: ["dark"],
  blocks: ["block"],
  cuts: ["cut"],
  drag: ["drag"],
  tusks: ["tusks"],
  leapfrog: ["hop"],
  camouflage: ["camouflage"],
  moonbeam: ["moonbeam"],
  seeds: ["plantMany"],
  balloons: ["place"],
  draft: ["draft"],
  scraps: ["build"],
  clockslap: ["slap"],
  dough: ["doughDrop"],
  lockon: ["lockOn"],
  train: ["trainSignal"],
  frostfire: ["frostfire"],
  // (Santa's hats, as the first turn begins: Dec 21, his card in Boss Battle once his dungeon match is won.)
  naughtynice: ["hats"],
  honey: ["honeyLand", "honeyPop"],
};

// (A boss in the game for admins first, Timber and Dash, is checked too: the test plays as an admin.)
// (Admins-first bosses too, but not an admin-only one: the Hidden Boss joined admins first for his town building, Nov 13; e2e/recluse.spec.ts covers him.)
// (And a boss unlocked by a win, the Stranger and Santa: `?boss=` meets him as his won floor or dungeon match would.)
const PLAYABLE = BOSS_ROSTER.filter((b) => (adminFirst(b) && !b.adminOnly) || isPlayable(b) || unlockReady(b));
/**
 * A boss whose ultimate needs a position the usual start doesn't give: his own test switch's start instead of his
 * passive's. Smudgy's Repaint can't come while the crowd has all eight pawns (a ninth is a position the engine refuses),
 * so with the usual start it came only if he happened to take a pawn first; `?power=repaint` starts a pawn down on each
 * side, and his Camouflage still comes from it (bosses/smudgy.ts, REPAINT_TEST_MOVES).
 */
const SMOKE_POWER: Partial<Record<string, PowerId>> = { smudgy: "repaint" };
/**
 * A boss whose passive needs a position the knights' shuffle doesn't give: your first moves instead (then the usual rule).
 * Boingo's pie (Nov 12) needs one of your pieces with both squares diagonally behind it empty: 1.e4 leaves d3 and f3 open.
 * Chandy's lock-on starts with his first capture (Nov 16), and the knights' shuffle may give him nothing free to take before the
 * time runs out (main, Nov 16: "passive": false): 1.e4 and 2.Ba6 leave a bishop he takes at once (b7, the b8 knight or the c8 bishop).
 * One first move of his keeps the bishop from a6, 1...b5 (Dec 30: again no lock-on seen): then 2.a4 leaves him a pawn. ("or": the first one
 * the game takes.)
 */
const SMOKE_FIRST: Partial<Record<string, string[]>> = { clown: ["e2e4"], chandy: ["e2e4", "f1a6 or a2a4"] };
const desktop = () => test.info().project.name === "desktop";

/** What the page's boss view has shown, watched every frame from the battle's start: event kinds, ultimates, phases. */
async function watchPowers(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    const t0 = Date.now();
    w.__smoke = { kinds: [] as string[], ults: 0, phases: [] as string[] };
    const look = () => {
      const m = w.match;
      const p = m?.boss?.powers;
      for (const e of p?.events ?? []) if (!w.__smoke.kinds.includes(e.kind)) w.__smoke.kinds.push(e.kind);
      w.__smoke.ults = Math.max(w.__smoke.ults, p?.ults ?? 0);
      const k = m?.phase?.kind;
      if (k && !w.__smoke.phases.at(-1)?.startsWith(`${k}@`)) w.__smoke.phases.push(`${k}@${((Date.now() - t0) / 1000).toFixed(1)}`);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
const seen = (page: Page) => page.evaluate(() => (window as any).__smoke as { kinds: string[]; ults: number; phases: string[] });

/**
 * Your move: a quiet one (chooseMove: a knight's first by name, the knights' shuffle; never one that lets him mate at once). Once a position
 * (`done`: the positions already played from). Returns the position played from, or null. A piece Birdie's train is warned
 * for moves first (his test switch warns every turn: a king left on the line would end the battle before his ultimate).
 */
async function playOne(page: Page, done: Set<string>, first: string[] = []): Promise<string | null> {
  const s = await page.evaluate(() => {
    const m = (window as any).match;
    return m.phase.kind === "play" && Date.now() >= m.phase.startsAt + 300 ? { fen: m.phase.board.fen as string, allowed: (m.boss?.powers?.allowed ?? null) as string[] | null, warned: (m.boss?.powers?.birdie?.warn?.square ?? null) as string | null } : null;
  });
  if (!s || done.has(s.fen)) return null;
  // (His planned first moves while the game takes them, else a piece off Birdie's warned square, else a quiet one: chooseMove.)
  const planned = first[0]?.split(" or ").find((m) => takes(s.fen, s.allowed, m));
  if (planned) first.shift();
  const warned = s.warned ? chooseMove(s.fen, { allowed: s.allowed, keep: (_, m) => m.from === s.warned, byName: true }) : null;
  await submitMove(page, planned ?? warned ?? chooseMove(s.fen, { allowed: s.allowed, byName: true }), s.fen);
  done.add(s.fen);
  return s.fen;
}

PLAYABLE.forEach((def, i) => {
  test(`${def.name} (${def.id}): his tile, a battle, his passive and his ultimate, no page errors`, async ({ page }) => {
    test.skip(desktop() && i > 0, "the computer runs the first boss only");
    test.setTimeout(90_000);
    const powers = def.powers!;
    const passive = PASSIVE_EVENTS[powers.passive];
    expect(passive, `add ${def.id}'s passive (${powers.passive}) to PASSIVE_EVENTS in boss-smoke.spec.ts`).toBeTruthy();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=${def.id}&power=${SMOKE_POWER[def.id] ?? powers.passive}${def.unlock ? "&wip=1" : ""}`);
    // His tile on the Boss raid screen (a boss unlocked by a win: his card, locked until won: "Locked boss: The Stranger. …").
    await openBossRaid(page);
    const tile = def.unlock ? { name: `Locked boss: ${def.name}.` } : { name: def.name, exact: true };
    await expect(page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", tile)).toBeVisible();
    // The battle, through the test switches.
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await expect.poll(() => phase(page), { timeout: 45_000 }).toBe("play");
    await watchPowers(page);
    expect(await page.evaluate(() => (window as any).match.boss.id)).toBe(def.id);
    // Play on until both have shown: his passive first (switched on early), then his ultimate by the admins' trigger (it
    // comes as the next turn begins, or at the start of his turn). An ultimate under way can hold a passive back (his
    // barrage, Grex's sparkler), so the trigger waits for the passive, or for four moves of yours.
    const trigger = page.locator(".ult-test");
    const passiveSeen = (s: { kinds: string[] }) => s.kinds.some((k) => passive!.includes(k as PowerEventKind));
    let pressed = false;
    const played = new Set<string>();
    const first = [...(SMOKE_FIRST[def.id] ?? [])];
    const deadline = Date.now() + 70_000;
    for (let s = await seen(page); !(s.ults >= 1 && passiveSeen(s)) && Date.now() < deadline; s = await seen(page)) {
      if ((await phase(page)) === "play") {
        if (!pressed && (passiveSeen(s) || played.size >= 4) && (await trigger.isEnabled().catch(() => false))) {
          await trigger.click();
          pressed = true;
        }
        await playOne(page, played, first);
      }
      await page.waitForTimeout(250);
    }
    const s = await seen(page);
    if (process.env.SMOKE_DEBUG) console.log(def.id, JSON.stringify(s));
    // (toMatchObject's diff leaves out what isn't asked for, so the message carries it: the powers seen, each phase and its second.)
    expect(
      { passive: s.kinds.some((k) => passive!.includes(k as PowerEventKind)), ultimate: s.ults >= 1, kinds: s.kinds, phases: s.phases },
      `${def.id}: the trigger ${pressed ? "pressed" : "never pressed"}, ${played.size} moves played, seen ${JSON.stringify(s)}`,
    ).toMatchObject({ passive: true, ultimate: true });
    // (A moment for anything the last power's moment would throw.)
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });
});
