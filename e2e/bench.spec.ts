import { expect, type Page } from "@playwright/test";
import { BENCH } from "@chessroyale/core";
import { asAdmin, test } from "./helpers.ts";

/** Fair play's bench (/bench, admins only; docs/fairplay-bench.md): a game on the real 1 v 1 screen, its moves timed, and the numbers copied. */
type Kept = { id: string; runs: Record<"own" | "copy", { moves: string[]; mine: { ply: number; ms: number; touch: number | null; touches: number; drag: boolean; line: number | null }[] }[]> };
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("hunchess.bench") ?? "null")) as Promise<Kept | null>;

/** A game kept from before, so the page has both kinds without playing 50 moves here. */
const game = (kind: string, ms: number) => {
  const plies = Array.from({ length: BENCH.moves }, (_, i) => 2 * i);
  return { kind, you: "w", control: BENCH.control, bot: 1500, moves: plies.flatMap(() => ["e2e4", "e7e5"]), sans: plies.flatMap(() => ["e4", "e5"]), times: [], mine: plies.map((ply) => ({ ply, ms, clock: 200_000, touch: ms - 300, touches: 2, pre: false, away: 0, aways: 0, drag: false, line: 40 })) };
};
const both = { v: 1, id: "123456", first: "own", side: "w", device: "touch", second: "device", level: "1200–1800", missed: "", runs: { own: [game("own", 2_500)], copy: [game("copy", 7_500)] } };

test("only for admins: anyone else's /bench is home", async ({ page }) => {
  await page.route("**/api/auth/config", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), testSwitches: false } });
  });
  await page.goto("/bench");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".bn")).toHaveCount(0);
});

test("a game on the real 1 v 1 screen: your moves' times are kept on the device, and nothing about the game is sent", async ({ page }) => {
  test.setTimeout(150_000);
  await asAdmin(page);
  await page.addInitScript((k) => localStorage.getItem("hunchess.bench") ?? localStorage.setItem("hunchess.bench", k), JSON.stringify({ ...both, level: "", runs: { own: [], copy: [] } }));
  await page.goto("/bench?moves=2");
  const play = page.getByRole("button", { name: "Play", exact: true });
  await expect(play.first()).toBeDisabled();
  await page.getByRole("radio", { name: "1200–1800" }).click();
  // (A slow line: the game is kept only once the last move's delay is in.)
  await page.route("**/api/auth/config", (r) => new Promise((go) => setTimeout(go, 2_000)).then(() => r.continue()));
  const sent: string[] = [];
  page.on("request", (r) => void (r.method() !== "GET" && sent.push(new URL(r.url()).pathname)));
  await play.first().click();
  const board = page.locator("[data-board]").first();
  const tap = async (sq: string) => {
    const b = await board.boundingBox({ timeout: 1_000 }).catch(() => null);
    if (!b) return;
    const s = b.width / 8;
    await page.mouse.click(b.x + (sq.charCodeAt(0) - 96.5) * s, b.y + (8.5 - Number(sq[1])) * s);
  };
  // (No vote: the countdown, then your first move's window.)
  await expect(page.getByText(/your first move|first move/i).first()).toBeVisible({ timeout: 60_000 });
  await tap("a2");
  await tap("a3");
  // (The bot has answered once it's your move again; an a-pawn's two quiet steps are legal whatever it played.)
  await expect(page.locator(".hb-board .last-move").first()).toBeVisible();
  await expect
    .poll(
      async () => {
        const games = (await kept(page))!.runs.own.length;
        // (The page comes back once the game is kept: no board to tap.)
        if (!games && (await board.isVisible())) await tap("a3").then(() => tap("a4"));
        return games;
      },
      { timeout: 60_000, intervals: [1_000] },
    )
    .toBe(1);
  const run = (await kept(page))!.runs.own[0]!;
  expect(run.mine.map((m) => m.ply)).toEqual([0, 2]);
  expect(run.moves.filter((_, i) => i % 2 === 0).slice(0, 2)).toEqual(["a2a3", "a3a4"]);
  for (const m of run.mine) {
    expect(m.ms).toBeGreaterThan(0);
    expect(m.drag).toBe(false);
    expect(m.line, "the line's delay, asked with the move").toBeGreaterThanOrEqual(0);
  }
  expect(run.mine[0]!.touches).toBe(2);
  expect(sent.filter((s) => /1v1|results|fairplay|judge|quests/.test(s))).toEqual([]);
  // Back on the page, the other kind can be played, and one kind alone can be copied already.
  await expect(page.getByRole("button", { name: "Copy the numbers" })).toBeEnabled();
  await expect(play).toBeEnabled();
});

test("both kinds side by side, then one button copies the numbers, with no name in them", async ({ page, context }) => {
  await asAdmin(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  await page.addInitScript((k) => localStorage.getItem("hunchess.bench") ?? localStorage.setItem("hunchess.bench", k), JSON.stringify(both));
  await page.goto("/bench");
  const row = page.locator(".bn-table tr", { hasText: "Usual time for a move" }).locator("td");
  await expect(row).toHaveText(["2.5 s", "7.5 s"]);
  const copy = page.getByRole("button", { name: "Copy the numbers" });
  await expect(copy).toBeDisabled();
  await page.getByRole("radio", { name: "None" }).click();
  await copy.click();
  await expect(page.locator(".bn-said")).toHaveText("Copied. Paste it into your message to us.");
  const file = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(Object.keys(file).sort()).toEqual(["device", "first", "id", "level", "missed", "runs", "second", "v"]);
  expect(file.runs.copy[0].mine).toHaveLength(BENCH.moves);
});
