// Two real players meet at every key size (Ann: US, the page; Wolfgang Amadeus: DE, the opponent); writes the sheet and the strips' numbers.
import { sizesSheet, KEY_SIZES } from "/home/user/chessroyale/scripts/key-sizes.mjs";
const BASE = process.env.BASE ?? "http://localhost:8788";
const [out, youName = "Ann", themName = "Wolfgang Amadeus", only] = process.argv.slice(2);
const report = [];
let lastOther = null;
const BEFORE = process.env.BEFORE === "1";
const BEFORE_CSS = ".dv-flag{display:none}.dv-strip{gap:8px}.dv-strip-who{gap:6px}.dv-strip .dv-rank{padding:0 6px}.dv-rank-btn{gap:3px}";
async function player(ctx, name, country) {
  const p = await ctx.newPage();
  await p.addInitScript((n) => localStorage.setItem("brc.name", n), name);
  await p.goto(`${BASE}/?nolanding`);
  await p.getByRole("button", { name: "PLAY", exact: true }).waitFor({ timeout: 30000 });
  if (country) await p.evaluate((c) => fetch("/api/me/flag", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) }), country);
  return p;
}
async function open(page, s) {
  if (lastOther) await lastOther.context().close();
  const browser = page.context().browser();
  const pool = "kf" + Math.random().toString(36).slice(2, 8);
  await page.addInitScript((n) => localStorage.setItem("brc.name", n), youName);
  await page.goto(`${BASE}/?nolanding`);
  await page.getByRole("button", { name: "PLAY", exact: true }).waitFor({ timeout: 30000 });
  const other = await player(await browser.newContext({ viewport: { width: 390, height: 844 } }), themName, { country: "DE" });
  await page.goto(`${BASE}/1v1?nolanding&debug&pool=${pool}`);
  await page.locator(".dv-search").waitFor();
  await other.goto(`${BASE}/1v1?nolanding&debug&pool=${pool}`);
  await page.locator(".dv-status").filter({ hasText: /first move/ }).waitFor({ timeout: 60000 });
  if (BEFORE) await page.addStyleTag({ content: BEFORE_CSS });
  await page.waitForTimeout(600);
  const measure = () => page.evaluate(() =>
    [...document.querySelectorAll(".dv-strip")].map((st) => {
      const r = (sel) => st.querySelector(sel)?.getBoundingClientRect();
      const name = st.querySelector(".dv-name");
      const w = (sel) => Math.round(r(sel)?.width ?? 0);
      return { side: st.classList.contains("dv-you") ? "you" : "them", strip: Math.round(st.getBoundingClientRect().width), who: Math.round(st.querySelector(".dv-strip-who").getBoundingClientRect().width), name: Math.round(name.getBoundingClientRect().width), nameFull: name.scrollWidth, cut: name.scrollWidth > name.clientWidth, flag: w(".dv-flag"), rankBtn: w(".dv-rank-btn") || w(".dv-rank"), clock: w(".dv-clock"), lead: st.children.length > 3 ? Math.round(st.children[2].getBoundingClientRect().width) : 0 };
    }),
  );
  const m = await measure();
  if (process.env.COMPARE === "1") {
    const st = await page.addStyleTag({ content: process.env.TRY_CSS ?? BEFORE_CSS });
    await page.waitForTimeout(200);
    report.push({ size: `${s.name} ${s.width}x${s.height} BEFORE`, strips: await measure() });
    await st.evaluate((e) => e.remove());
  }
  report.push({ size: `${s.name} ${s.width}x${s.height}`, strips: m });
  lastOther = other;
}
const sizes = only ? KEY_SIZES.filter((k) => only.split(",").includes(String(k.width))) : KEY_SIZES;
await sizesSheet(out, open, sizes);
for (const r of report) console.log(r.size, JSON.stringify(r.strips));
