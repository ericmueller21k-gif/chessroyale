// Which classes do pages ever carry? Runs the repo's own e2e specs and writes every class any element had, and on which page.
// 1. Copy this file to the repo's root (never commit it) and build the app: npm run build
// 2. REC=/tmp/classes.jsonl E2E_PREBUILT=1 E2E_PORT=8820 npx playwright test -c class-recorder.config.ts --project=phone e2e/shop.spec
//    (In a cloud container add CHROMIUM=/opt/pw-browsers/chromium.)
// 3. Each line is [page, new classes]. All of them: node -e 'const s=new Set(require("fs").readFileSync("/tmp/classes.jsonl","utf8").trim().split("\n").flatMap(l=>JSON.parse(l)[1]));console.log([...s].sort().join("\n"))'
// A class missing from the list isn't proof by itself: the specs you ran may never have opened its page.
import { appendFileSync } from "node:fs"; import { createRequire } from "node:module"; import { dirname, join } from "node:path";
import base from "./playwright.config.ts";

const REC = process.env.REC;
if (!REC) throw new Error("set REC to the file to write");
const require = createRequire(import.meta.url);
const { Browser } = require(join(dirname(require.resolve("playwright-core/package.json")), "lib", "client", "browser.js"));
const make = Browser.prototype._innerNewContext;
if (!make) throw new Error("this Playwright makes its contexts another way: update class-recorder.config.ts");
Browser.prototype._innerNewContext = async function (...args: unknown[]) {
  const ctx = await make.apply(this, args), seen = new Set<string>();
  await ctx.exposeBinding("__classes", (_: unknown, page: string, words: string[]) => {
    const fresh = words.filter((w) => !seen.has(w) && seen.add(w));
    if (fresh.length) appendFileSync(REC, JSON.stringify([page, fresh]) + "\n");
  });
  await ctx.addInitScript(() => {
    if (window !== window.top) return;
    // (The real timer, kept before a test's fake clock takes it.)
    const later = setTimeout.bind(window), send = (window as any).__classes, all = new Set<string>(); let fresh: string[] = [], due = false;
    const take = (e: Element) => { for (const w of (e.getAttribute("class") ?? "").split(/\s+/)) if (w && !all.has(w)) { all.add(w); fresh.push(w); } };
    const flush = () => { due = false; const f = fresh; fresh = []; if (f.length) void send(location.pathname + location.search.slice(0, 60), f).catch(() => {}); };
    new MutationObserver((ms) => {
      for (const m of ms) if (m.type === "attributes") take(m.target as Element); else for (const n of m.addedNodes) if (n instanceof Element) { take(n); n.querySelectorAll("[class]").forEach(take); }
      if (fresh.length && !due) { due = true; later(flush, 60); }
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  });
  return ctx;
};
export default { ...base, retries: 0, use: { ...base.use, trace: "off" as const, launchOptions: { executablePath: process.env.CHROMIUM ?? base.use?.launchOptions?.executablePath } } };
