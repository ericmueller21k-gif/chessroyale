import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { CYCLONE_SCENE, SOUL_SCENE, STORM_SCENE, bannerLeadMs } from "@chessroyale/chess";
import { STRANGER_FAREWELL } from "../packages/app/src/town/shops/tower-floor.ts";
import { STRANGER_BLADE_FALL_LINES, STRANGER_BLADE_LINES, STRANGER_FAREWELL_LINES, STRANGER_FLOOR_LINES, STRANGER_POOF_LINES } from "../packages/app/src/characters/stranger-lines.ts";
import { localSql, openBossRaid, pickMove, stepsDrawn, submitMove, tapInTown, test } from "./helpers.ts";
import { chooseMove, phase, yourMove } from "./boss-battle.ts";

// (The dome's sheet: its opening's frames, then its loop's, then its fade's; components/Stranger.tsx WELL_ART.)
const WELL_ART = { open: 14, loop: 12 };

/**
 * The Stranger (Eric, Nov 27; docs/decisions/2026-11-27-stranger-rules.md), on a phone: his Frostfire strike (your piece frozen for your
 * next turn, thawed the turn after, then its square burns your piece left on it, never his), his locked card in the Boss Battle picker (a tap shows him
 * and how to unlock him, every way to play greyed), the unlock once Battle Tower floor 10, his, is won (the server's record of it), and his
 * Storm of Two Worlds (docs/decisions/2026-11-27-stranger-storm.md: its opening scene, then Ice and Fire turns). Live since his storm;
 * `?wip=1` stays on the links (a test switch, harmless now).
 */

type Turn = { fen: string; allowed: string[] | null; strike: { turn: number; square: string; frozenUntil: number; burnAt: number } | null; burn: { at: number; square: string; piece?: string } | null; turn: number; kinds: string[] };
const turnNow = (page: Page) =>
  page.evaluate(() => {
    const m = (window as any).match;
    if (m?.phase?.kind !== "play" || Date.now() < m.phase.startsAt + 300) return null;
    const p = m.boss?.powers;
    return { fen: m.phase.board.fen, allowed: p?.allowed ?? null, strike: p?.stranger?.strike ?? null, burn: p?.stranger?.burn ?? null, turn: p?.turn ?? 0, kinds: (p?.events ?? []).map((e: any) => e.kind) } as Turn;
  });

/** Your move (chooseMove: a quiet one, a knight's first), never from `sq` unless nothing else can move. */
const moveBut = (t: Turn, sq: string | null) =>
  chooseMove(t.fen, { allowed: t.allowed, keep: (_, m) => m.from !== sq, byName: true }) ?? chooseMove(t.fen, { allowed: t.allowed, byName: true });
/** Waits for your turn (the board in play, settled: yourMove), up to `ms`, and reads it (polled, as before: a turn gone between the two reads waits again). */
async function turnIn(page: Page, ms = 60_000): Promise<Turn> {
  await yourMove(page, { timeout: ms });
  let t: Turn | null = null;
  await expect.poll(async () => !!(t = await turnNow(page)), { timeout: ms }).toBe(true);
  return t!;
}


test("his Frostfire on a phone: your piece frozen a turn (no move of it, its ice), thawed the next (its square ablaze), then the square burns it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=stranger&wip=1&power=frostfire`);
  await openBossRaid(page);
  await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
  await expect.poll(() => phase(page), { timeout: 45_000 }).toBe("play");
  expect(await page.evaluate(() => (window as any).match.boss.id)).toBe("stranger");
  // Your moves until his strike stands (the test switch: from his first move).
  let t = await turnIn(page);
  for (let i = 0; i < 6 && !t.strike; i++) {
    await submitMove(page, moveBut(t, null), t.fen);
    t = await turnIn(page);
  }
  const st = t.strike!;
  expect(st, "his strike after his first move").toBeTruthy();
  expect(t.turn).toBe(st.turn);
  // Frozen: no move of it allowed, its ice on the board.
  expect((t.allowed ?? []).some((m) => m.startsWith(st.square))).toBe(false);
  await expect(page.locator(`.pw-ice[data-square="${st.square}"]`)).toBeVisible();
  const kind = new Chess(t.fen).get(st.square as any)!.type;
  await submitMove(page, moveBut(t, st.square), t.fen);
  // Thawed: its ice gone, its square ablaze (the fire tile, its countdown 1); its moves allowed again if it has any.
  t = await turnIn(page);
  expect(t.turn).toBe(st.burnAt);
  await expect(page.locator(`.pw-ice[data-square="${st.square}"]`)).toHaveCount(0);
  await expect(page.locator(`.pw-frostfire[data-square="${st.square}"]`)).toBeVisible();
  const own = new Chess(t.fen).moves({ verbose: true }).filter((m) => m.from === st.square).map((m) => m.from + m.to + (m.promotion ?? ""));
  if (own.length) expect(t.allowed === null || own.some((m) => t.allowed!.includes(m))).toBe(true);
  // Left there: the square burns it as your move lands.
  const left = new Chess(t.fen).get(st.square as any);
  await submitMove(page, moveBut(t, st.square), t.fen);
  t = await turnIn(page);
  expect(t.burn?.at).toBe(st.burnAt);
  expect(t.burn?.square).toBe(st.square);
  if (left && left.type !== "k" && t.burn?.piece === kind) expect(new Chess(t.fen).get(st.square as any)?.color ?? null).not.toBe("w");
  await expect(page.locator(`.pw-frostfire[data-square="${st.square}"]`)).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** The brightest pixel (0-255, its three colors' mean) in a box of the page as it's drawn now: the pixels are the point (the storm's shade). */
async function brightest(page: Page, box: { x: number; y: number; width: number; height: number }): Promise<number> {
  const shot = await page.screenshot({ clip: box });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const cv = document.createElement("canvas");
    cv.width = img.width;
    cv.height = img.height;
    const g = cv.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let most = 0;
    for (let i = 0; i < d.length; i += 4) most = Math.max(most, (d[i]! + d[i + 1]! + d[i + 2]!) / 3);
    return most;
  }, shot.toString("base64"));
}

test("his Storm of Two Worlds on a phone: the opening scene (10 to 12 s, his figure whole on screen), the ring, an Ice turn and a Fire turn, the burn", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (Every frame from the start, recorded in the page: the scene's own element and his figure's box, the ring, the dock's words.)
  await page.addInitScript((fireAt) => {
    const w = window as any;
    w.__storm = { scene: [] as number[], outside: [] as string[], ring: 0, drawn: 0, rift: [] as number[], burn: 0, docks: [] as string[], wide: [] as number[], swords: false, early: [] as string[], build: [] as number[], riftSee: [] as string[], home: [] as number[] };
    const look = () => {
      const fig = document.querySelector(".pm-storm .sg-fig");
      if (document.querySelector(".pm-storm")) w.__storm.scene.push(Date.now());
      // (Eric, Nov 27: "it showed the tornado before he even initiated anything": from the battle's first frame to his first sword,
      // nothing of the storm is drawn: no ring, no rift, no shade. Then the ring gathers: its strength through his swords.)
      const stage = document.querySelector(".pm-storm")?.getAttribute("data-stage") ?? "";
      const art = w.__stormArt as { ring: number; rift: number; strength: number; sceneT: number | null } | undefined;
      if (stage && stage !== "leap" && stage !== "draw") w.__storm.swords = true;
      // (His first sword on either clock: the scene's stage, or the clock his sprite, the ring and the rift draw on, read a few ms later
      // each frame (by tens of ms on a busy runner): his slam and the rift's opening share that frame. Main's run 46121764433.)
      if ((art?.sceneT ?? -1) >= fireAt) w.__storm.swords = true;
      if (!w.__storm.swords) {
        const shade = document.querySelector(".sg-shade");
        const seen = [(art?.strength ?? 0) > 0 || (art?.ring ?? -1) >= 0 ? "ring" : "", (art?.rift ?? -1) >= 0 ? "rift" : "", shade && Number(getComputedStyle(shade).opacity) > 0 ? "shade" : "", !stage && document.querySelector(".sg-storm, .sg-rift") ? "canvas" : ""].filter(Boolean).join("+");
        if (seen && !w.__storm.early.includes(seen)) w.__storm.early.push(seen);
      }
      if (stage === "swords") w.__storm.build.push(art?.strength ?? 0);
      const riftEl = document.querySelector(".sg-rift");
      const see = riftEl ? getComputedStyle(riftEl).opacity : "";
      if (see && !w.__storm.riftSee.includes(see)) w.__storm.riftSee.push(see);
      // (His size, Eric, Nov 27: "it almost looked like his size shrunk a bit": while its banner is up he stands in his place, his
      // figure's box there his own figure's, to a pixel: its width against his bar figure's.)
      const own = document.querySelector(".boss-char.ch-stranger .boss-char-sprite");
      if (stage === "leap" && fig && own && document.querySelector(".fight-banner.storm")) w.__storm.home.push(Math.abs(fig.getBoundingClientRect().width - own.getBoundingClientRect().width), Math.abs(fig.getBoundingClientRect().left - own.getBoundingClientRect().left), Math.abs(fig.getBoundingClientRect().top - own.getBoundingClientRect().top));
      if (fig) {
        // (His drawing's box, its frame's transparent margins aside: whole on screen at every frame.)
        const r = fig.getBoundingClientRect();
        if (r.left + r.width * 0.25 < -1 || r.right - r.width * 0.25 > innerWidth + 1 || r.top + r.height * 0.1 < -1 || r.bottom > innerHeight + 1) w.__storm.outside.push(`${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
      }
      if (document.querySelector(".sg-storm")) {
        w.__storm.ring++;
        // (Its art as its canvases last drew it: the ring's frame from its sheet, the rift's sheet frame under the pieces.)
        if (w.__stormArt?.ring >= 0) w.__storm.drawn++;
        if (w.__stormArt?.rift >= 0 && !w.__storm.rift.includes(w.__stormArt.rift)) w.__storm.rift.push(w.__stormArt.rift);
        // (Its ring past the screen's edge is cut, never scrolled to: the review of #1009, S1.)
        const sw = document.documentElement.scrollWidth;
        if (sw > innerWidth && !w.__storm.wide.includes(sw)) w.__storm.wide.push(sw);
      }
      // (The fire turn's burn, drawn as his thinking begins.)
      if (document.querySelector(".pm-storm-burn .pw-burns")) w.__storm.burn++;
      // (The storm's words in the dock: each one whole, never cut short.)
      for (const el of document.querySelectorAll<HTMLElement>(".boss-dock .dock-line, .boss-dock .through-note")) {
        const dock = `${el.textContent?.trim() ?? ""}${el.scrollWidth > el.clientWidth + 1 ? ` [cut] ${el.scrollWidth}/${el.clientWidth}` : ""}`;
        if (/Ice:|Fire:|marks burnt|storm swirls|spared/.test(dock) && !w.__storm.docks.includes(dock)) w.__storm.docks.push(dock);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, STORM_SCENE.fireAt);
  // (A narrow phone, 360 px: the dock's words measured at their tightest.)
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=stranger&wip=1&power=storm`);
  await openBossRaid(page);
  await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
  await expect.poll(() => phase(page), { timeout: 45_000 }).toBe("play");
  expect(await page.evaluate(() => (window as any).match.boss.id)).toBe("stranger");
  type Pick = { turn: number; kind: "fire" | "ice"; squares: string[]; free?: string[] } | null;
  const pickNow = () => page.evaluate(() => {
    const p = (window as any).match?.boss?.powers;
    const pk = p?.stranger?.pick;
    return (pk && pk.turn === p.turn ? pk : null) as Pick;
  });
  // The warning as turn 2 begins, the storm as turn 3 does (the test switch): your moves until its turns have both kinds.
  const kinds = new Set<string>();
  let burnt = false;
  // (Your king walked to e2 first, where his landing throws it: the board without your king took the screen down, Dec 23.)
  const walk = ["e2e4", "e1e2"];
  // (The storm's shade, Eric, Nov 27: "everything should get a little dulled, so it's more of a focus on the board": the move list's
  // brightest pixel before the storm and in it.)
  const rowBox = async () => (await page.locator(".boss-dock .mv-row").last().boundingBox())!;
  let litBefore = 0;
  let shaded = false;
  // (Until both kinds came and a marked piece burnt: a storm that begins with fire has a second fire turn.)
  for (let i = 0; i < 8 && (kinds.size < 2 || !burnt); i++) {
    const t = await turnIn(page, 90_000);
    // (An error on the page takes the match's screen with it: said here, not as whatever is missing next.)
    expect(errors).toEqual([]);
    const pick = await pickNow();
    // Your champion can't be tapped on any turn of the storm, and can again on the turns without it (Eric, Dec 26: his menu opened and closed itself).
    const champion = page.locator(".boss-dock .gk-unit-btn");
    if (pick) await expect(champion, "your champion through the storm").toBeDisabled();
    else if (!shaded) await expect(champion, "your champion before the storm").toBeEnabled();
    if (pick && !shaded) expect(new Chess(t.fen).get("e2")?.type, "your king where the scene throws it").toBe("k");
    if (!pick && !litBefore && (await page.locator(".boss-dock .mv-row").count())) litBefore = await brightest(page, await rowBox());
    if (pick && !shaded) {
      shaded = true;
      // Everything but the board about half as bright, the board's row over the shade, and a tap goes through it.
      await expect.poll(() => page.evaluate(() => Number(getComputedStyle(document.querySelector(".sg-shade")!).opacity)), { timeout: 5000 }).toBe(1);
      const box = await rowBox();
      const ring = (await page.locator(".sg-storm").boundingBox())!;
      expect(box.y, "the move list's last row is clear of the ring's flames").toBeGreaterThan(ring.y + ring.height);
      const lit = await brightest(page, box);
      expect(litBefore, "the move list read before the storm").toBeGreaterThan(150);
      expect(lit / litBefore, "the move list about half as bright (45 to 55% darker)").toBeGreaterThan(0.42);
      expect(lit / litBefore).toBeLessThan(0.6);
      const layer = await page.evaluate(
        ([x, y]) => {
          const shade = getComputedStyle(document.querySelector(".sg-shade")!);
          return { taps: shade.pointerEvents, shade: Number(shade.zIndex), board: Number(getComputedStyle(document.querySelector(".board-row")!).zIndex), under: !!document.elementFromPoint(x!, y!)?.closest(".boss-dock") };
        },
        [box.x + box.width / 2, box.y + box.height / 2],
      );
      expect(layer.taps).toBe("none");
      expect(layer.under, "a tap on the move list reaches it").toBe(true);
      expect(layer.board, "the board's row over the shade").toBeGreaterThan(layer.shade);
    }
    if (pick?.kind === "ice") {
      kinds.add("ice");
      // Only your king's moves and the free pieces': every other piece of yours frozen, its ice on the board.
      expect(pick.squares.length).toBeGreaterThan(0);
      expect((t.allowed ?? []).every((m) => pick.free!.includes(m.slice(0, 2)) || new Chess(t.fen).get(m.slice(0, 2) as any)?.type === "k")).toBe(true);
      for (const sq of pick.squares) await expect(page.locator(`.pw-ice[data-square="${sq}"]`)).toHaveCount(1);
      // (Your king home from e2 when he can: checked out there on the storm's one fire turn, only he could move, and no marked piece of
      // yours was left to burn. Main's run 51434283415.)
      const home = (t.allowed ?? new Chess(t.fen).moves({ verbose: true }).map((m) => m.lan)).includes("e2e1") ? "e2e1" : null;
      await submitMove(page, home ?? moveBut(t, null), t.fen);
    } else if (pick?.kind === "fire") {
      kinds.add("fire");
      for (const sq of pick.squares) await expect(page.locator(`.pw-storm-fire[data-square="${sq}"]`)).toHaveCount(1);
      // A marked piece of yours left where it stands: the burn takes it as your move lands. None: a move onto a mark.
      const chess = new Chess(t.fen);
      const mine = pick.squares.filter((sq) => chess.get(sq as any)?.color === "w" && chess.get(sq as any)?.type !== "k");
      const legal = chess.moves({ verbose: true }).map((m) => ({ uci: m.from + m.to + (m.promotion ?? ""), from: m.from, to: m.to, piece: m.piece }));
      const ok = legal.filter((m) => !t.allowed || t.allowed.includes(m.uci));
      // (The test's choice first through the shared picker: never a move that lets him mate at once while another doesn't, which ended
      // the battle mid-test. docs/decisions/2026-11-30-pickmove-sweep.md)
      const wanted = (m: { from: string; to: string; piece: string }) => (mine.length ? !pick.squares.includes(m.from) && !pick.squares.includes(m.to) : pick.squares.includes(m.to) && m.piece !== "k");
      const picked = pickMove(t.fen, { allowed: ok.map((m) => m.uci), prefer: wanted });
      const move = ok.find((m) => m.uci === picked && wanted(m));
      const target = mine[0] ?? move?.to;
      await submitMove(page, picked, t.fen);
      const after = await turnIn(page, 90_000);
      const sc = await page.evaluate(() => (window as any).match.boss.powers.stranger?.scorch ?? null);
      expect(sc?.at).toBe(pick.turn);
      const b = sc.burnt.find((x: { square: string }) => x.square === target);
      if (move && target && b?.piece && !b.spared) {
        expect(new Chess(after.fen).get(target as any)?.color ?? null).not.toBe("w");
        burnt = true;
      }
    } else await submitMove(page, walk[i] ?? moveBut(t, null), t.fen);
  }
  expect([...kinds].sort()).toEqual(["fire", "ice"]);
  expect(burnt, "a marked piece of yours burnt").toBe(true);
  const rec = await page.evaluate(() => (window as any).__storm as { scene: number[]; outside: string[]; ring: number; drawn: number; rift: number[]; burn: number; docks: string[]; wide: number[]; early: string[]; build: number[]; riftSee: string[]; home: number[] });
  expect(shaded, "the shade checked on a storm turn").toBe(true);
  // Nothing of the storm before his first sword; then the ring gathers from nothing to whole, never at once.
  expect(rec.early, "nothing of the storm drawn before his first sword").toEqual([]);
  expect(rec.build.length).toBeGreaterThan(30);
  expect(rec.build[0]!, "the ring from nothing").toBeLessThan(0.1);
  expect(rec.build.at(-1)!, "the ring whole by his grip").toBeGreaterThan(0.9);
  expect(rec.build.every((v, i) => i === 0 || v >= rec.build[i - 1]!), "the ring only ever gathers").toBe(true);
  expect(new Set(rec.build).size, "it builds in many steps").toBeGreaterThan(20);
  // The rift at half opacity, its opening and its stages alike.
  expect(rec.riftSee).toEqual(["0.5"]);
  // His figure's box in his place, his own figure's (never a jump in size or place as the scene takes him over).
  expect(rec.home.length).toBeGreaterThan(30);
  expect(Math.max(...rec.home), "his figure's box in his place, within a pixel of his own").toBeLessThan(1);
  expect(rec.wide, "no sideways scroll while the storm's ring shows").toEqual([]);
  expect(rec.burn, "the burn drawn as his thinking began").toBeGreaterThan(5);
  // (Both kinds' words seen, after his name as each turn began and through your turn.)
  expect(rec.docks.length).toBeGreaterThanOrEqual(4);
  expect(rec.docks.filter((d) => d.includes("[cut]"))).toEqual([]);
  // The scene: 10 to 12 s from his leap (its banner's 2.25 s before it), every frame of him whole on screen.
  const ms = rec.scene.at(-1)! - rec.scene[0]!;
  expect(ms).toBeGreaterThan(10_500);
  expect(ms).toBeLessThan(13_500);
  expect(rec.outside).toEqual([]);
  expect(rec.ring).toBeGreaterThan(60);
  // Its art (drawn offline, played back): the ring drawn from its sheet through the storm; the rift torn open in the scene (the
  // opening's frames, 12 on in its sheet), then whole on the storm's first turn (frames 0 to 3) and healing on its second (4 to 7).
  expect(rec.drawn, "the ring's frames drawn from its sheet").toBeGreaterThan(60);
  expect(rec.rift.some((f) => f >= 12), "the rift's opening").toBe(true);
  expect([...new Set(rec.rift.filter((f) => f < 12).map((f) => Math.floor(f / 4)))].sort().slice(0, 2), "the rift's first two stages").toEqual([0, 1]);
  expect(errors).toEqual([]);
});

test("his locked card: a tap shows him and how to unlock him, every way to play greyed; floor 10 (his): out of the elevator with his two lines and his blades, won; back in the room his farewell (a reload: again from the start), his notice once, and he's yours to pick, his storm once a battle", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto(`/?debug&wip=1`);
  await openBossRaid(page);
  const tiles = page.getByRole("radiogroup", { name: "Bosses" });
  const locked = tiles.getByRole("radio", { name: "Locked boss: The Stranger. Beat him on Battle Tower floor 10" });
  await expect(locked).toBeVisible();
  await expect(locked).toHaveClass(/bs-locked/);
  await locked.click();
  await expect(page.locator(".bs-name")).toHaveText("The Stranger");
  // (On the stage a silhouette while he's locked. Eric, Jan 1.)
  await expect(page.locator(".bs-stage.bs-dark .bs-sprite")).toBeVisible();
  // (Every way to play: shown, greyed and locked, never hidden.)
  const alone = page.getByRole("main").getByRole("button", { name: /^Boss alone/ });
  await expect(alone).toBeVisible();
  await expect(alone).toBeDisabled();
  await expect(alone).toHaveClass(/rd-locked/);

  // Up the tower to floor 10 (the deal set to floor 9 in the local database), floor 9 won: the server deals floor 10, him alone.
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  const floors = Array.from({ length: 9 }, (_, i) => (i % 2 ? ["gingerbread"] : ["clown"]));
  await localSql(page, "UPDATE tower_runs SET floor = 9, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors, deck: [], decks: 1 }), made.user);
  const climb = () =>
    page.evaluate(async () => {
      const post = (path: string, body: object) => fetch(path, { method: "POST", body: JSON.stringify(body), credentials: "same-origin", headers: { "content-type": "application/json" } }).then((r) => r.json());
      const start = await post("/api/tower/floor/start", {});
      const end = await post("/api/tower/floor/finish", { fight: start.fight.id, outcome: "won" });
      const state = await (await fetch("/api/tower", { credentials: "same-origin" })).json();
      return { floor: start.floor as number, bosses: start.bosses as string[], best: end.best as number, next: state.runs.solo as { floor: number; bosses: string[] } | null, unlocked: state.unlocked as string[] };
    });
  const nine = await climb();
  expect([nine.floor, nine.best, nine.unlocked]).toEqual([9, 9, []]);
  expect(nine.next).toMatchObject({ floor: 10, bosses: ["stranger"] });
  // Floor 10 in the app (Eric, Nov 27: "he needs to come out of the elevator still ... the first thing he says is like 'you must be pretty
  // strong to have gotten this far' ... then he says something cool, and then the fight starts ... he could draw his blades"): the
  // clerk's Continue, up the elevator, his entrance; every frame of it recorded in the page from before it can begin.
  await page.goto(`/town?debug&pace=quick&sky=day&win=1`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const tower = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await tower.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room).toHaveAttribute("data-room", "tower");
  const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    if (await clerk.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room.boundingBox());
    expect(xy && cv, "the clerk on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(clerk).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  await page.evaluate(() => {
    const w = window as any;
    w.__entrance = [] as unknown[];
    const look = () => {
      const f = w.__towerFloor?.();
      const cv = document.querySelector("canvas.town-shop-canvas")?.getBoundingClientRect();
      if (f?.mode === "fight" && f.floor === 10 && f.t !== null) w.__entrance.push({ t: f.t, go: f.go, line: f.entrance?.line ?? null, anim: f.entrance?.anim ?? null, box: f.entrance && cv ? [f.entrance.x, f.entrance.y, f.entrance.x + f.entrance.w, f.entrance.y + f.entrance.h, cv.width, cv.height] : null });
      if (w.__entrance.length < 4000) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await clerk.getByRole("button", { name: "Continue: floor 10" }).click();
  // (STILLS=<dir>: his entrance's frames, true screenshots one after another, each named by its ms into the room, for its GIF.)
  if (process.env.STILLS) {
    const { mkdirSync, writeFileSync } = await import("node:fs");
    const dir = `${process.env.STILLS}/entrance-${test.info().project.name}`;
    mkdirSync(dir, { recursive: true });
    for (let n = 0; n < 600 && (await phase(page)) !== "play"; n++) {
      const t = await page.evaluate(() => (window as any).__towerFloor?.()?.t ?? null);
      const shot = await page.screenshot({ type: "jpeg", quality: 90, scale: "css" });
      if (t !== null) writeFileSync(`${dir}/${String(Math.round(t) + 100000)}.jpg`, shot);
    }
  }
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  expect(await page.evaluate(() => (window as any).match.boss.id)).toBe("stranger");
  type Seen = { t: number; go: number; line: string | null; anim: string | null; box: number[] | null };
  const seen = (await page.evaluate(() => (window as any).__entrance)) as Seen[];
  const drawn = seen.filter((f) => f.box);
  // About 10 s from the room's first frame; his two lines one after the other, each up about 3 s; then his blades, held as the match begins.
  expect(seen[0]!.go, "his entrance, about 10 s").toBeGreaterThan(8500);
  expect(seen[0]!.go).toBeLessThan(11_500);
  const lines = [...new Set(drawn.map((f) => f.line).filter(Boolean))];
  expect(lines).toEqual(STRANGER_FLOOR_LINES[0]);
  for (const l of lines) {
    const up = drawn.filter((f) => f.line === l);
    expect(up.at(-1)!.t - up[0]!.t, `"${l}" up about 3 s`).toBeGreaterThan(2500);
  }
  expect([...new Set(drawn.map((f) => f.anim))], "at rest, then his draw, then his blades held").toEqual(["idle", "draw", "ready"]);
  expect(drawn.find((f) => f.anim === "draw")!.t, "his blades after his second line").toBeGreaterThan(drawn.filter((f) => f.line === lines[1]).at(-1)!.t);
  // (His figure whole in the room's view at every frame: Eric, Nov 4, sprites always on screen.)
  expect(drawn.filter((f) => f.box![0]! + (f.box![2]! - f.box![0]!) * 0.25 < 0 || f.box![2]! - (f.box![2]! - f.box![0]!) * 0.25 > f.box![4]! || f.box![1]! + (f.box![3]! - f.box![1]!) * 0.1 < 0 || f.box![3]! > f.box![5]!).length, "his figure in the room's view").toBe(0);
  // Won (the test's quick mate): the floor's end, and no notice on it (his notice comes after his farewell, Nov 29).
  await submitMove(page, "h5f7");
  await expect(page.getByTestId("es-line")).toHaveText("Floor 10 cleared!", { timeout: 120_000 });
  const notice = page.getByRole("dialog", { name: "The Stranger is now available in Boss Battle" });
  const back = page.getByRole("button", { name: "Back to the Battle Tower" });
  await expect(back).toBeEnabled({ timeout: 30_000 });
  await expect(notice).toHaveCount(0);
  // His farewell (Eric, Nov 27: "when you go back, he's standing there ... says something like 'I hope you don't think that was my real
  // strength', and then pauses for a second, and then as he turns and walks out ... he goes down the other way, the way we exit, and right
  // before he disappears at the door, he says 'I'm looking forward to our next battle.'"): back in floor 10's room, he's on his mark.
  type Bye = { floor: number; mode: string; t: number; at: number; end: number; walkIn: number | null; line: string | null; c: number; r: number; a: number; face: number; walking: boolean; box: number[] | null; notice: boolean };
  const watchFarewell = () =>
    page.evaluate(() => {
      const w = window as any;
      w.__bye = [] as unknown[];
      const look = () => {
        const f = w.__towerFloor?.();
        const b = f?.farewell;
        const cv = document.querySelector("canvas.town-shop-canvas")?.getBoundingClientRect();
        if (b && b.t !== null && b.c !== undefined)
          w.__bye.push({ floor: f.floor, mode: f.mode, t: b.t, at: b.at, end: b.end, walkIn: f.t, line: b.line ?? null, c: b.c, r: b.r, a: b.a, face: b.face, walking: b.walking, box: cv ? [b.x, b.y, b.x + b.w, b.y + b.h, cv.width, cv.height] : null, notice: !!document.querySelector(".unlock-notice") });
        if (w.__bye.length < 6000) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
  const byeFrames = async () => (await page.evaluate(() => (window as any).__bye)) as Bye[];
  await watchFarewell();
  await back.click();
  // (Nov 30, Eric's floor 11: going up as he talked cut his farewell off, on to the next floor's room.) While he talks, the elevator's
  // way up waits, greyed, why under it (nothing hidden).
  await expect.poll(async () => (await byeFrames()).length, { timeout: 40_000 }).toBeGreaterThan(0);
  const lift = page.getByRole("dialog", { name: "Elevator", exact: true });
  await expect(async () => {
    if (await lift.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("pass", "top") ?? null);
    const cv = xy && (await room.boundingBox());
    expect(xy && cv, "the elevator on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(lift).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 15_000 });
  await expect(lift.getByRole("button", { name: "Up to floor 11" })).toBeDisabled();
  await expect(lift).toContainText("The Stranger has something to say first.");
  await expect.poll(async () => (await byeFrames()).some((f) => f.walking), { timeout: 40_000 }).toBe(true);
  const first = await byeFrames();
  expect([first[0]!.floor, first[0]!.mode, first[0]!.c, first[0]!.r], "floor 10's room, he on the boss's mark").toEqual([10, "won", 4.5, 2]);
  expect([...new Set(first.map((f) => f.line).filter(Boolean))]).toEqual([STRANGER_FAREWELL_LINES[0]![0]!]);
  // A reload as he walks out: the server still has it pending, so the next floor room plays it again from the start (the clerk's
  // Continue, up to floor 11: he's there before its bosses, whose walk-in waits for him and his notice).
  await page.reload();
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(room).toHaveAttribute("data-room", "tower");
  expect(await page.evaluate(async () => (await (await fetch("/api/tower", { credentials: "same-origin" })).json()).farewell)).toEqual(["stranger"]);
  await expect(async () => {
    if (await clerk.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room.boundingBox());
    expect(xy && cv, "the clerk on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(clerk).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  await watchFarewell();
  await clerk.getByRole("button", { name: "Continue: floor 11" }).click();
  // The page hidden as he talks (another app), past his scene's end: it stops, the server still has it pending, no notice; shown again,
  // from its start (the review of #1079, 1: a hidden tab's timer ended it unseen).
  const pageHidden = (hidden: boolean) =>
    page.evaluate((h) => {
      if (h) Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      else delete (document as any).hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await expect.poll(() => page.evaluate(() => (window as any).__towerFloor?.()?.farewell?.t ?? 0), { timeout: 40_000 }).toBeGreaterThan(2000);
  await pageHidden(true);
  await page.waitForTimeout(9000);
  await expect(notice).toHaveCount(0);
  expect(await page.evaluate(async () => (await (await fetch("/api/tower", { credentials: "same-origin" })).json()).farewell)).toEqual(["stranger"]);
  expect(await page.evaluate(() => {
    const b = (window as any).__towerFloor?.()?.farewell;
    return b ? b.t : "none";
  }), "stopped while hidden").toBeNull();
  await watchFarewell();
  await pageHidden(false);
  // (STILLS=<dir>: his farewell's frames, for its GIF.)
  if (process.env.STILLS) {
    const { mkdirSync, writeFileSync } = await import("node:fs");
    const dir = `${process.env.STILLS}/farewell-${test.info().project.name}`;
    mkdirSync(dir, { recursive: true });
    for (let n = 0; n < 600 && !(await notice.isVisible()); n++) {
      const t = await page.evaluate(() => (window as any).__towerFloor?.()?.farewell?.t ?? null);
      const shot = await page.screenshot({ type: "jpeg", quality: 90, scale: "css" });
      if (t !== null) writeFileSync(`${dir}/${String(Math.round(t) + 100000)}.jpg`, shot);
    }
  }
  await expect(notice).toBeVisible({ timeout: 40_000 });
  const seenBye = await byeFrames();
  const out = seenBye.filter((f) => f.a > 0);
  expect([out[0]!.floor, out[0]!.mode, out[0]!.c, out[0]!.r]).toEqual([11, "fight", 4.5, 2]);
  expect(out[0]!.t, "from the start").toBeLessThan(400);
  const said = [...new Set(out.map((f) => f.line).filter(Boolean))];
  expect(said).toEqual(STRANGER_FAREWELL_LINES[0]);
  for (const l of said) {
    const up = out.filter((f) => f.line === l);
    expect(up.at(-1)!.t - up[0]!.t, `"${l}" up about 2.5 s`).toBeGreaterThan(2000);
  }
  // A beat between his lines, standing; turned as he walks; out by the way down (the room's bottom), his second line there, gone at its end.
  const firstEnd = out.filter((f) => f.line === said[0]).at(-1)!.t;
  const walkFrom = out.find((f) => f.walking)!;
  expect(walkFrom.t - firstEnd, "a beat (about 1 s), then he turns and goes").toBeGreaterThan(900);
  expect(out.filter((f) => f.t < walkFrom.t).every((f) => f.c === 4.5 && f.r === 2)).toBe(true);
  expect(out.filter((f) => f.walking).every((f) => f.face === -1)).toBe(true);
  const lastSeen = out.at(-1)!;
  expect([lastSeen.r > 7.9, lastSeen.c < 5.3], "out toward the way down").toEqual([true, true]);
  // (Fading out at the door over its last outMs and gone at its end, checked by the clock each frame was drawn at (`at`): full until the
  // fade, then (end - at) / outMs, and never drawn at or past the end. Until Dec 11 this asked the last frame seen for under 0.2, which
  // holds only when frames come often: on CI's software GPU they are about 100 ms apart and can stall, so the last one drawn before the
  // end came 155 ms before it (0.22) and the room's timer ended the farewell before the next. A frame's fade by its clock holds at any spacing.)
  const fade = (f: Bye) => (f.at >= f.end ? 0 : Math.min(1, (f.end - f.at) / STRANGER_FAREWELL.outMs));
  expect(out.filter((f) => f.at >= f.end || Math.abs(f.a - fade(f)) > 0.001).map((f) => [Math.round(f.at), f.end, f.a]), "his fade by its clock").toEqual([]);
  expect(out.filter((f) => f.line === said[1]).every((f) => f.r > 6.5), "his second line by the door").toBe(true);
  expect(seenBye.at(-1)!.t - out[0]!.t, "about 10 s").toBeLessThan(10_500);
  // (His figure whole in the room's view whenever he's drawn (Eric, Nov 4: sprites always on screen); nothing of the floor's walk-in and no notice under him.)
  expect(out.filter((f) => f.box && (f.box[0]! + (f.box[2]! - f.box[0]!) * 0.25 < 0 || f.box[2]! - (f.box[2]! - f.box[0]!) * 0.25 > f.box[4]! || f.box[1]! + (f.box[3]! - f.box[1]!) * 0.1 < 0 || f.box[3]! > f.box[5]!)).length, "his figure in the room's view").toBe(0);
  expect(out.filter((f) => f.a > 0.05).every((f) => f.walkIn === null && !f.notice), "no walk-in or notice while he shows").toBe(true);
  // Then his notice in the game's blue window; the server's farewell cleared, once.
  await expect(notice).toHaveClass(/ff-window/);
  await expect(notice.getByRole("button")).toHaveText(["▶ OK"]);
  if (process.env.STILLS) await page.screenshot({ path: `${process.env.STILLS}/notice-${test.info().project.name}.png` });
  await expect.poll(() => page.evaluate(async () => (await (await fetch("/api/tower", { credentials: "same-origin" })).json()).farewell), { timeout: 10_000 }).toEqual([]);
  // (Nov 30, Eric's floor 11: once his farewell ended he stood on his mark again, on through the walk-in beside the floor's bosses.) From
  // here every frame: never drawn again.
  await page.evaluate(() => {
    const w = window as any;
    w.__after = [] as unknown[];
    w.__afterDone = false;
    // (Until 1.5 s after floor 11's walk-in first shows, however long the tap and the room take to get there: a fixed 4 s from here watched
    // only 0.66 s of it on a slow runner, Dec 20.)
    const cap = performance.now() + 20_000;
    let walkFrom: number | null = null;
    const look = () => {
      const f = w.__towerFloor?.();
      const now = performance.now();
      w.__after.push({ at: now, walkIn: f?.t ?? null, bye: f?.farewell ? f.farewell.a ?? 0 : 0 });
      if (f?.t != null && walkFrom === null) walkFrom = now;
      if (now < cap && (walkFrom === null || now < walkFrom + 1500)) requestAnimationFrame(look);
      else w.__afterDone = true;
    };
    requestAnimationFrame(look);
  });
  await notice.getByRole("button", { name: "OK" }).click();
  await expect(notice).toHaveCount(0);
  // (Floor 11's own walk-in once it's closed.)
  await expect.poll(() => page.evaluate(() => (window as any).__towerFloor?.()?.t ?? null), { timeout: 10_000 }).not.toBeNull();
  await expect.poll(() => page.evaluate(() => (window as any).__afterDone), { timeout: 25_000 }).toBe(true);
  const after = (await page.evaluate(() => (window as any).__after)) as { at: number; walkIn: number | null; bye: number }[];
  // (Watched by the clock, not by a count of frames. Until Dec 9 this asked for over 30 frames, half a second at 60 a second; a room's
  // frames on CI's software GPU are about 100 ms apart since the room is drawn by the engine, and #1342's run saw 23 in the same time.)
  const walkIn = after.filter((f) => f.walkIn !== null);
  expect(walkIn.length, "the walk-in watched").toBeGreaterThanOrEqual(5);
  expect(walkIn.at(-1)!.at - walkIn[0]!.at, "the walk-in watched for a second or more").toBeGreaterThanOrEqual(1000);
  expect(after.filter((f) => f.bye > 0).length, "him never drawn after his farewell, nor beside floor 11's bosses").toBe(0);
  await expect(notice).toHaveCount(0);
  const ten = await page.evaluate(async () => {
    const state = await (await fetch("/api/tower", { credentials: "same-origin" })).json();
    return { best: state.best.solo as number, unlocked: state.unlocked as string[] };
  });
  expect([ten.best, ten.unlocked]).toEqual([10, ["stranger"]]);
  // Back on the picker: his card unlocked, named as any other; a tap picks him, START's ways to play open.
  await page.goto(`/?debug&wip=1`);
  await openBossRaid(page);
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  const open = tiles.getByRole("radio", { name: "The Stranger", exact: true });
  await expect(open).toBeVisible({ timeout: 20_000 });
  await expect(open).not.toHaveClass(/bs-locked/);
  await open.click();
  await expect(page.locator(".bs-name")).toHaveText("The Stranger");
  await expect(page.getByRole("main").getByRole("button", { name: /^Boss alone/ })).toBeEnabled();
  // (Boss alone's menu lists him: the review of #1000 found it empty for a boss unlocked by a win.)
  await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
  await expect(page.locator(".boss-menu-list .boss-row:not(.match)")).toHaveCount(1);
  await expect(page.locator(".boss-menu-list .boss-row:not(.match)")).toHaveAttribute("aria-label", /^The Stranger, /);
  // (Eric, Dec 17: floor 10 won, his storm is the one ultimate he brings to Boss Battle, once a battle: his row names it, and a battle
  // from it carries one, never the raid's two.)
  await expect(page.locator(".boss-menu-list .boss-row:not(.match) .br-powers")).toHaveText(/ · Storm of Two Worlds$/);
  await page.locator(".boss-menu-list .boss-row:not(.match)").click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.boss?.powers?.ultMax ?? null), { timeout: 45_000 }).toBe(1);
});

/** Every frame from now (an init-free recorder: started before your move goes in), for his finisher's test: what the page draws. */
type Frame = { t: number; dock: string | null; stage: string | null; kind: string | null; pieces: string[]; thinking: boolean; phase: string; fig: number[] | null; vw: number; vh: number };
const record = (page: Page, square: string) =>
  page.evaluate((sq) => {
    const log: unknown[] = [];
    (window as any).__fin = log;
    const end = performance.now() + 60_000;
    const frame = () => {
      const m = document.querySelector(".pm-finisher");
      const r = document.querySelector(".sg-fig")?.getBoundingClientRect();
      const ph = (window as any).match?.phase;
      log.push({
        t: performance.now(),
        dock: document.querySelector(".boss-char")?.getAttribute("data-anim") ?? null,
        stage: m?.getAttribute("data-stage") ?? null,
        kind: m?.getAttribute("data-finisher") ?? null,
        pieces: [...document.querySelectorAll(`.hb-board piece[data-square="${sq}"]:not(.fading)`)].map((e) => e.className),
        thinking: !!ph?.thinking,
        phase: ph?.kind ?? "",
        fig: r ? [r.left, r.top, r.right, r.bottom] : null,
        vw: innerWidth,
        vh: innerHeight,
      });
      if (performance.now() < end) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, square);

test("his finisher: your bishop takes his knight (he blocks), he takes your bishop back: his hop and his cut on it, his piece on its square as it kills it, then his move", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (The test switch: the battle starts where your bishop can take his knight, and he takes a piece of yours back; the clean cut.)
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=stranger&wip=1&power=finisher-cut`);
  await openBossRaid(page);
  await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
  await expect.poll(() => phase(page), { timeout: 45_000 }).toBe("play");
  const t = await turnIn(page);
  const crowd: "w" | "b" = await page.evaluate(() => (window as any).match.boss.crowdSide);
  const [take, square] = crowd === "w" ? ["g5f6", "f6"] : ["g4f3", "f3"];
  const mine = crowd === "w" ? "white" : "black";
  await record(page, square);
  await submitMove(page, take, t.fen);
  await turnIn(page);
  const log: Frame[] = await page.evaluate(() => (window as any).__fin);
  // He blocks as your bishop takes his knight (his thinking: a piece of his taken that isn't a pawn), and his hop comes as the block ends
  // (his thinking lasts at least FINISHER_BLOCK_MS, 1800; no wait after it: before Nov 27 it came 3 s or more after the block began).
  const blocked = log.findIndex((f) => f.thinking && f.dock === "block");
  expect(blocked).toBeGreaterThanOrEqual(0);
  expect(log.find((f) => f.stage)!.t - log[blocked]!.t).toBeLessThan(2700);
  // His finisher while he still thinks: the hop, the strike, the piece gone, the hop back, in that order; the cut, as switched.
  const fin = log.filter((f) => f.stage);
  expect([...new Set(fin.map((f) => f.stage))]).toEqual(["hop", "strike", "gone", "back"]);
  expect([...new Set(fin.map((f) => f.kind))]).toEqual(["cut"]);
  expect(fin.every((f) => f.thinking)).toBe(true);
  // Your bishop on its square until his cut takes it; from then his piece on it (Eric, Nov 27: "capture the moment he kills it"), before
  // he's home, and no piece of yours there; his move then shows the board as it already is, his piece on it.
  const his = crowd === "w" ? "black" : "white";
  const gone = log.findIndex((f) => f.stage === "gone");
  const moved = log.findIndex((f, i) => i > gone && !f.thinking && f.phase === "boss");
  expect(gone).toBeGreaterThan(0);
  expect(moved).toBeGreaterThan(gone);
  expect(log.slice(log.findIndex((f) => f.stage === "strike"), gone - 2).every((f) => f.pieces.some((c) => c.includes(`${mine} bishop`)))).toBe(true);
  expect(log.slice(gone, moved).filter((f) => f.pieces.some((c) => c.includes(mine)))).toEqual([]);
  expect(log.slice(gone, moved).filter((f) => !f.pieces.some((c) => c.includes(his)))).toEqual([]);
  expect(log.some((f) => f.stage === "back" && f.pieces.some((c) => c.includes(his)))).toBe(true);
  expect(log.slice(moved, moved + 30).every((f) => f.pieces.some((c) => c.includes(his)))).toBe(true);
  // His figure on the board whole on the screen, every frame (Eric's rule).
  const off = fin.filter((f) => f.fig && (f.fig[0]! < 0 || f.fig[1]! < 0 || f.fig[2]! > f.vw || f.fig[3]! > f.vh));
  expect(off.map((f) => f.fig)).toEqual([]);
  expect(errors).toEqual([]);
});

test("his Gravity Well (?power=gravity): warned by its name; at the start of his turn its banner, then its scene where he stands (the lob, the ripples, the beams and the dome from its sheet, the pieces pulled with his pushes); the board first the position before it, last the pieces on their new squares; and the battle goes on", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (Every frame from the start, recorded in the page: the warning's words, the well's own screen, its stages, his figure's box, the
  // dome's frames as its canvas drew them, the pulled pieces and the squares the board's pieces stand on, the dock's words.)
  await page.addInitScript(() => {
    const w = window as any;
    w.__well = { warn: "", banner: "", stay: true, home: [] as number[], figs: [] as string[], stages: [] as string[], frames: [] as number[], glow: 0, ripples: 0, flat: 0, pulled: 0, moved: 0, wide: [] as number[], docks: [] as string[], boards: [] as string[] };
    const look = () => {
      const warn = document.querySelector(".pm-warn")?.textContent ?? "";
      if (warn) w.__well.warn = warn;
      const pm = document.querySelector(".pm-gravity");
      if (pm) {
        if (/GRAVITY/.test(pm.textContent ?? "")) w.__well.banner = pm.textContent;
        const stage = pm.getAttribute("data-stage") ?? "";
        if (w.__well.stages.at(-1) !== stage) w.__well.stages.push(stage);
        // (He stays where he stands, Eric, Dec 10: the scene's figure is over his own, at his size there, and never moves.)
        const fig = pm.querySelector(".sg-fig")?.getBoundingClientRect();
        // (His own figure: the one this layout shows, in a phone's bar or beside a computer's board.)
        const own = [...document.querySelectorAll(".boss-char.ch-stranger .boss-char-sprite")].map((el) => el.getBoundingClientRect()).find((r) => r.width > 0);
        if (!fig) w.__well.stay = false;
        else {
          const at = `${Math.round(fig.left)},${Math.round(fig.top)},${Math.round(fig.width)}`;
          if (!w.__well.figs.includes(at)) w.__well.figs.push(at);
          if (stage === "banner" && own?.width) w.__well.home.push(Math.abs(fig.width - own.width), Math.abs(fig.left - own.left), Math.abs(fig.top - own.top));
        }
        // (The dome as its canvas last drew it: its sheet's frame, its color pulse. Past the screen's edge it's cut, never scrolled to.)
        const art = w.__wellArt as { frame: number; glow: number; ripples: number } | undefined;
        // (Its ripples from their sheet, in the dome's texture: how many at once at most; never the first cut's plain rings.)
        w.__well.ripples = Math.max(w.__well.ripples, document.querySelector(".sg-well-ripples") ? (art?.ripples ?? 0) : 0);
        w.__well.flat += pm.querySelectorAll("circle.sg-ripple").length;
        if (document.querySelector(".sg-well") && art && art.frame >= 0) {
          if (!w.__well.frames.includes(art.frame)) w.__well.frames.push(art.frame);
          w.__well.glow = Math.max(w.__well.glow, art.glow);
          const sw = document.documentElement.scrollWidth;
          if (sw > innerWidth && !w.__well.wide.includes(sw)) w.__well.wide.push(sw);
        }
        // (The pulled pieces on their way, drawn by the scene: how many, and how far the first has gone from where it began.)
        const pulled = [...document.querySelectorAll<HTMLElement>(".sg-pulled")];
        w.__well.pulled = Math.max(w.__well.pulled, pulled.length);
        if (pulled[0]) {
          const x = pulled[0].getBoundingClientRect();
          w.__well.first ??= { x: x.left, y: x.top };
          w.__well.moved = Math.max(w.__well.moved, Math.hypot(x.left - w.__well.first.x, x.top - w.__well.first.y) / x.width);
        }
        for (const el of document.querySelectorAll<HTMLElement>(".boss-dock .dock-line, .boss-dock .through-note")) {
          const dock = `${el.textContent?.trim() ?? ""}${el.scrollWidth > el.clientWidth + 1 ? ` [cut] ${el.scrollWidth}/${el.clientWidth}` : ""}`;
          if (/pulled/.test(dock) && !w.__well.docks.includes(dock)) w.__well.docks.push(dock);
        }
        const on = [...document.querySelectorAll(".hb-board piece[data-square]:not(.fading)")]
          .map((e) => e.getAttribute("data-square"))
          .sort()
          .join(" ");
        if (w.__well.boards.at(-1) !== on) w.__well.boards.push(on);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  // (A narrow phone, 360 px: the dock's words measured at their tightest.)
  if ((page.viewportSize()?.width ?? 0) < 600) await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=stranger&wip=1&power=gravity`);
  await openBossRaid(page);
  await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
  await expect.poll(() => phase(page), { timeout: 45_000 }).toBe("play");
  // Two moves of yours: the warning as your 2nd turn begins, the well at the start of his turn after it.
  for (let k = 0; k < 2; k++) {
    const t = await turnIn(page);
    await submitMove(page, moveBut(t, null)!, t.fen);
  }
  const wellOf = () => page.evaluate(() => (window as any).match?.boss?.powers?.stranger?.well ?? null);
  await expect.poll(async () => !!(await wellOf()), { timeout: 60_000 }).toBe(true);
  const well: { at: number; before: string; moves: { from: string; to: string }[] } = await wellOf();
  expect(await page.evaluate(() => (window as any).match.boss.powers.stranger.ult)).toBe("gravity");
  expect(well.at).toBe(2);
  // (A pull moves at least 3 pieces. Now and then the engine finds no position in his favor inside its range, and then the well comes
  // and nothing moves: its scene still plays, and the checks of the pulled pieces below have nothing to look at.)
  if (well.moves.length) expect(well.moves.length).toBeGreaterThanOrEqual(3);
  // Your next turn comes (his move after the well), and nothing of his storm ever did.
  const next = await turnIn(page);
  expect(next.turn).toBe(3);
  const seen: { warn: string; banner: string; stay: boolean; home: number[]; figs: string[]; stages: string[]; frames: number[]; glow: number; ripples: number; flat: number; pulled: number; moved: number; wide: number[]; docks: string[]; boards: string[] } = await page.evaluate(() => (window as any).__well);
  expect(seen.warn).toMatch(/Gravity Well/);
  expect(seen.warn).not.toMatch(/Storm/);
  expect(seen.banner).toMatch(/GRAVITY\s*WELL!/);
  // He stays where he stands: the scene's figure over his own to a pixel through its banner, and in one place from start to end.
  expect(seen.stay).toBe(true);
  expect(seen.home.length).toBeGreaterThan(0);
  expect(Math.max(...seen.home)).toBeLessThanOrEqual(1.5);
  expect(seen.figs.length).toBe(1);
  // Its scene in Eric's order; the dome's opening, loop and fade all drawn from its sheet, its color pulsing with his pushes.
  expect(seen.stages).toEqual(["banner", "lob", "ripples", "beams", "dome", "pull", "squeeze", "fade", "done"].filter((x) => seen.stages.includes(x)));
  for (const stage of ["banner", "lob", "beams", "dome", "pull", "squeeze", "fade"]) expect(seen.stages).toContain(stage);
  expect(seen.frames.some((f) => f < WELL_ART.open)).toBe(true);
  expect(seen.frames.some((f) => f >= WELL_ART.open && f < WELL_ART.open + WELL_ART.loop)).toBe(true);
  expect(seen.frames.some((f) => f >= WELL_ART.open + WELL_ART.loop)).toBe(true);
  expect(seen.glow).toBeGreaterThan(0);
  expect(seen.ripples).toBeGreaterThanOrEqual(2);
  expect(seen.flat).toBe(0);
  expect(seen.wide).toEqual([]);
  // Every pulled piece drawn on its way, budging from its square; the dock's words whole.
  expect(seen.pulled).toBe(well.moves.length);
  if (well.moves.length) expect(seen.moved).toBeGreaterThan(0.3);
  expect(seen.docks.length).toBeGreaterThan(0);
  expect(seen.docks.filter((d) => d.includes("[cut]"))).toEqual([]);
  // The board under its screen: first the position before it (through its banner), last the pulled pieces on their new squares.
  const squares = (fen: string) =>
    new Chess(fen)
      .board()
      .flat()
      .filter((x) => x)
      .map((x) => x!.square as string)
      .sort();
  const before = squares(well.before);
  const after = [...before.filter((sq) => !well.moves.some((m) => m.from === sq)), ...well.moves.map((m) => m.to)].sort();
  expect(seen.boards[0]).toBe(before.join(" "));
  expect(seen.boards.at(-1)).toBe(after.join(" "));
  // (Between them, only the same without the pulled pieces, which the scene draws: nothing slides twice.)
  expect(seen.boards.slice(1, -1)).toEqual(well.moves.length ? [before.filter((sq) => !well.moves.some((m) => m.from === sq)).join(" ")] : []);
  expect(await page.locator(".pm-storm, .sg-storm").count()).toBe(0);
  // Nothing of it left once your turn is back: no dome, no shade.
  await expect(page.locator(".sg-well, .sg-shade.on")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("his Cyclone (?power=cyclone; floors 20 to 90): its banner, his hop and spin into a green twister from its sheet, three of his queens flung out of it, the board first his one queen then three; your knight takes a fake: its poof, his line and its own sound, never QUEEN SLAIN!", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (Every frame from the start, recorded in the page: the Cyclone's stages, the twister's frames, the pieces flung out, his queens on the
  // board's own drawing, his figure's box, the poof's squares, his text box's lines, the banners.)
  await page.addInitScript(() => {
    const w = window as any;
    w.__soundLog = [];
    type Step = { step: string; first: number; last: number };
    w.__cy = { steps: [] as Step[], twister: [] as Step[], poof: [] as Step[], flung: 0, boards: [] as string[], off: [] as number[][], poofs: [] as string[], lines: [] as string[], banners: [] as string[], twice: 0 };
    // (Each stage, and each part of the twister's sheet, with its first and last frame, read once the frame is drawn, as Soul Blade's below:
    // docs/decisions/2026-12-22-steps-by-their-frame.md.)
    const seen = (list: Step[], step: string, now: number) => {
      const at = list.at(-1);
      if (at?.step === step) at.last = now;
      else list.push({ step, first: now, last: now });
    };
    const drawn = new MessageChannel();
    drawn.port1.onmessage = ({ data: now }) => {
      // (The poof of the fake you take, half a second of its moment.)
      const poof = document.querySelector(".pm-cyclone-poof");
      seen(w.__cy.poof, !poof ? "none" : poof.querySelector(".sg-poof") ? "poof" : "gone", now);
      const pm = document.querySelector(".pm-cyclone");
      const stage = pm?.getAttribute("data-stage");
      if (!pm || !stage) return;
      seen(w.__cy.steps, stage, now);
      const f = Number(pm.querySelector(".sg-twister")?.getAttribute("data-frame") ?? -1);
      seen(w.__cy.twister, f < 0 ? (["banner", "hop", "spin"].includes(stage) ? "before" : "after") : f < 8 ? "rise" : f < 20 ? "loop" : "close", now);
    };
    const look = () => {
      drawn.port2.postMessage(performance.now());
      const pm = document.querySelector(".pm-cyclone");
      if (pm) {
        w.__cy.flung = Math.max(w.__cy.flung, pm.querySelectorAll(".sg-flung").length);
        // (His figure and the twister whole on the screen, every frame: Eric's rule, sprites always on screen.)
        for (const el of pm.querySelectorAll(".sg-fig, .sg-twister")) {
          const r = el.getBoundingClientRect();
          if (r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1)) w.__cy.off.push([Math.round(r.left), Math.round(r.top), Math.round(r.right)]);
        }
        // (His own figure, in a phone's bar or beside a computer's board, never shows beside the scene's: one of him at a time.)
        if ([...document.querySelectorAll(".boss-char.ch-stranger .boss-char-sprite")].some((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== "hidden")) w.__cy.twice++;
        const his = document.querySelector(".hb")?.classList.contains("orientation-black") ? "white" : "black";
        const on = [...document.querySelectorAll(`.hb-board piece.${his}.queen[data-square]:not(.fading)`)]
          .map((e) => e.getAttribute("data-square"))
          .sort()
          .join(" ");
        if (w.__cy.boards.at(-1) !== on) w.__cy.boards.push(on);
      }
      for (const p of document.querySelectorAll(".sg-poof")) {
        const sq = p.getAttribute("data-square") ?? "";
        if (!w.__cy.poofs.includes(sq)) w.__cy.poofs.push(sq);
      }
      const said = document.querySelector(".bc-bubble")?.textContent?.trim() ?? "";
      if (said && w.__cy.lines.at(-1) !== said) w.__cy.lines.push(said);
      for (const b of document.querySelectorAll(".fight-banner, .power-banner")) {
        const text = (b.textContent ?? "").replace(/\s+/g, " ").trim();
        if (text && !w.__cy.banners.includes(text)) w.__cy.banners.push(text);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=stranger&wip=1&power=cyclone`);
  await openBossRaid(page);
  await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
  await expect.poll(() => phase(page), { timeout: 45_000 }).toBe("play");
  // Your first move, a quiet one (the test switch's start: his queen's only squares are ones your knights reach).
  const t = await turnIn(page);
  const white = t.fen.split(" ")[1] === "w";
  await submitMove(page, white ? "a2a3" : "a7a6", t.fen);
  const cycloneOf = () => page.evaluate(() => (window as any).match?.boss?.powers?.stranger?.cyclone ?? null);
  await expect.poll(async () => !!(await cycloneOf()), { timeout: 60_000 }).toBe(true);
  const cy: { at: number; piece: string; from: string; landed: string[]; squares: string[] } = await cycloneOf();
  expect(await page.evaluate(() => (window as any).match.boss.powers.stranger.passive)).toBe("cyclone");
  expect(cy).toMatchObject({ at: 1, piece: "q", from: white ? "d8" : "d1" });
  expect(cy.landed.length).toBe(3);
  // (Nothing a device sees tells which one is real.)
  expect(JSON.stringify(await page.evaluate(() => (window as any).match.boss.powers))).not.toMatch(/"real"|"fakes"/);
  // Your next turn: take a fake (the test switch keeps the real one on its own square).
  const next = await turnIn(page);
  expect(next.turn).toBe(2);
  const fake = new Chess(next.fen)
    .moves({ verbose: true })
    .find((m) => cy.squares.includes(m.to) && m.to !== cy.from && (!next.allowed || next.allowed.includes(m.lan)));
  expect(fake, "a capture of a fake").toBeTruthy();
  type Step = { step: string; first: number; last: number };
  const seen: { steps: Step[]; twister: Step[]; flung: number; boards: string[]; off: number[][]; twice: number } = await page.evaluate(() => (window as any).__cy);
  // Its scene in Eric's order, every stage drawn, and the twister from its sheet, rising, spinning and winding down; one the page never drew
  // is excused only when the frames on either side of it are at least its length apart (stepsDrawn). Each list's last: drawn or not.
  const S = CYCLONE_SCENE;
  const inOrder = (drawn: Step[], starts: Record<string, number>) => {
    const order = Object.keys(starts);
    const at = [...Object.values(starts), Infinity];
    const steps = stepsDrawn(drawn, order.map((step, i) => [step, at[i + 1]! - at[i]!] as const));
    expect(steps, `drawn: ${JSON.stringify(drawn.map((s) => [s.step, Math.round(s.first), Math.round(s.last)]))}`).toEqual(steps.at(-1) === order.at(-1) ? order : order.slice(0, -1));
  };
  inOrder(seen.steps, { banner: -bannerLeadMs("cyclone"), hop: 0, spin: S.landAt, twister: S.twisterAt, split: S.splitAt, wind: S.splitAt + S.flyMs, back: S.backAt, done: S.homeAt });
  // (The sheet's 8 rising frames and 7 closing ones, at 12 a second: CYCLONE_ART.)
  inOrder(seen.twister, { before: -bannerLeadMs("cyclone"), rise: S.spinAt, loop: S.spinAt + (8 / 12) * 1000, close: S.windAt, after: S.windAt + (7 / 12) * 1000 });
  const drew = (...stages: string[]) => seen.steps.some((s) => stages.includes(s.step));
  // Three pieces flung out of it, in every frame drawn of the split.
  expect(seen.flung).toBe(drew("split") ? 3 : 0);
  expect(seen.off).toEqual([]);
  expect(seen.twice).toBe(0);
  // The board: his one queen first (through the banner), none while they're in the twister, then all three.
  expect(seen.boards[0]).toBe(cy.from);
  if (drew("twister", "split")) expect(seen.boards).toContain("");
  expect(seen.boards.at(-1)).toBe([...cy.squares].sort().join(" "));
  await submitMove(page, fake!.lan, next.fen);
  await turnIn(page);
  const after: { poof: Step[]; poofs: string[]; lines: string[]; banners: string[] } = await page.evaluate(() => (window as any).__cy);
  // Your knight took a fake: its poof where it stood, his line, its own sound; and no QUEEN SLAIN! for it.
  // (Excused as its scene's steps are: its 9 frames at 18 a second.)
  expect(stepsDrawn(after.poof, [["none", 0], ["poof", 500], ["gone", 1400]]).slice(0, 3)).toEqual(["none", "poof", "gone"]);
  if (after.poof.some((s) => s.step === "poof")) expect(after.poofs).toContain(fake!.to);
  expect(after.lines.some((l) => (STRANGER_POOF_LINES as readonly string[]).includes(l))).toBe(true);
  expect(after.banners.filter((b) => /QUEEN SLAIN/.test(b))).toEqual([]);
  expect(await page.evaluate(() => ((window as any).__soundLog as string[]).some((l) => l.startsWith("strangerCyclonePoof:")))).toBe(true);
  expect(await page.evaluate(() => (window as any).match.boss.powers.stranger.cyclone?.squares ?? [])).not.toContain(fake!.to);
  expect(errors).toEqual([]);
});

test("his Soul Blade (?power=soulblade; on his floors from 20): its banner, his hop to his own bishop, the stab, the lift, the tear, the halves taken into his blades, his leap and combo on your rook, the shatter; both pieces gone, then his move", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (Every frame from the start, recorded in the page: its stages, what the scene draws (his piece whole, its halves, your rook, the
  // shards), the board's own drawing on the two squares, his figure's box, his text box's lines, the banners.)
  await page.addInitScript(() => {
    const w = window as any;
    w.__soundLog = [];
    w.__sb = { steps: [] as { step: string; first: number; last: number }[], drawn: [] as string[], squares: null as null | { minor: string; rook: string }, board: [] as string[], off: [] as number[][], twice: 0, lines: [] as string[], banners: [] as string[] };
    // (Each stage with its first and last frame, read once the frame is drawn: read in the frame's own callback, before the scene draws
    // in it, the frame that ended a stall still said the stage before the stall, Dec 22.)
    const drawn = new MessageChannel();
    drawn.port1.onmessage = ({ data: now }) => {
      const step = document.querySelector(".pm-soulblade")?.getAttribute("data-stage");
      if (!step) return;
      const at = w.__sb.steps.at(-1);
      if (at?.step === step) at.last = now;
      else w.__sb.steps.push({ step, first: now, last: now });
    };
    const look = () => {
      drawn.port2.postMessage(performance.now());
      const pm = document.querySelector(".pm-soulblade");
      if (pm) {
        const stage = pm.getAttribute("data-stage") ?? "";
        const minor = pm.getAttribute("data-square");
        const rook = pm.getAttribute("data-rook");
        if (minor && rook) w.__sb.squares = { minor, rook };
        for (const el of pm.querySelectorAll("piece[data-piece], .sg-shard")) {
          const k = el.getAttribute("data-piece") ?? "shard";
          if (!w.__sb.drawn.includes(k)) w.__sb.drawn.push(k);
        }
        // (His figure whole on the screen, every frame: Eric's rule, sprites always on screen; and one of him at a time.)
        for (const el of pm.querySelectorAll(".sg-fig")) {
          const r = el.getBoundingClientRect();
          if (r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1)) w.__sb.off.push([Math.round(r.left), Math.round(r.top), Math.round(r.right)]);
        }
        if ([...document.querySelectorAll(".boss-char.ch-stranger .boss-char-sprite")].some((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== "hidden")) w.__sb.twice++;
        // (The board's own drawing on the two squares, by stage: "stage:minor's piece|rook's piece".)
        if (minor && rook) {
          const at = (sq: string) => document.querySelector(`.hb-board piece[data-square="${sq}"]:not(.fading)`)?.className.replace(/\s*pg-\S+/g, "").trim() ?? "";
          const row = `${stage}:${at(minor)}|${at(rook)}`;
          if (w.__sb.board.at(-1) !== row) w.__sb.board.push(row);
        }
      }
      const said = document.querySelector(".bc-bubble")?.textContent?.trim() ?? "";
      if (said && w.__sb.lines.at(-1) !== said) w.__sb.lines.push(said);
      for (const b of document.querySelectorAll(".fight-banner, .power-banner")) {
        const text = (b.textContent ?? "").replace(/\s+/g, " ").trim();
        if (text && !w.__sb.banners.includes(text)) w.__sb.banners.push(text);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=stranger&wip=1&power=soulblade`);
  await openBossRaid(page);
  await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
  await expect.poll(() => phase(page), { timeout: 45_000 }).toBe("play");
  expect(await page.evaluate(() => (window as any).match.boss.powers.stranger.ult)).toBe("soulblade");
  // Your two moves, quiet ones; it's warned as your 2nd turn begins and comes at the start of his turn after it.
  const first = await turnIn(page);
  await submitMove(page, moveBut(first, null)!, first.fen);
  const second = await turnIn(page);
  expect(second.turn).toBe(2);
  expect(second.kinds).toContain("warn");
  await submitMove(page, moveBut(second, null)!, second.fen);
  const bladeOf = () => page.evaluate(() => (window as any).match?.boss?.powers?.stranger?.blade ?? null);
  await expect.poll(async () => !!(await bladeOf()), { timeout: 60_000 }).toBe(true);
  const blade: { at: number; before: string; minor: string; piece: string; rook: string } = await bladeOf();
  const white = second.fen.split(" ")[1] === "w";
  expect(blade).toMatchObject({ at: 2, piece: "b" });
  expect(new Chess(blade.before).get(blade.minor as any)).toMatchObject({ type: "b", color: white ? "b" : "w" });
  expect(new Chess(blade.before).get(blade.rook as any)).toMatchObject({ type: "r", color: white ? "w" : "b" });
  await turnIn(page);
  const seen: { steps: { step: string; first: number; last: number }[]; drawn: string[]; squares: { minor: string; rook: string }; board: string[]; off: number[][]; twice: number; lines: string[]; banners: string[] } = await page.evaluate(() => (window as any).__sb);
  // Its scene in Eric's order, every stage drawn; one the page never drew is excused only when the frames on either side of it are at
  // least its length apart (stepsDrawn; docs/decisions/2026-12-13-scene-stalls.md). "done" is the moment's last 0.36 s: drawn or not.
  const S = SOUL_SCENE;
  const starts = { banner: -bannerLeadMs("soulblade"), hop: 0, draw: S.landAt, stab: S.stabAt, lift: S.liftAt, skewer: S.stab2At, tear: S.tearAt, absorb: S.absorbAt, charge: S.chargeAt, leap: S.leapAt, combo: S.hits[0], shatter: S.heavyAt, back: S.backAt, done: S.homeAt };
  const ORDER = Object.keys(starts);
  const at = [...Object.values(starts), Infinity];
  const steps = stepsDrawn(seen.steps, ORDER.map((stage, i) => [stage, at[i + 1]! - at[i]!] as const));
  expect(steps, `the stages drawn: ${JSON.stringify(seen.steps.map((s) => [s.step, Math.round(s.first), Math.round(s.last)]))}`).toEqual(steps.at(-1) === "done" ? ORDER : ORDER.slice(0, -1));
  expect(seen.squares).toEqual({ minor: blade.minor, rook: blade.rook });
  for (const k of ["whole", "left", "right", "rook", "shard"]) expect(seen.drawn, k).toContain(k);
  expect(seen.off).toEqual([]);
  expect(seen.twice).toBe(0);
  // The board's own drawing: both pieces on their squares through the banner; his piece gone from his stab, your rook from his landing;
  // both gone from the shatter until his move shows.
  const rowAt = (stage: string) => seen.board.filter((r) => r.startsWith(`${stage}:`));
  expect(rowAt("banner")[0]).toMatch(/:\S.*bishop\|.*rook$/);
  for (const r of [...rowAt("lift"), ...rowAt("tear"), ...rowAt("absorb")]) expect(r, r).toMatch(/:\|.*rook$/);
  for (const r of [...rowAt("shatter"), ...rowAt("back")]) expect(r, r).toMatch(/:\|$/);
  // His banner by name, his two lines (as he lands by his piece, as your rook falls), the shatter's own sound.
  expect(seen.banners.some((b) => /SOUL BLADE/.test(b) && /bishop for your rook/i.test(b))).toBe(true);
  expect(seen.lines.some((l) => (STRANGER_BLADE_LINES as readonly string[]).includes(l))).toBe(true);
  expect(seen.lines.some((l) => (STRANGER_BLADE_FALL_LINES as readonly string[]).includes(l))).toBe(true);
  expect(await page.evaluate(() => ((window as any).__soundLog as string[]).some((l) => l.startsWith("strangerBladeShatter:")))).toBe(true);
  // Once a battle: no second warning by your next turns.
  expect(await page.evaluate(() => (window as any).match.boss.powers.ults)).toBe(1);
  expect(errors).toEqual([]);
});
