import { expect, type Page } from "@playwright/test";
import { asAdmin, stepsDrawn, tapInTown, test, townReady } from "./helpers.ts";
import { ZEBRA_BACK_LINES, ZEBRA_OUTSIDE_LINES, ZEBRA_TALK } from "../packages/app/src/town/shops/zebra-lines.ts";

/**
 * Rolling Dough, Don Dough's bakery (Nov 11; docs/areas/town-square.md, "Inside a shop"), on a phone and a computer, as an admin (Don
 * Dough is in the game for admins first): the guard out front and his Talk ("the boss is inside"); walk in from the town; the two
 * guards' `watch` follows you; a tapped guard and the counter zebra's Talk say he's in the back; through the door at the back left into
 * the back room (its own room) and out again; the chatter at the back table; Don's card, his Challenge alone. Then his challenge: the
 * beat (the crew stand, draw and aim at you with Fedora's line, following you as you move; Don waves them down, they lower, his
 * challenge line), the walk-out (four goons pick up the set kept in the back room and carry it out of the back door, Don and you following),
 * the front room's set-up (they come through the door) and the battle. ZEBRA_SHOTS=<dir>: the stills for the PR (and a frame every
 * 250 ms of the walk-out, `out-NN`).
 * Test hooks: the room's canvas (`data-room`, `data-part`, `data-you`, `data-ready`), `__shopAt("keeper" | "pass" | "square")`,
 * `__shopZebra()` (who's drawn, their animation, frame and how solid, who's talking, the beat's step, the chatter's place, you, the
 * walk-out's kept and carried things).
 */
test.use({ actionTimeout: 15_000 });
const SHOTS = process.env.ZEBRA_SHOTS;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

const room = (p: Page) => p.locator("canvas.town-shop-canvas");
type Fig = { name: string; anim: string; frame: number; at: [number, number]; flip: boolean };
type Out = { kept: string[]; carried: { item: string; at: [number, number]; a: number }[] };
type Zebra = { part: string; figs: Fig[]; say: { who: string; text: string } | null; beat: string | null; chatter: { exchange: number; line: number } | null; you: [number, number]; out: Out | null; alpha: Record<string, number>; over: { z: number; rows: number; from: number } | null };
/**
 * Don seated behind his table (Eric, Nov 27: "his head gets covered up"): his top drawn again just after the table (its row, 7), so the
 * table hides only his lap: his head and shoulders, at least 30 of the room's px of him (38 seated), over it.
 */
async function donOverTable(p: Page) {
  const over = (await zebra(p))?.over ?? null;
  expect(over?.z, "Don's top drawn after the table").toBe(7);
  expect(over!.rows - over!.from, "Don's head and shoulders over the table").toBeGreaterThanOrEqual(30);
}
type Hooks = {
  __townAt?: (k: string, id: string) => { x: number; y: number } | null;
  __townGlide?: (to: string) => void;
  __shopAt?: (k: string, sq?: readonly [number, number]) => { x: number; y: number } | null;
  __shopLook?: (k: string) => boolean;
  __shopZebra?: () => Zebra | null;
};
const zebra = (p: Page) => p.evaluate(() => (window as unknown as Hooks).__shopZebra?.() ?? null);
async function shopAt(p: Page, kind: "keeper" | "pass" | "square" | "guard-a" | "guard-b", sq?: readonly [number, number]) {
  const xy = await p.evaluate(([k, s]) => (window as unknown as Hooks).__shopAt?.(k as string, s as [number, number] | undefined) ?? null, [kind, sq] as const);
  if (!xy) return null;
  const cv = (await room(p).boundingBox())!;
  return { x: cv.x + xy.x, y: cv.y + xy.y };
}
async function homeAt(p: Page, kind: "home" | "boss" = "home") {
  const xy = await p.evaluate((k) => (window as unknown as Hooks).__townAt?.(k, "zebra") ?? null, kind);
  if (!xy) return null;
  const cv = (await p.locator("canvas.town-canvas").boundingBox())!;
  return { x: cv.x + xy.x, y: cv.y + xy.y };
}
/** The guard's `watch` frame for you at (x, y) (the art's rule, shop-zebra-nov10.md). */
const watchOf = (g: { at: [number, number]; face: number }, x: number, y: number) => {
  let dx = (x - g.at[0]) * g.face;
  if (y < g.at[1] - 1.5) dx -= 2;
  return Math.max(0, Math.min(4, 2 + Math.round(dx / 1.5)));
};
/** Taps a square until you stand on it (each tap once it's on screen). */
async function walkTo(p: Page, sq: readonly [number, number]) {
  await expect(async () => {
    const at = await shopAt(p, "square", sq);
    expect(at, `${sq} on screen`).not.toBeNull();
    await p.mouse.click(at!.x, at!.y);
    await expect(room(p)).toHaveAttribute("data-you", sq.join(","), { timeout: 6000 });
  }).toPass({ timeout: 30_000 });
}
/** Through the door between the rooms: a tap on it walks you there, its card's button takes you through. */
async function goThrough(p: Page, button: "Go in" | "Go out front", part: "back" | null) {
  const card = p.getByRole("dialog", { name: "Door", exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    if (!(await shopAt(p, "pass"))) {
      await p.evaluate(() => (window as unknown as Hooks).__shopLook?.("pass"));
      await p.waitForTimeout(300);
    }
    const at = await shopAt(p, "pass");
    expect(at, "the door on screen").not.toBeNull();
    await p.mouse.click(at!.x, at!.y);
    await expect(card).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await expect(card.getByRole("button")).toHaveText([button]);
  await card.getByRole("button", { name: button }).click();
  if (part) await expect(room(p)).toHaveAttribute("data-part", part, { timeout: 20_000 });
  else await expect(room(p)).not.toHaveAttribute("data-part", /./, { timeout: 20_000 });
  await expect(room(p)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
}
const shot = async (p: Page, name: string) => SHOTS && (await p.screenshot({ path: `${SHOTS}/${name}-${test.info().project.name}.png` }));

/**
 * (Dec 9, Eric: "we're accidentally loaded the whole town ... I just don't want that to happen again") The street's baked pictures asked
 * for from now on: in a room, whichever way you came in (Town.tsx `enterRoom`: by the door, a door between rooms, a challenge started
 * inside), none is. The town opened straight into a room: e2e/town-street-render.spec.ts.
 */
function streetFetches(page: Page): string[] {
  const got: string[] = [];
  page.on("request", (r) => void (/\/town-pictures\//.test(new URL(r.url()).pathname) && got.push(new URL(r.url()).pathname)));
  return got;
}

test("Rolling Dough: in, the guards watch you, the counter zebra's line, through to the back room, the chatter, Don's Challenge, and back", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await asAdmin(page);
  await page.goto("/town?sky=day");
  await townReady(page);
  // The bakery stands in an admin's town; its card is its name and Go in.
  await page.evaluate(() => (window as unknown as Hooks).__townGlide?.("zebra"));
  // (A glide's budget, as `tapInTown`'s: its step is at most 0.1 s a frame, so a slow runner's frames set its length. Dec 8, #1333.)
  await expect.poll(() => homeAt(page), { message: "the bakery comes into view", timeout: 20_000 }).not.toBeNull();
  await page.waitForTimeout(1500);
  await shot(page, "outside");
  if (SHOTS) {
    // (From above: the town's map, the bakery on South Street, clear of its neighbors.)
    const small = page.getByRole("button", { name: "Open the map" });
    if (await small.count()) {
      await small.click();
      await expect(page.getByRole("dialog", { name: "Map of the town" })).toBeVisible();
      await page.waitForTimeout(600);
      await shot(page, "map");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Map of the town" })).toHaveCount(0);
    }
  }
  // The guard out front (Eric, Nov 11), where the other homes' bosses stand: his card, Talk, "the boss is inside" (a line at random).
  const guard = page.getByRole("dialog", { name: "Bakery guard", exact: true });
  // (The tap on the frame its point came from: `tapInTown`, Nov 14.)
  await tapInTown(page, "boss", "zebra", guard);
  await expect(guard.getByRole("button")).toHaveText(["Talk"]);
  const box0 = (await guard.boundingBox())!;
  await guard.getByRole("button", { name: "Talk" }).click();
  await expect.poll(async () => ZEBRA_OUTSIDE_LINES.includes((await guard.locator(".town-card-line").textContent()) ?? ""), { message: "he says the boss is inside" }).toBe(true);
  // (His line's row was there before he spoke: the card keeps its size.)
  const box1 = (await guard.boundingBox())!;
  expect([box1.width, box1.height].map(Math.round)).toEqual([box0.width, box0.height].map(Math.round));
  await page.waitForTimeout(400);
  await shot(page, "guard-out-front");
  await page.keyboard.press("Escape");
  await expect(guard).toBeHidden();
  const card = page.getByRole("dialog", { name: "Rolling Dough", exact: true });
  await tapInTown(page, "home", "zebra", card);
  await expect(card.getByRole("button")).toHaveText(["Go in"]);
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room(page)).toHaveAttribute("data-room", "zebra");
  // (In by the door: nothing of the street's is fetched from here on, through the door to the back room and out front again.)
  const streetFiles = streetFetches(page);
  await expect(page.getByRole("heading", { name: "Rolling Dough" })).toBeVisible();
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  // The area banner (Eric's mockup, Nov 11): walked in through the door, "DON DOUGH'S" over "ROLLING DOUGH" a third down the room,
  // taps passing through it to the room (the topmost thing under its middle is the room's canvas), gone after AREA_BANNER's 2.8 s.
  const banner = page.locator(".area-banner");
  await expect(banner.locator(".area-banner-sub")).toHaveText("DON DOUGH'S");
  await expect(banner.locator(".area-banner-title")).toHaveText("ROLLING DOUGH");
  const band = (await banner.locator(".area-banner-band").boundingBox())!;
  const view = (await room(page).boundingBox())!;
  expect(band.x).toBeGreaterThanOrEqual(view.x - 1);
  expect(band.x + band.width).toBeLessThanOrEqual(view.x + view.width + 1);
  expect(band.y + band.height / 2).toBeGreaterThan(view.y + view.height * 0.2);
  expect(band.y + band.height / 2).toBeLessThan(view.y + view.height * 0.45);
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.className, [band.x + band.width / 2, band.y + band.height / 2])).toContain("town-shop-canvas");
  await expect(banner).toHaveCount(0, { timeout: 4000 });

  // The guards by the door: each on his `watch` frame for where you stand, following you as you walk in past them.
  const G = [
    { name: "guard-a", at: [8, 17.2] as [number, number], face: 1 },
    { name: "guard-b", at: [11, 17.2] as [number, number], face: -1 },
  ];
  const guardsWatch = async () => {
    const z = (await zebra(page))!;
    return G.map((g) => {
      const f = z.figs.find((x) => x.name === g.name)!;
      return f.anim === "watch" && f.frame === watchOf(g, z.you[0], z.you[1]) ? f.frame : `${f.anim} ${f.frame} (want ${watchOf(g, z.you[0], z.you[1])})`;
    });
  };
  await page.waitForTimeout(600);
  await shot(page, "front-door");
  const seen = new Set<string>();
  const first = await guardsWatch();
  first.forEach((f) => expect(typeof f, String(f)).toBe("number"));
  seen.add(first.join(","));
  await walkTo(page, [10, 13]);
  await expect.poll(async () => (await guardsWatch()).every((f) => typeof f === "number"), { message: "they watch you there" }).toBe(true);
  seen.add((await guardsWatch()).join(","));
  expect(seen.size, "their look changed as you walked past them").toBeGreaterThan(1);
  await shot(page, "front");

  // A guard you tap tells you he's in the back (Eric, Nov 11), in a bubble; you stay where you are.
  // (Where he's drawn is read and tapped in one go, again until he speaks. Tapped once the camera rests on you, where a computer shows
  // only his top half: before, his tap point was his middle, off screen there, and the check passed only while the camera still moved.)
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shopCam?: () => { focus: number[] } | null }).__shopCam?.()?.focus.join(",")), { message: "the camera rests on you" }).toBe("10,13");
  await expect(async () => {
    const gb = await shopAt(page, "guard-b");
    expect(gb, "the guard is drawn").not.toBeNull();
    await page.mouse.click(gb!.x, gb!.y);
    await expect.poll(async () => (await zebra(page))?.say?.who, { message: "the guard says he's in the back", timeout: 3000 }).toBe("guard-b");
  }).toPass({ timeout: 20_000 });
  expect(ZEBRA_BACK_LINES).toContain((await zebra(page))!.say!.text);
  await expect(room(page)).toHaveAttribute("data-you", "10,13");
  await shot(page, "guard-line");

  // The counter zebra: Talk has him say he's in the back too (no crate yet).
  await expect.poll(() => shopAt(page, "keeper"), { message: "the counter zebra is drawn" }).not.toBeNull();
  const k = (await shopAt(page, "keeper"))!;
  await page.mouse.click(k.x, k.y);
  const keeper = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(keeper).toBeVisible({ timeout: 15_000 });
  await keeper.getByRole("button", { name: "Talk" }).click();
  await expect.poll(async () => (await zebra(page))?.say, { message: "he says a line" }).toMatchObject({ who: "keeper" });
  expect(ZEBRA_BACK_LINES).toContain((await zebra(page))!.say!.text);
  await page.keyboard.press("Escape");

  // Through the door at the back left: the back room, its own room (dim: the night tone).
  await goThrough(page, "Go in", "back");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "night");
  // (Through the door between rooms: the banner again, the back room's.)
  await expect(page.locator(".area-banner .area-banner-sub")).toHaveText("BACK ROOM");
  await expect(room(page)).toHaveAttribute("data-you", "4,9");
  const back = (await zebra(page))!;
  expect(back.figs.map((f) => f.name).sort()).toEqual(["crew-c", "crew-d", "crew-e", "don"]);
  await donOverTable(page);
  // The chatter: a line in a bubble within a few seconds, the speaker on his talking (or arguing, scoffing) loop, the rest listening.
  await expect.poll(async () => (await zebra(page))?.say?.who ?? null, { message: "someone at the table talks", timeout: 8000 }).not.toBeNull();
  const z1 = (await zebra(page))!;
  const speaker = z1.figs.find((f) => f.name === z1.say!.who)!;
  expect(["sitTalk", "sitArgue", "sitScoff"]).toContain(speaker.anim);
  for (const f of z1.figs.filter((x) => x.name !== z1.say!.who)) expect(["sitListen", "sitPuff"]).toContain(f.anim);
  await shot(page, "back");

  // Walking round to the table's end (Eric, Nov 11, his iPhone: the table and its board ghosted there, dark patches on the floor):
  // every frame, walking and at rest, the floor's tiles lie in the floor (the pieces standing: the walls, the furniture), and nothing but
  // the door and the near wall goes see-through over you. (Before: 196 tiles stood up too, the table and rug tiles see-through.)
  type Still = { ups: number; ghosts: string[]; at?: number };
  await page.evaluate(() => {
    const w = window as unknown as { __ups: Still[]; __upsOn: boolean; __shopStill?: () => Still | null };
    w.__ups = [];
    w.__upsOn = true;
    const tick = () => {
      const s = w.__shopStill?.();
      if (s) w.__ups.push({ ups: s.ups, ghosts: s.ghosts, at: performance.now() });
      if (w.__upsOn) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await walkTo(page, [8, 6]);
  await page.waitForTimeout(600);
  const ups = await page.evaluate(() => {
    const w = window as unknown as { __ups: Still[]; __upsOn: boolean };
    w.__upsOn = false;
    return w.__ups;
  });
  // (Sampled by the clock, not by a count of frames. Until Dec 9 this asked for over 30 frames, half a second at 60 a second; a room's
  // frames on a software GPU are about 100 ms apart since the room is drawn by the engine: 30 were seen once, locally, under load.)
  expect(ups.length, "frames sampled").toBeGreaterThanOrEqual(5);
  expect(ups.at(-1)!.at! - ups[0]!.at!, "frames sampled over the walk, half a second or more").toBeGreaterThanOrEqual(500);
  expect(Math.max(...ups.map((u) => u.ups)), "pieces standing in a frame").toBeLessThan(60);
  expect([...new Set(ups.flatMap((u) => u.ghosts))].filter((n) => !["bdoor", "bhem", "bhem-post"].includes(n)), "see-through over you").toEqual([]);
  // (From the table's end too.)
  await donOverTable(page);
  await shot(page, "back-table-end");

  // His card at the table's foot: his Challenge alone (Eric, Nov 11: "we don't need the talk button").
  await walkTo(page, [8, 7]);
  const don = page.getByRole("dialog", { name: "Don Dough", exact: true });
  await expect(don).toBeVisible({ timeout: 15_000 });
  await expect(don.getByRole("button")).toHaveText(["Challenge"]);
  await expect(don.getByRole("button", { name: "Challenge" })).toBeEnabled();
  await expect(don).not.toContainText("Talk");
  await shot(page, "don-card");
  await page.keyboard.press("Escape");

  // Back out front: you arrive just inside the back door.
  await goThrough(page, "Go out front", null);
  await expect(room(page)).toHaveAttribute("data-you", "4,7");
  expect(streetFiles, "none of the street's pictures is fetched in the bakery's rooms: in by the door, through to the back room, out front again").toEqual([]);
  expect(errors).toEqual([]);
});

/** The crew's aim at you at (x, y): the scene's rule (zebra-scene.ts aimAt; SHOP_FEEL.zebra.beat), its angle's index and side. */
const AIM_ANGLES = [0, 10, 20, 30, 40];
const aimOf = (at: [number, number], x: number, y: number) => {
  const dx = x - at[0];
  const deg = (Math.atan2((y - at[1]) * 0.8 + 0.7, Math.max(0.25, Math.abs(dx))) * 180) / Math.PI;
  let i = 0;
  for (let k = 1; k < AIM_ANGLES.length; k++) if (Math.abs(AIM_ANGLES[k]! - deg) < Math.abs(AIM_ANGLES[i]! - deg)) i = k;
  return { i, flip: dx < 0 };
};
/** The crew's aim as the beat's frames drew it (the walk-in's check). */
type Aim = { east: string[]; west: string[]; bad: string[]; last: number; westAt: Record<string, number> };
const CREW: Record<string, [number, number]> = { "crew-c": [5.15, 5.06], "crew-d": [6.15, 5.06], "crew-e": [7.15, 5.06] };

test("Rolling Dough: Challenge plays the beat (the crew aim at you, following you), the walk-out from the back room, the set-up in the front room, and the battle against Don Dough", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (The music's log, and its files' fetches: Don's theme plays from walking in, carried through his splash into the battle.)
  await page.addInitScript(() => void ((window as unknown as { __soundLog: string[] }).__soundLog = []));
  const themeGets: string[] = [];
  page.on("request", (r) => void (new URL(r.url()).pathname.startsWith("/music/zebra") && themeGets.push(new URL(r.url()).pathname)));
  await asAdmin(page);
  await page.goto("/town?sky=day");
  await townReady(page);
  // (`tapInTown` glides to the bakery itself, with a glide's budget: Dec 8, #1333, a glide of our own here first waited the default 5 s
  // and CI's phone, a frame every 0.4 to 0.8 s, glides at a step of 0.1 s a frame. docs/decisions/2026-12-08-glide-budget.md.)
  const card = page.getByRole("dialog", { name: "Rolling Dough", exact: true });
  await tapInTown(page, "home", "zebra", card);
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  // (Nothing of the street's is fetched from here on: in the back room, and in the front room his challenge opens.)
  const streetFiles = streetFetches(page);
  await goThrough(page, "Go in", "back");
  await walkTo(page, [8, 7]);
  const don = page.getByRole("dialog", { name: "Don Dough", exact: true });
  await expect(don).toBeVisible({ timeout: 15_000 });
  // (Every frame from here, in the page: the back room's walk-out (the set kept, what's carried, who fades through the door), the
  // front room's goons (where each carrier is first drawn), Beanie's line, and which wipe covers the screen.)
  await page.evaluate(([CREW, ANGLES]) => {
    type Z = { part: string; drawnAt: number; youDrawn: [number, number]; beat: string | null; say: { text: string } | null; figs: { name: string; anim: string; frame: number; flip: boolean; at: [number, number] }[]; out: { kept: string[]; carried: { item: string; a: number }[]; fades: Record<string, number> } | null };
    const w = window as unknown as {
      __zb: { crew: boolean; storm: boolean; wipe: boolean; outOn: boolean; kept: number[]; carried: string[]; faded: string[]; frontFirst: Record<string, { drawn: number; gap: number | null; from: number; same: boolean }>; frontAt: number | null; aim: Aim; steps: { step: string; first: number; last: number }[]; lengths: [string, number][] | null; lines: string[] };
      __shopIntro?: () => { crewLine?: boolean } | null;
      __shopZebra?: ((t?: undefined) => (Z & { steps: [string, number][] | null }) | null) & ((t: number) => { figs: Z["figs"] } | null);
    };
    w.__zb = { crew: false, storm: false, wipe: false, outOn: false, kept: [], carried: [], faded: [], frontFirst: {}, frontAt: null, aim: { east: [], west: [], bad: [], last: 0, westAt: {} }, steps: [], lengths: null, lines: [] };
    const look = () => {
      const z = w.__shopZebra?.();
      const b = w.__zb;
      // (The beat's steps and lines, from its start: until its first frame the hook can still report the chatter line that was up. Each
      // step with its first and last frame on the page's clock, and each step's length: a step is skipped only by a page drawing nothing.
      // The frame is the one that drew it (`drawnAt`): this look comes before the room draws, so the frame that ended a stall still
      // says the step before the stall, Dec 22.)
      if (z?.part === "back" && z.beat) {
        const now = z.drawnAt;
        const at = b.steps[b.steps.length - 1];
        if (at?.step === z.beat) at.last = now;
        else b.steps.push({ step: z.beat, first: now, last: now });
        b.lengths ??= z.steps;
      }
      if (z?.part === "back" && z.beat && z.say && b.lines[b.lines.length - 1] !== z.say.text) b.lines.push(z.say.text);
      // (Every frame of the beat the crew aim in: each roll at you as you stood in that same frame (`youDrawn`), facing your side; and when
      // you first stood west of each. Dec 15: read once after the walk, a loaded page's walk outlasted the aim, about 4 s.)
      if (z?.part === "back" && z.beat) {
        for (const [n, at] of Object.entries(CREW)) {
          const f = z.figs.find((x) => x.name === n);
          const dx = z.youDrawn[0] - at[0];
          if (dx < 0 && !(n in b.aim.westAt)) b.aim.westAt[n] = z.drawnAt;
          if (f?.anim !== "aimAt") continue;
          const deg = (Math.atan2((z.youDrawn[1] - at[1]) * 0.8 + 0.7, Math.max(0.25, Math.abs(dx))) * 180) / Math.PI;
          let i = 0;
          for (let k = 1; k < ANGLES.length; k++) if (Math.abs(ANGLES[k]! - deg) < Math.abs(ANGLES[i]! - deg)) i = k;
          b.aim.last = z.drawnAt;
          if (Math.floor(f.frame / 8) !== i || f.flip !== dx < 0) b.aim.bad.push(`${n} ${f.frame} ${f.flip} (want ${i * 8}+ ${dx < 0}) at ${z.youDrawn.map((v) => v.toFixed(2))}`);
          else {
            const side = f.flip ? b.aim.west : b.aim.east;
            if (!side.includes(n)) side.push(n);
          }
        }
      }
      if (z?.part === "back" && z.out) {
        b.outOn = true;
        if (b.kept[b.kept.length - 1] !== z.out.kept.length) b.kept.push(z.out.kept.length);
        for (const q of z.out.carried) if (!b.carried.includes(q.item)) b.carried.push(q.item);
        // (Who fades through the door, as the walk-out decides it: a fade lasts about 140 ms, and CI's phone can draw a frame every 0.4 to
        // 0.8 s, so the frames drawn can step over one; Dec 11.)
        b.faded = Object.keys(z.out.fades);
      }
      if (z?.part === "front") {
        // (Each carrier's first frame drawn, by the frame's own moment (`drawnAt`: a read can come before the frame's drawing). Drawn
        // already through the door, as a slow page's frames come a few hundred ms apart and he's behind it about 140 ms: where the
        // scene's clock had him between the frame before and that one (`__shopZebra(t)`, every 10 ms), and that it's what was drawn.)
        for (const f of z.figs) {
          if (f.anim !== "carry" || f.name in b.frontFirst) continue;
          const came = (t: number) => w.__shopZebra?.(t)?.figs.find((x) => x.name === f.name && x.anim === "carry")?.at[1];
          let from = f.at[1];
          if (from >= 6 && b.frontAt !== null) {
            from = NaN;
            for (let t = b.frontAt; t <= z.drawnAt && Number.isNaN(from); t += 10) from = came(t) ?? NaN;
          }
          b.frontFirst[f.name] = { drawn: f.at[1], gap: b.frontAt === null ? null : Math.round(z.drawnAt - b.frontAt), from, same: came(z.drawnAt) === f.at[1] };
        }
        b.frontAt = z.drawnAt;
      }
      if (w.__shopIntro?.()?.crewLine) b.crew = true;
      if (document.querySelector(".boss-storm")) b.storm = true;
      if (document.querySelector(".boss-wipe")) b.wipe = true;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, [CREW, AIM_ANGLES] as const);
  // His Challenge: his card steps aside and the beat plays (no other button).
  await expect(don.getByRole("button")).toHaveText(["Challenge"]);
  await don.getByRole("button", { name: "Challenge" }).click();
  await expect(don).toBeHidden();
  // The aim follows you: at the table's foot (east of them) each faces east, his roll at your angle; walk west of them, and each turns
  // west, his roll at your new angle.
  const aiming = async (want: "east" | "west") => {
    const z = (await zebra(page))!;
    const out: string[] = [];
    for (const [n, at] of Object.entries(CREW)) {
      const f = z.figs.find((x) => x.name === n)!;
      const a = aimOf(at, z.you[0], z.you[1]);
      const ok = f.anim === "aimAt" && Math.floor(f.frame / 8) === a.i && f.flip === a.flip && f.flip === (want === "west");
      out.push(ok ? "ok" : `${n} ${f.anim} ${f.frame} ${f.flip} (want ${a.i * 8}+ ${a.flip})`);
    }
    return out.join(", ");
  };
  await expect.poll(() => aiming("east"), { message: "they aim at you at the table's foot", timeout: 8000, intervals: [100] }).toBe("ok, ok, ok");
  await shot(page, "aim-east");
  await walkTo(page, [4, 8]);
  if (SHOTS) await expect.poll(() => aiming("west"), { message: "they turn and aim at you by the door", timeout: 3000, intervals: [100] }).toBe("ok, ok, ok");
  await shot(page, "aim-west");
  // The rest of the beat: Don's "Relax", they lower, his challenge line; then the walk-out (you're walked out of the door last).
  await expect.poll(async () => (await zebra(page))?.beat, { message: "the beat plays through", timeout: 20_000 }).toBe("done");
  // (His theme downloading from his Challenge (Eric, Nov 29), so it's ready by his splash: until Dec 2 only the splash fetched it.)
  await expect.poll(() => [...themeGets].sort(), { message: "his theme fetched as you challenge him" }).toEqual(["/music/zebra-intro.mp3", "/music/zebra-loop.mp3"]);
  await expect.poll(async () => (await zebra(page))?.out?.kept.length ?? -1, { message: "the walk-out starts" }).toBeGreaterThanOrEqual(0);
  // (The stills, and for the GIF a frame every 250 ms, until the room changes.)
  for (let k = 0; SHOTS && k < 40; k++) {
    if ((await room(page).getAttribute("data-part")) !== "back") break;
    await page.screenshot({ path: `${SHOTS}/out-${String(k).padStart(2, "0")}-${test.info().project.name}.png` });
    await page.waitForTimeout(150);
  }
  // Through the door: the front room, the challenge (its set-up, his intro), then the battle.
  await expect(room(page)).not.toHaveAttribute("data-part", /./, { timeout: 20_000 });
  await page.waitForTimeout(1200);
  await shot(page, "front-setup");
  // (Arriving by his challenge: no area banner.)
  await expect(page.locator(".area-banner"), "no banner arriving by the challenge").toHaveCount(0);
  await expect(page.getByRole("status", { name: /^Don Dough, threat/ }), "the battle against Don Dough").toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("group", { name: "Don Dough's oven timers" })).toBeAttached();
  await shot(page, "challenge-battle");
  // His theme: not as you walk in (Eric, Nov 23: "walking into a building no longer triggers the boss's music"; the town's carries on
  // inside), started by his splash (Nov 11) and carried into the battle: no restart, fetched once. (Polled: on a slow runner the theme's
  // decode can land after the battle shows under the splash; the battle carries it on from then, Nov 24.)
  const music = () => page.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.filter((l) => l.startsWith("music:")));
  await expect.poll(async () => (await music()).filter((l) => !l.startsWith("music:level") && !l.startsWith("music:load") && !l.startsWith("music:town:")), { timeout: 5000 }).toEqual(["music:splash:zebra", "music:carry:zebra"]);
  const musicLog = await music();
  // (The town's own theme, Nov 15: started in the street, carried on through his rooms, given way only to his splash.)
  const splashAt = musicLog.indexOf("music:splash:zebra");
  expect(musicLog.slice(0, splashAt).filter((l) => l === "music:town:start" || l === "music:town:end")).toEqual(["music:town:start", "music:town:end"]);
  // (Each piece once: fetched as his challenge started (Eric, Nov 29: the town fetches no boss's theme ahead), not before.)
  expect(themeGets.sort()).toEqual(["/music/zebra-intro.mp3", "/music/zebra-loop.mp3"]);
  const zb = await page.evaluate(() => (window as unknown as { __zb: { crew: boolean; storm: boolean; wipe: boolean; outOn: boolean; kept: number[]; carried: string[]; faded: string[]; frontFirst: Record<string, { drawn: number; gap: number | null; from: number; same: boolean }>; frontAt: number | null; aim: Aim; steps: { step: string; first: number; last: number }[]; lengths: [string, number][] | null; lines: string[] } }).__zb);
  // The beat, in order: they stand, draw and aim with Fedora's line, Don's "Relax", they lower, his challenge line. (Every step drawn,
  // unless the page drew no frame for longer than it lasts: the beat keeps to the clock and skips it, as every screen would. Dec 11, two
  // PR runs on slow runners. "done" lasts, so it's always drawn.)
  const steps = stepsDrawn(zb.steps, [...(zb.lengths ?? []), ["done", Infinity]]);
  expect(steps, `the steps drawn: ${JSON.stringify(zb.steps.map((s) => [s.step, Math.round(s.first), Math.round(s.last)]))}`).toEqual(["stand", "draw", "aim", "relax", "lower", "challenge", "done"]);
  expect(zb.lines).toEqual([ZEBRA_TALK.draw.text, ZEBRA_TALK.relax.text, ZEBRA_TALK.challenge.text]);
  // The aim followed you: every frame they aimed, each roll at you and facing your side; each aimed east at the table's foot, then turned
  // and aimed west once you were west of him. (A slow page's walk can reach the door only after they've lowered: then the frames say you
  // first stood west of him after his last aimed frame.)
  expect(zb.aim.bad, "each roll at you, every frame").toEqual([]);
  expect([...zb.aim.east].sort(), "they aim at you at the table's foot").toEqual(Object.keys(CREW).sort());
  for (const n of Object.keys(CREW)) {
    const late = zb.aim.westAt[n] !== undefined && zb.aim.westAt[n]! > zb.aim.last;
    expect(zb.aim.west.includes(n) || late, `${n} turns and aims at you by the door: ${JSON.stringify({ westAt: zb.aim.westAt[n], lastAim: zb.aim.last })}`).toBe(true);
  }
  // The walk-out: all four kept in the back room, picked up one by one, each carried, every goon and Don fading out through the door.
  expect(zb.outOn).toBe(true);
  expect(zb.kept[0]).toBe(4);
  expect(zb.kept[zb.kept.length - 1]).toBe(0);
  expect([...zb.kept].sort((a, b) => b - a)).toEqual(zb.kept);
  expect([...zb.carried].sort()).toEqual(["board", "bossChair", "table", "youChair"]);
  expect([...zb.faded].sort()).toEqual(["crew-c", "crew-d", "crew-e", "don", "guard-a"]);
  // The front room: each carrier comes through the back door, first behind it (row 6): nobody pops in. First drawn there; or, drawn
  // first already through it, behind it by the scene's clock between that frame and the one before (Dec 15: a desktop under load drew
  // 120 to 570 ms apart), and drawn where the clock has him.
  expect(Object.keys(zb.frontFirst).sort()).toEqual(["crew-c", "crew-d", "crew-e", "guard-a"]);
  for (const [n, q] of Object.entries(zb.frontFirst)) {
    expect(q.from, `${n}: ${JSON.stringify(q)}`).toBeLessThan(6);
    expect(q.drawn < 6 || (q.gap !== null && q.same), `${n} drawn through the door after a frame before it, where the clock has him: ${JSON.stringify(q)}`).toBe(true);
  }
  expect({ crew: zb.crew, storm: zb.storm, wipe: zb.wipe }, "Beanie's line, then his bread splash as the wipe").toEqual({ crew: true, storm: true, wipe: false });
  expect(streetFiles, "none of the street's pictures is fetched in his rooms or as his challenge opens the front room").toEqual([]);
  expect(errors).toEqual([]);
});
