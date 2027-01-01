import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire("/home/user/chessroyale/package.json");
const { chromium } = require("playwright");
const S = process.argv[2], langs = (process.argv[3] ?? "en").split(","), PORT = 5392, base = `http://localhost:${PORT}`;
const KEY = JSON.parse(readFileSync("/home/user/chessroyale/packages/app/src/sizes/key-sizes.json", "utf8"));
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const vite = spawn("node", ["/home/user/chessroyale/node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { cwd: "/home/user/chessroyale/packages/app", stdio: "ignore" });
const bad = [];
try {
  for (let i = 0; ; i++) { try { if ((await fetch(base)).ok) break; } catch {} if (i > 60) throw new Error("vite didn't start"); await new Promise((r) => setTimeout(r, 500)); }
  const boxes = {};
  for (const lang of langs) for (const k of KEY) {
    const ctx = await browser.newContext({ viewport: { width: k.width, height: k.height }, isMobile: k.mobile, hasTouch: k.mobile, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    const page = await ctx.newPage();
    await page.route("**/api/contact", (r) => r.fulfill({ json: { ok: true } }));
    await page.goto(`${base}/contact?lang=${lang}`);
    const f = page.locator(".contact-form");
    await f.waitFor({ timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    const m = () => page.evaluate(() => { const q = (s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      return { form: q(".contact-form"), segs: q(".contact-form .fd-seg button"), line: q(".contact-line"), over: document.documentElement.scrollWidth - innerWidth, fonts: [...document.querySelectorAll(".contact-form .fd-seg button span, .contact-form .fd-seg button")].map((x) => parseFloat(getComputedStyle(x).fontSize)), spill: [...document.querySelectorAll(".contact-form .fd-seg button")].filter((x) => x.scrollWidth > x.clientWidth + 1).length }; });
    const empty = await m();
    await f.getByRole("radio").nth(4).click();
    if (await f.locator("input").count()) await f.locator("input").fill("pat@example.com");
    await f.locator("textarea").fill("My child made an account here. Please close it. Their username is on the picture.");
    await page.screenshot({ path: `${S}/${lang}-${k.name.replace(/ /g, "-")}.png` });
    await f.locator(".fd-btn").click();
    await page.waitForFunction(() => document.querySelector(".contact-line.ok"));
    const sent = await m();
    if (k === KEY[0]) await page.screenshot({ path: `${S}/${lang}-sent.png` });
    const key = k.name;
    if (lang === "en") boxes[key] = empty.form[0];
    const say = [];
    if (JSON.stringify(empty.form) !== JSON.stringify(sent.form)) say.push(`form ${empty.form} -> ${sent.form}`);
    if (boxes[key] && String(boxes[key]) !== String(empty.form[0])) say.push(`vs en ${boxes[key]} ${empty.form[0]}`);
    if (empty.over > 0 || empty.spill) say.push(`over ${empty.over} spill ${empty.spill}`);
    if (say.length) bad.push(`${lang} ${key}: ${say.join("; ")}`);
    console.log(lang, key, JSON.stringify(empty.form), "minfont", Math.min(...empty.fonts), say.join("; "));
    await ctx.close();
  }
} finally { await browser.close(); vite.kill(); }
console.log("bad:", bad.join("\n") || "none");
