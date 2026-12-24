import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { TUTORIAL } from "@chessroyale/core";
import { asSignedIn, named, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * "Skip this tutorial?" and the card after it, over the opening of each part (Dec 23, claude/tutorial-small-fixes): is the picture inside each card the same with the opening's pawn there as without it (`over`: how many px differ), the card's place and
 * words, its buttons; the last card with four and with five parts done; and where the Welcome Crate's box opens (never over a result, then on home). TK_PARTS=skip,done,crate. tutskip-<part>--<size>.json. Run it on main too.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" }); const PARTS = (process.env.TK_PARTS ?? "skip,done,crate").split(",");
const facts = (page: Page, sel: string) => page.evaluate((sel) => {
  const d = document.querySelector<HTMLElement>(sel)!, b = d.getBoundingClientRect(), bad: string[] = [], ts: { t: string; q: DOMRect }[] = [], w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.textContent!.trim()) continue; const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.width > 1) ts.push({ t: n.textContent!.trim().slice(0, 40), q }); }
  for (const { t, q } of ts) if (q.left < b.left + 4 || q.right > b.right - 4 || q.top < b.top || q.bottom > b.bottom) bad.push(`outside: ${t}`);
  for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) { const p = ts[i]!.q, q = ts[j]!.q; if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4) bad.push(`on each other: ${ts[i]!.t} + ${ts[j]!.t}`); }
  for (const e of [d, ...d.querySelectorAll<HTMLElement>("*")]) if (e.clientWidth && getComputedStyle(e).display !== "inline" && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) bad.push(`cut: ${String(e.getAttribute("class"))} ${(e.innerText ?? "").slice(0, 30)}`);
  const btn = [...d.querySelectorAll("button")].map((x) => { const q = x.getBoundingClientRect(), h = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return `${x.innerText.replace(/\s+/g, " ")} ${Math.round(q.width)}x${Math.round(q.height)}${q.bottom > innerHeight || q.top < 0 ? " OFF" : x.contains(h) ? "" : ` UNDER ${(h as HTMLElement)?.className}`}`; });
  const rows = Object.fromEntries([...d.querySelectorAll<HTMLElement>("h2, p, button")].map((e) => { const g = document.createRange(); g.selectNodeContents(e); return [e.innerText.replace(/\s+/g, " ").slice(0, 60), new Set([...g.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 6))).size]; }));
  return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), room: [b.left, b.top, innerWidth - b.right, innerHeight - b.bottom].map(Math.round), btn, rows, bad: [...new Set(bad)] };
}, sel);
const over = async (page: Page, sel: string) => {
  const b = (await page.locator(sel).boundingBox())!, clip = { x: b.x + 14, y: b.y + 14, width: b.width - 28, height: b.height - 28 }, shot = () => page.screenshot({ clip, scale: "css" }), a = await shot();
  const hide = await page.addStyleTag({ content: ".tut-opening, .tut-opening * { visibility: hidden !important; }" }), c = await shot(); await hide.evaluate((e) => (e as HTMLElement).remove());
  return page.evaluate(async ([p, q]) => { const px = async (s: string) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const k = document.createElement("canvas"); k.width = i.width; k.height = i.height; const x = k.getContext("2d")!; x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; }; const [m, n] = [await px(p!), await px(q!)]; let d = 0; for (let i = 0; i < m.length; i += 4) if (Math.abs(m[i]! - n[i]!) + Math.abs(m[i + 1]! - n[i + 1]!) + Math.abs(m[i + 2]! - n[i + 2]!) > 12) d++; return d; }, [a.toString("base64"), c.toString("base64")]);
};
const ASK = '[data-testid="tut-skip-ask"]', END = '[data-testid="tut-end"]';
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id))) for (const what of PARTS)
  test(`tutorial small fixes, ${what}, on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(6 * 60_000); const page = await (await viewportContext(browser, v)).newPage(), out: any = { errors: [] }; page.on("pageerror", (e) => out.errors.push(e.message)); page.setDefaultTimeout(60_000);
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME); const shot = (n: string) => page.screenshot({ path: `${OUT}/k-${n}--${v.id}.png`, scale: "css" }), save = () => writeFileSync(`${OUT}/tutskip-${what}--${v.id}.json`, JSON.stringify(out, null, 1));
    const skip = async (p: string, quick = "") => { await page.goto(`/?nolanding&tutorial=${p}${quick}`); if (!quick) await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 60_000 }); await page.getByTestId("tut-skip").click(); await page.locator(ASK).waitFor(); await page.waitForTimeout(350); };
    const close = async () => { await page.locator(ASK).getByRole("button", { name: "Skip", exact: true }).click(); await page.locator(END).waitFor(); await page.waitForTimeout(350); };
    if (what === "skip") for (const p of TUTORIAL.parts) {
      await skip(p); await shot(`${p}-ask`); out[`${p}-ask`] = { ...(await facts(page, ASK)), over: await over(page, ASK), opening: await page.locator(".tut-opening").getAttribute("class").catch(() => null) }; await close(); await shot(`${p}-end`); out[`${p}-end`] = { ...(await facts(page, END)), over: await over(page, END) }; save();
      if (p === "squads") { const n = page.locator(END).getByRole("button", { name: /^Next/ }); out.squadsNext = await n.allInnerTexts(); if (await n.count()) { await n.click(); await expect(page.locator(END)).toHaveCount(0); await page.locator('.tut-over[aria-label="Battle Tower"]').waitFor(); await page.waitForTimeout(1200); await shot("squads-next"); out.squadsOpens = await page.locator(".tut-root").getAttribute("data-tutorial").catch(() => null); } save(); }
    } else if (what === "done") {
      await named(page, "Tess"); await page.goto("/?nolanding"); const id = await asSignedIn(page, "skip"); await page.route("**/api/tutorial/**", (r) => r.abort());
      for (const n of [4, 5]) { await page.evaluate(([id, ps]) => localStorage.setItem("brc.tutorialsPlayed", JSON.stringify({ [id as string]: ps })), [id, TUTORIAL.parts.slice(0, n)] as const); if (n === 5) await page.route("**/api/me*", async (r) => { const a = await r.fetch(); let j: any; try { j = await a.json(); } catch { return r.fulfill({ response: a }); } if (j?.locker) j.locker.chest = "ready"; if (j?.profile?.locker) j.profile.locker.chest = "ready"; await r.fulfill({ response: a, json: j }); }); for (const p of ["crowd", "tower"]) { await skip(p); await close(); await shot(`done${n}-${p}`); out[`done${n}-${p}`] = { ...(await facts(page, END)), over: await over(page, END) }; save(); } }
    } else {
      await named(page, "Tess"); await page.goto("/"); await asSignedIn(page, "welcome", { welcomeNotice: true }); const box = page.locator(".welcome-notice"), dialogs = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], .token-box')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => `${e.className} ${e.innerText.replace(/\s+/g, " ").slice(0, 50)}`));
      for (const s of ["boss-win", "tower-floor"]) { await page.goto(`/?scene=${s}`); await page.locator(".results").first().waitFor(); await page.waitForTimeout(3200); out[s] = { box: await box.count(), dialogs: await dialogs() }; await shot(`crate-${s}`); save(); }
      for (const [p, at] of [["tower", "won"], ["crowd", "podium"]] as const) { await page.goto(`/?nolanding&quick&tutorial=${p}&at=${at}`); await page.locator(`.tut-root[data-step="${at}"][data-state="line"]`).waitFor(); await page.waitForTimeout(3200); out[`${p}-${at}`] = { box: await box.count(), dialogs: await dialogs() }; await shot(`crate-${p}-${at}`); save(); }
      await page.getByTestId("tut-skip").click(); await page.locator(ASK).getByRole("button", { name: "Skip", exact: true }).click(); await page.locator(END).getByRole("button", { name: "Finish later" }).click(); await box.waitFor({ timeout: 8000 }).catch(() => undefined); await page.waitForTimeout(700); out.home = { box: await box.count(), ...((await box.count()) ? await facts(page, ".welcome-notice") : {}) }; await shot("crate-home"); save();
    }
    save(); await page.context().close();
  });
