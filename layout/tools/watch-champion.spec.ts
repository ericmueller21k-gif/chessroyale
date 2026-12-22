import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, bossAloneFromHome, localSql, openBossRaid, tapInTown, test } from "../../e2e/helpers.ts";
import { phase, playQuiet, yourMove } from "../../e2e/boss-battle.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * A champion's own effects on the board, a frame at a time: his Strike's three hits on the boss's king, his Play move on a square in the
 * middle and on both side edges, and his "can't" with no charges left; in a solo boss battle, a raid and a tower floor, at every size.
 * The page's clock stands still for each picture. Each frame also says how far the shapes pass the window and from where to where they go.
 * WATCH_CHAMPION=ninja (or "god-king"), WATCH_CHROMAS=",stained-glass", WATCH_MODES="solo,raid,tower", WATCH_SPOTS="middle,left,right,corner,far"; STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const WHO = process.env.WATCH_CHAMPION ?? "ninja";
const CHROMAS = (process.env.WATCH_CHROMAS ?? ",stained-glass").split(",");
const MODES = (process.env.WATCH_MODES ?? "solo,raid,tower").split(",");
/** WATCH_JUST=cant: only his "can't". */
const JUST_CANT = process.env.WATCH_JUST === "cant";
test.describe.configure({ mode: "parallel" });
const A_MOVE = { wait: { settle: false }, from: "runner", want: ["e2e4", "d2d4", "g1f3", "b1c3", "e2e3", "d2d3"], timeout: 45_000 } as const;
const SPOTS = {
  middle: [["r1bqkbnr/pppppppp/8/3n4/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1", "d5b4"], ["rnbqkbnr/pppppppp/8/8/3N4/8/PPPPPPPP/RNBQKB1R w KQkq - 0 1", "d4b5"]],
  left: [["r1bqkb1r/pppppppp/8/n6n/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1", "h5f4"], ["rnbqkbnr/pppppppp/8/8/N6N/8/PPPPPPPP/R1BQKB1R w KQkq - 0 1", "a4c5"]],
  right: [["r1bqkb1r/pppppppp/8/n6n/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1", "a5c4"], ["rnbqkbnr/pppppppp/8/8/N6N/8/PPPPPPPP/R1BQKB1R w KQkq - 0 1", "h4f5"]],
  // (The bottom left and the top right corners, from the crowd's side.)
  corner: [["rnbqkb2/pppppp1r/8/8/8/8/PPPPPPPP/RNBQKBNR b KQ - 0 1", "h7h8"], ["rnbqkbnr/pppppppp/8/8/8/8/R1PPPPPP/2BQKBNR w Kkq - 0 1", "a2a1"]],
  far: [["rnbqkbnr/pppppppp/8/8/8/8/r1PPPPPP/2BQKBNR b Kkq - 0 1", "a2a1"], ["rnbqkb2/pppppp1R/8/8/8/8/PPPPPPP1/RNBQKBN1 w Qq - 0 1", "h7h8"]],
} as const;
type Spot = keyof typeof SPOTS;

/** The page's clock, which can be stopped (`__hold`), and stops by itself as the first shape of an effect is drawn. */
const clock = () => {
  const w = window as any;
  const real = Date.now.bind(Date);
  w.__lag = 0;
  w.__hold = null;
  Date.now = () => w.__hold ?? real() - w.__lag;
  w.__go = () => { if (w.__hold !== null) { w.__lag = real() - w.__hold; w.__hold = null; } };
  const look = () => {
    if (w.__arm && document.querySelector(".kc-fx > *")) { w.__arm = false; w.__hold = Date.now(); }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const step = (page: Page, ms: number) => page.evaluate((d) => new Promise<void>((r) => { (window as any).__hold += d; requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r()))); }), ms);
const shapes = (page: Page) =>
  page.evaluate(() => {
    const R = (b: DOMRect) => [b.left, b.top, b.right, b.bottom].map(Math.round);
    const all = [...document.querySelectorAll<SVGGraphicsElement>(".kc-fx polygon, .kc-fx path, .kc-fx circle, .kc-fx line")].map((e) => e.getBoundingClientRect()).filter((b) => b.width || b.height);
    const board = document.querySelector(".board-wrap .board, .board-wrap")!.getBoundingClientRect();
    if (!all.length) return { board: R(board), fx: null };
    const u = [Math.min(...all.map((b) => b.left)), Math.min(...all.map((b) => b.top)), Math.max(...all.map((b) => b.right)), Math.max(...all.map((b) => b.bottom))];
    return { board: R(board), fx: u.map(Math.round), pastWindow: Math.round(Math.max(0, -u[0]!, -u[1]!, u[2]! - innerWidth, u[3]! - innerHeight)), champion: document.querySelector("[data-champion]")?.getAttribute("data-champion") ?? "god-king", look: document.querySelector("[data-look]")?.getAttribute("data-look") };
  });

for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const mode of MODES)
    for (const chroma of mode === "solo" ? CHROMAS : CHROMAS.slice(0, 1))
      test(`${WHO} ${chroma || "own"} ${mode} on ${v.label} (${THEME})`, async ({ browser }) => {
        test.setTimeout(330_000);
        const page = await (await viewportContext(browser, v)).newPage();
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.addInitScript(clock);
        const name = `c-${mode}-${chroma || "own"}`;
        const q = `debug&nolanding&laststand=0&clock=60&champion=${WHO}${chroma ? `&chroma=${chroma}` : ""}`;
        const out: Record<string, unknown> = {};
        if (mode === "solo") {
          await page.goto(`/?${q}&boss=gingerbread`);
          await bossAloneFromHome(page);
        } else if (mode === "raid") {
          await asAdmin(page);
          await page.goto(`/?${q}&pace=quick&boss=gingerbread`);
          await openBossRaid(page);
          await page.getByRole("button", { name: /^Play with bots/ }).click();
        } else {
          if (v.id.startsWith("small-window")) await page.setViewportSize({ width: 1366, height: 768 });
          await page.goto(`/town?${q}&pace=quick&sky=day`);
          await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
          const user = await page.evaluate(async () => {
            await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
            return (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string;
          });
          await localSql(page, "UPDATE tower_runs SET floor = 2, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["clown", "tiger"]], deck: [], decks: 1 }), user);
          const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
          await card.getByRole("button", { name: "Go in" }).click();
          const room = page.locator("canvas.town-shop-canvas");
          await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
          const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
          await expect(async () => {
            if (await clerk.isVisible()) return;
            const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
            const cv = xy && (await room.boundingBox());
            expect(cv).toBeTruthy();
            await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y);
            await expect(clerk).toBeVisible({ timeout: 5000 });
          }).toPass({ timeout: 25_000 });
          await clerk.getByRole("button", { name: "Continue: floor 2" }).click();
        }
        await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
        if (v.id.startsWith("small-window")) await page.setViewportSize({ width: v.width, height: v.height });
        await yourMove(page, { timeout: 60_000 });
        await page.waitForTimeout(1200);
        const shot = async (tag: string) => {
          await page.screenshot({ path: `${OUT}/${name}-${tag}--${v.id}.png`, scale: "css" });
          out[tag] = await shapes(page);
        };
        const charge = (n: number) => page.evaluate((k) => { const m = (window as any).match; if (m.runner?.state?.boss) { m.runner.state = { ...m.runner.state, boss: { ...m.runner.boss, kingCharges: k } }; m.emit(); } }, n);
        const act = async (strike: boolean, tag: string, steps: number[], spot?: Spot) => {
          await charge(3);
          await expect.poll(() => page.evaluate((s) => { const m = (window as any).match; return m.kingCan ? m.kingCan(s) : m.phase.kind === "play"; }, strike), { timeout: 60_000 }).toBe(true);
          await page.evaluate(([s, spots]) => {
            const w = window as any, m = w.match;
            if (spots && !Object.getOwnPropertyDescriptor(m, "phase")?.set) {
              let p = m.phase;
              Object.defineProperty(m, "phase", { configurable: true, get: () => p, set: (n) => {
                if (w.__spots && n?.kind === "reveal" && n.mine?.king) {
                  const [fen, mv] = w.__spots[n.mine.fenBefore.split(" ")[1] === "b" ? 0 : 1];
                  n = { ...n, mine: { ...n.mine, fenBefore: fen, result: { ...n.mine.result, playedMove: mv, players: n.mine.result.players.map((q: any) => (q.move === n.mine.result.playedMove ? { ...q, move: mv } : q)) } } };
                }
                p = n;
              } });
            }
            w.__spots = spots;
            w.__arm = true;
            m.callKing(s);
          }, [strike, spot ? SPOTS[spot] : null] as const);
          await expect.poll(() => page.evaluate(() => (window as any).__hold !== null), { timeout: 40_000, intervals: [50] }).toBe(true).catch((e) => { console.log(`${name} ${v.id} ${tag}:`, errors.slice(0, 3)); throw e; });
          let at = 0;
          for (const [i, s] of steps.entries()) {
            await step(page, s - at);
            at = s;
            await shot(`${tag}${i + 1}`);
          }
          await page.evaluate(() => (window as any).__go());
          await expect(page.locator(".king-command-fx")).toHaveCount(0, { timeout: 30_000 });
        };
        // (From the first shape: a hit's is 60 ms before it lands, the next 450 ms after it.)
        if (!JUST_CANT) await act(true, "strike", [30, 110, 560, 1010, 1130]);
        if (JUST_CANT) {
          // (Straight to his "can't".)
        } else if (mode === "solo") {
          for (const spot of (process.env.WATCH_SPOTS ?? "middle,left,right").split(",") as Spot[]) await act(false, spot, [70, 150, 260], spot), await yourMove(page, { timeout: 90_000 });
        } else {
          await yourMove(page, { timeout: 90_000 });
          const spots = (process.env.WATCH_SPOTS?.split(",") ?? []) as Spot[];
          if (!spots.length || mode === "tower") await act(false, "move", [70, 150, 260]), await yourMove(page, { timeout: 90_000 });
          // (WATCH_SPOTS set: those squares too. A raid's server gives three charges, one of them the Strike's: the last two spots only.)
          for (const spot of mode === "raid" ? spots.slice(-2) : spots) await act(false, spot, [70, 150, 260], spot), await yourMove(page, { timeout: 90_000 });
        }
        // No charges left: his "can't" when he's tapped.
        await charge(0);
        await page.waitForTimeout(700);
        const unit = page.locator(".gk-unit-btn").first();
        if (await page.locator(".gk-unit.spent").count()) {
          // (The pose is shorter than a picture takes: the clock stands still as he's tapped, and moves by hand.)
          await page.evaluate(() => { const w = window as any; w.__hold = Date.now(); });
          await unit.click();
          for (const [i, ms] of [120, 120, 160].entries()) {
            await step(page, ms);
            const said = await page.evaluate(() => [document.querySelector(".gk-unit [data-anim]")?.getAttribute("data-anim"), document.querySelector(".gk-unit")?.className, document.querySelector(".gk-bubble")?.textContent]);
            await shot(`cant${i + 1}`);
            out[`cant${i + 1}`] = said;
          }
          await page.evaluate(() => (window as any).__go());
        } else out.cant = "not spent";
        writeFileSync(`${OUT}/${name}--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1));
        await page.context().close();
      });
