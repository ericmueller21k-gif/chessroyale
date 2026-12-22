import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { named } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * Any page by its address or a scene's id, each opened fresh at each window: a picture, what lies over what, how far it scrolls, and the boxes of
 * WATCH_BOXES (a selector). WATCH_PAGES="landing=/,duel-search,crate=/shop/crate/x"; WATCH_AT="900x700,1366x768" (left out: the nine sizes;
 * under 768 px wide, or upright, a touch screen; "t" at the end makes any a touch screen); WATCH_GUEST=1 leaves out the name and the box about chat;
 * WATCH_SIGNIN=1 shows the sign-in page (locally sign-in isn't set up); WATCH_TAP="Name|Name 2" taps those buttons one after the other first.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const AT = process.env.WATCH_AT?.split(",").map((s): Viewport => {
  const [width, height] = s.replace(/t$/, "").split("x").map(Number) as [number, number];
  const phone = width < 768 || height > width || s.endsWith("t");
  return { id: s, label: s, width, height, scale: 1, phone };
});
const LIST = AT ?? SIX;
test.describe.configure({ mode: "parallel" });
for (const v of LIST)
  test(`pages on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(600_000);
    const out: Record<string, unknown> = {};
    for (const p of process.env.WATCH_PAGES!.split(",")) {
      const cut = p.indexOf("=");
      const id = cut < 0 ? p : p.slice(0, cut);
      const path = cut < 0 ? `/?scene=${p}` : p.slice(cut + 1);
      const ctx = await viewportContext(browser, v);
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      if (!process.env.WATCH_GUEST) await named(page, "Playthrough");
      if (process.env.WATCH_SIGNIN) await page.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true } }));
      await page.goto(`${path}${path.includes("?") ? "&" : "?"}theme=${THEME}`);
      await page.waitForTimeout(Number(process.env.WATCH_WAIT ?? 3500));
      for (const t of process.env.WATCH_TAP?.split("|") ?? []) await page.getByRole("button", { name: t }).or(page.getByRole("tab", { name: t })).or(page.getByRole("link", { name: t })).locator("visible=true").first().click({ timeout: 8000 }).catch((e) => errors.push(`${t}: ${String(e).slice(0, 80)}`)), await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/p-${id}--${v.id}.png`, scale: "css" });
      const more = await page.evaluate((sel) => ({
        scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
        boxes: sel ? [...document.querySelectorAll<HTMLElement>(sel)].filter((e) => e.getClientRects().length).map((e) => { const b = e.getBoundingClientRect(); return [String(e.className).split(" ").slice(0, 2).join(".") || e.tagName, (e.getAttribute("aria-label") ?? e.innerText ?? "").replace(/\s+/g, " ").slice(0, 50), ...[b.left, b.top, b.right, b.bottom].map(Math.round), e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible" ? "CUT" : ""]; }) : [],
      }), process.env.WATCH_BOXES ?? "");
      out[id] = { errors, ...more, watch: await watchMeasure(page) };
      await ctx.close();
    }
    writeFileSync(`${OUT}/p--${v.id}.json`, JSON.stringify(out, null, 1));
  });
