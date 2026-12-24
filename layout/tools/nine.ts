// The nine sizes the layout watch looks at: the eight key sizes and Eric's own laptop (1536 x 730). STILLS_720=1 adds 1280 x 720, STILLS_SHORT=1 adds 320 x 568 and 390 x 664. STILLS_AT=1024x768,1200x768 uses those computer windows instead; 440x786m is a phone of that size (Eric's own two: 440x786m,1886x959). Copied into scripts/screen-stills/ by setup.sh.
import { probe } from "./probe.ts";
import LIST from "../../packages/app/src/sizes/key-sizes.json" with { type: "json" };
export type Viewport = { id: string; label: string; width: number; height: number; scale: number; phone: boolean };
const id = (n: string, w: number, h: number) => `${n.replace(/ /g, "-")}-${w}x${h}`;
const AT = process.env.STILLS_AT?.split(",").map((w) => { const [width, height] = w.replace("m", "").split("x").map(Number) as [number, number]; return { name: w.endsWith("m") ? "phone" : "window", width, height, mobile: w.endsWith("m") }; });
export const SIX: readonly Viewport[] = (AT ?? [...LIST, { name: "eric laptop", width: 1536, height: 730, mobile: false }, ...(process.env.STILLS_720 ? [{ name: "laptop 720", width: 1280, height: 720, mobile: false }] : []), ...(process.env.STILLS_SHORT ? [{ name: "tiny phone", width: 320, height: 568, mobile: true }, { name: "short phone", width: 390, height: 664, mobile: true }] : [])]).map((s) => ({
  id: id(s.name, s.width, s.height),
  label: `${s.name} ${s.width}×${s.height}`,
  width: s.width,
  height: s.height,
  scale: s.mobile ? (s.width < 600 ? 3 : 2) : s.name === "eric laptop" ? 1.25 : 1,
  phone: s.mobile,
}));
export const THEME = (process.env.STILLS_THEME === "dark" ? "dark" : "light") as "dark" | "light";
/** A page at one of the sizes. WATCH_BANNER=1 (or its words) shows the maintenance banner, as the server's /api/status would. */
export const viewportContext = async (browser: import("@playwright/test").Browser, v: Viewport, extra: import("@playwright/test").BrowserContextOptions = {}) => {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.scale, isMobile: v.phone, hasTouch: v.phone, colorScheme: THEME, ...extra });
  if (process.env.PROBE) ctx.on("page", probe);
  const says = process.env.WATCH_BANNER;
  if (says) await ctx.route("**/api/status", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...(await res.json()), banner: says === "1" ? "Online play is back at 3:00 PM. You can still play the bosses alone." : says } }); });
  return ctx;
};
