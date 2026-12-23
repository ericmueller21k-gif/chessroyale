import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asSignedIn, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { OUT, only } from "./shots.ts";
/**
 * The tutorials' automatic start for a new account, at each of the nine sizes: home's, as the walkthrough closes, and the tower's, on the first walk in. TS_PARTS=home,tower. STILLS_SIZES, STILLS_THEME.
 * Every frame is noted from the tap on: how long the bare page shows before the dark (`bare_ms`), and what's on the screen. The browser's own frames are kept as start-<part>--<size>.png (a strip, the time on each).
 * Then it's skipped and closed: what's left behind (`left`), and which of the page's parts aren't where a visit without a tutorial has them (`moved`). tutstart--<size>--<theme>.json.
 */
const PARTS = (process.env.TS_PARTS ?? "home,tower").split(",");
test.use({ tutorialsTaken: false, tutorialSeen: false });
/** The browser's own frames while `run` goes on. */
async function film(page: Page, name: string, run: () => Promise<void>) {
  const dir = `${OUT}/film-${name}`; mkdirSync(dir, { recursive: true }); const cdp = await page.context().newCDPSession(page); const got: { at: number; f: string }[] = [];
  cdp.on("Page.screencastFrame", (e) => { const f = `${dir}/${String(got.length).padStart(3, "0")}.jpg`; writeFileSync(f, Buffer.from(e.data, "base64")); got.push({ at: e.metadata.timestamp ?? 0, f }); void cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, maxWidth: 480, maxHeight: 480 }); await run(); await cdp.send("Page.stopScreencast"); await cdp.detach();
  return got;
}
const note = (page: Page) => page.evaluate(() => {
  const w = window as any; w.__seen = []; const t0 = performance.now();
  const look = () => {
    const r = document.querySelector<HTMLElement>(".tut-root"), black = document.querySelector<HTMLElement>(".tut-black"), k = [document.querySelector(".wt-skip, .wt-dock") ? "walkthrough" : "", r ? `tut:${r.dataset.step ?? "loading"}` : "", black ? `black ${getComputedStyle(black).opacity}` : "", document.documentElement.classList.contains("tut-on") ? "app hidden" : "app shows", [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter((d) => !d.closest(".tut-over") && !d.matches(".tut-over") && (d as HTMLElement).checkVisibility({ visibilityProperty: true })).map((d) => `dialog:${d.getAttribute("aria-label") ?? d.className}`).join("+")].filter(Boolean).join(" | ");
    if (w.__seen.at(-1)?.k !== k) w.__seen.push({ ms: Math.round(performance.now() - t0), k }); w.__raf = requestAnimationFrame(look);
  }; look();
});
const seen = (page: Page) => page.evaluate(() => { cancelAnimationFrame((window as any).__raf); return (window as any).__seen as { ms: number; k: string }[]; });
const leftOver = (page: Page) => page.evaluate(() => ({ els: [...document.querySelectorAll('[class*="tut-"]')].map((e) => e.className).slice(0, 5), html: document.documentElement.className, inert: document.querySelectorAll("[inert]").length, clock: /native code/.test(Function.prototype.toString.call(Date.now)), hidden: [...document.querySelectorAll<HTMLElement>("#app > *")].filter((e) => getComputedStyle(e).visibility === "hidden").length, address: location.pathname + location.search }));
const places = (page: Page) => page.evaluate(() => { const o: Record<string, string> = {}; document.querySelectorAll<HTMLElement>("#app button, #app h1, #app h2, #app header, #app canvas").forEach((e) => { if (!e.checkVisibility({ visibilityProperty: true })) return; const b = e.getBoundingClientRect(); if (b.width < 2) return; const k0 = `${e.tagName}.${String(e.className).split(" ")[0]} ${(e.getAttribute("aria-label") ?? e.innerText ?? "").trim().slice(0, 18)}`; let k = k0, i = 0; while (o[k]) k = `${k0}#${++i}`; o[k] = [b.left, b.top, b.right, b.bottom].map(Math.round).join(); }); return o; });
const diff = (a: Record<string, string>, b: Record<string, string>) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !a[k] || !b[k] || a[k]!.split(",").some((q, i) => Math.abs(Number(q) - Number(b[k]!.split(",")[i])) > 1)).map((k) => `${k}: ${a[k] ?? "none"} > ${b[k] ?? "none"}`).slice(0, 14);
const skipAll = async (page: Page) => { await page.getByTestId("tut-skip").click({ timeout: 30_000 }); await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click(); await page.getByRole("button", { name: "Finish later" }).click(); await expect(page.locator(".tut-root")).toHaveCount(0); await page.waitForTimeout(1200); };
const strip = (got: { at: number; f: string }[], out: string) => {
  // (At most 24 of the frames, evenly over the first 5 s after the first.)
  const t0 = got[0]?.at ?? 0, near = got.filter((g) => g.at - t0 < 6), pick = near.length <= 24 ? near : Array.from({ length: 24 }, (_, i) => near[Math.round((i * (near.length - 1)) / 23)]!);
  execFileSync("python3", ["-c", `import sys
from PIL import Image,ImageDraw
a=sys.argv[2:]; ims=[]
for i in range(0,len(a),2):
    q=Image.open(a[i]).convert('RGB'); ImageDraw.Draw(q).text((4,4),a[i+1],fill=(255,0,255)); ims.append(q)
w=max(q.width for q in ims)+4; h=max(q.height for q in ims)+4; s=Image.new('RGB',(w*8,h*-(-len(ims)//8)),(90,90,90))
for n,q in enumerate(ims): s.paste(q,(n%8*w,n//8*h))
s.save(sys.argv[1])`, out, ...pick.flatMap((g) => [g.f, `${Math.round((g.at - t0) * 1000)} ms`])]);
  rmSync(got[0]!.f.replace(/\/[^/]*$/, ""), { recursive: true });
};
for (const v of only(SIX)) for (const part of PARTS)
  test(`tutorial starts by itself: ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000); mkdirSync(OUT, { recursive: true });
    const page = await (await viewportContext(browser, v)).newPage(), errors: string[] = [], out: Record<string, unknown> = {}; page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    if (part === "tower") await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    await page.goto("/faq"); await asSignedIn(page, `start-${part}`);
    let was: Record<string, string> = {};
    if (part === "home") {
      await page.goto("/?nolanding"); await expect(page.locator(".wt-skip")).toBeVisible({ timeout: 40_000 }); await page.waitForTimeout(900);
      const got = await film(page, `home--${v.id}`, async () => { await note(page); await page.locator(".wt-skip").click(); await expect(page.locator('.tut-root[data-tutorial="crowd"]')).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(3500); }); out.home = await seen(page); strip(got, `${OUT}/start-home--${v.id}.png`);
    } else {
      await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
      const got = await film(page, `tower--${v.id}`, async () => { await note(page); await card.getByRole("button", { name: "Go in" }).click(); await expect(page.locator('.tut-root[data-tutorial="tower"]')).toBeVisible({ timeout: 40_000 }); await page.waitForTimeout(3500); }); out.tower = await seen(page); strip(got, `${OUT}/start-tower--${v.id}.png`);
    }
    await page.screenshot({ path: `${OUT}/start-${part}-line--${v.id}.png`, scale: "css" }); await skipAll(page);
    if (part === "tower") await expect(page.locator("[data-room='tower']")).toBeVisible({ timeout: 20_000 });
    await page.screenshot({ path: `${OUT}/start-${part}-after--${v.id}.png`, scale: "css" }); out.left = await leftOver(page); was = await places(page);
    // (The same page opened again, the tutorial taken.)
    await page.goto(part === "home" ? "/?nolanding" : "/town?debug&pace=quick&sky=day"); if (part === "home") await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 40_000 }); else await expect(page.locator("[data-room='tower']")).toHaveAttribute("data-ready", "1", { timeout: 40_000 }); await page.waitForTimeout(1500);
    out.again = await page.locator(".tut-root").count(); out.moved = diff(was, await places(page)); await page.screenshot({ path: `${OUT}/start-${part}-again--${v.id}.png`, scale: "css" });
    writeFileSync(`${OUT}/tutstart-${part}--${v.id}--${THEME}.json`, JSON.stringify({ ...out, errors }, null, 1)); await page.context().close();
  });
