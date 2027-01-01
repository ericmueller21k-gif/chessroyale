import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire("/home/user/chessroyale/package.json");
const { chromium } = require("playwright");
const S = process.argv[2], PORT = 5391, base = `http://localhost:${PORT}`;
const KEY = JSON.parse(readFileSync("/home/user/chessroyale/packages/app/src/sizes/key-sizes.json", "utf8"));
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const vite = spawn("node", ["/home/user/chessroyale/node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { cwd: "/home/user/chessroyale/packages/app", stdio: "ignore" });
const CSS = `
.ct{display:flex;flex-direction:column;gap:10px;max-width:560px;margin:14px 0 22px}
.ct .fd-seg{grid-template-columns:repeat(2,minmax(0,1fr))}
.ct .fd-seg button{line-height:1.2}
.ct input.fp-appeal{min-height:48px;resize:none}
.ct .fp-appeal::placeholder{color:var(--fd-muted)}
.ct-line{min-height:22px;margin:0!important;text-align:center}
.ct-line.ok{color:var(--fd-text);font-weight:700}`;
const TOPICS = ["A purchase or refund", "My account", "Fair play", "My privacy", "A parent or guardian", "Something else"];
const html = (st) => `
<div class="fd-seg" role="radiogroup" aria-label="Topic">${TOPICS.map((t, i) => `<button type="button" role="radio" class="${i === st.on ? "on" : ""}">${t}</button>`).join("")}</div>
${st.guest ? `<input class="fp-appeal" type="email" placeholder="Your email, for our answer" value="${st.mail ?? ""}">` : ""}
<textarea class="fp-appeal" rows="5" placeholder="Your message">${st.text ?? ""}</textarea>
<button type="button" class="fd-btn primary" ${st.text ? "" : "disabled"}>Send</button>
<p class="fd-sub ct-line ${st.sent ? "ok" : ""}">${st.sent ? "We got your message, and we'll answer by email." : ""}</p>`;
const MSG = "I bought a coin pack yesterday and I'd like a refund. The order number is HC-20418.";
const STATES = { filled: { on: 0, text: MSG }, sent: { on: 0, sent: true }, guest: { on: 4, guest: true } };
const bad = [];
async function form(size, theme, name, out, scale) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: scale, colorScheme: theme });
  await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  const page = await ctx.newPage();
  await page.goto(base + "/contact", { waitUntil: "load" });
  const sec = page.locator("section.faq-section.legal").last();
  await sec.waitFor({ timeout: 30000 });
  await page.addStyleTag({ content: CSS });
  await sec.evaluate((el, h) => {
    const d = document.createElement("div"); d.className = "ct"; d.innerHTML = h;
    el.insertBefore(d, el.querySelector(".legal-updated").nextSibling);
  }, html(STATES[name]));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  await sec.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect(), f = r(".ct"), b = r(".ct > .fd-btn");
    return { left: f.left, right: f.right, send: Math.round(b.bottom), sendH: b.height, w: innerWidth, h: innerHeight, over: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll(".ct .fd-seg button")].some((x) => x.scrollWidth > x.clientWidth + 1) };
  });
  console.log(size.name, theme, name, JSON.stringify(m));
  if (m.left < 0 || m.right > m.w || m.over > 0 || m.cut) bad.push(`${size.name} ${theme} ${name}`);
  await page.screenshot({ path: out });
  await ctx.close();
}
async function admin(file, size, theme, out) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, deviceScaleFactor: 2, colorScheme: theme });
  const page = await ctx.newPage();
  await page.setContent(readFileSync(`${S}/${file}.html`, "utf8"));
  await page.screenshot({ path: out });
  console.log(file, size.name, theme, "over", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await ctx.close();
}
try {
  for (let i = 0; ; i++) { try { if ((await fetch(base)).ok) break; } catch {} if (i > 60) throw new Error("vite didn't start"); await new Promise((r) => setTimeout(r, 500)); }
  const P = KEY[1], L = KEY.find((k) => k.name === "laptop");
  if (process.argv[3] === "sizes") { for (const k of KEY) await form(k, "light", "filled", `${S}/stills/size-${k.name.replace(/ /g, "-")}.png`, 1); }
  else {
    for (const t of ["light", "dark"]) for (const [n, k] of [["phone", P], ["computer", L]]) {
      await form(k, t, "filled", `${S}/stills/contact-${n}-${t}.png`, 2);
      await admin("list", k, t, `${S}/stills/needs-you-${n}-${t}.png`);
      await admin("request", k, t, `${S}/stills/request-${n}-${t}.png`);
    }
    await form(P, "light", "sent", `${S}/stills/contact-phone-sent.png`, 2);
    await form(P, "light", "guest", `${S}/stills/contact-phone-signed-out.png`, 2);
  }
} finally { await browser.close(); vite.kill(); }
console.log("bad:", bad.join(", ") || "none");
