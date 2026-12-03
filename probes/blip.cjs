// A pick made as the connection goes silent, in an online boss raid (a public lobby the local server fills with bots): is it played,
// and what does the player see? Needs the local server (TEST_SWITCHES on, MATCH_FILL_SECONDS short) behind blip-proxy.mjs.
//   node blip.cjs [silent=20]   seconds the connection stays silent after the pick
const { chromium } = require("playwright");
const { createRequire } = require("node:module");
const { Chess } = createRequire((process.env.REPO || "/home/user/chessroyale") + "/")("chess.js");
const ORIGIN = process.env.ORIGIN || "http://localhost:8792";
const CONTROL = process.env.CONTROL || "http://localhost:8793";
const silent = Number(process.argv[2] || 20);
const mode = (m) => fetch(`${CONTROL}/${m}`).then((r) => r.text());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await mode("pass");
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await context.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {} });
  const page = await context.newPage();
  const sockets = [];
  page.on("websocket", (ws) => { const s = { url: ws.url().replace(ORIGIN.replace("http", "ws"), ""), opened: Date.now(), closed: null }; sockets.push(s); ws.on("close", () => (s.closed = Date.now())); });
  await page.goto(ORIGIN + "/?debug&mode=raid");
  await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
  await page.getByRole("main").getByRole("button", { name: /^Join a Boss Battle/ }).click();
  const state = () => page.evaluate(() => { const m = window.match; const p = m?.phase; return m ? { kind: p.kind, fen: p.board?.fen ?? null, deadline: p.deadline ?? null, now: Date.now(), myPick: m.myPick ?? null, allowed: m.boss?.powers?.allowed ?? null, barred: m.boss?.barred ?? null, online: typeof m.code === "string" } : null; });
  let s = null;
  for (const end = Date.now() + 150_000; Date.now() < end; await sleep(200)) if ((s = await state())?.kind === "play" && s.deadline - s.now > 8000) break;
  if (s?.kind !== "play") throw new Error(`no move of yours came: ${JSON.stringify(s)}`);
  const legal = new Chess(s.fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? "")).filter((m) => m !== s.barred && (!s.allowed || s.allowed.includes(m)));
  const move = legal[0];
  console.log(`an online raid (${s.online ? "a lobby on the server" : "NOT online"}), your move, ${((s.deadline - s.now) / 1000).toFixed(1)} s on the clock`);
  console.log(await mode("blackhole").then((t) => `the connection goes silent: ${t.trim()}`));
  await sleep(300);
  const t0 = Date.now();
  await page.evaluate((mv) => window.match.submit(mv), move);
  const words = /connect|offline|signal|network|retry|trying/i;
  let lastKind = "";
  for (let i = 0; Date.now() - t0 < silent * 1000; i++, await sleep(1000)) {
    const x = await state();
    const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
    if (x.kind !== lastKind || i % 5 === 0) console.log(`  +${((Date.now() - t0) / 1000).toFixed(0)} s: phase "${x.kind}", your pick ${x.myPick}, the move's clock ${x.deadline ? ((x.deadline - x.now) / 1000).toFixed(0) + " s" : "n/a"}, a word about the connection on screen: ${words.test(text) ? `yes ("${text.match(new RegExp(`.{0,30}(${words.source}).{0,30}`, "i"))[0]}")` : "none"}; socket ${sockets.at(-1).closed ? "closed" : "open"}`);
    lastKind = x.kind;
    if (i === 3) await page.screenshot({ path: __dirname + "/blip-silent.png" });
  }
  console.log(await mode("pass").then((t) => `the connection is back (the dead socket reset): ${t.trim()}`));
  const seen = new Set();
  for (const end = Date.now() + 40_000; Date.now() < end; await sleep(500)) {
    const x = await state();
    const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
    const missed = text.match(/Missed[^.]*\./)?.[0] ?? text.match(/.{0,40}(removed|away|AFK).{0,40}/i)?.[0];
    const line = `phase "${x?.kind}", your pick ${x?.myPick}${missed ? `, on screen: "${missed}"` : ""}`;
    if (!seen.has(line)) { seen.add(line); console.log(`  +${((Date.now() - t0) / 1000).toFixed(0)} s: ${line}`); }
  }
  console.log(`sockets: ${sockets.map((k) => `${k.url} ${k.closed ? `closed after ${((k.closed - k.opened) / 1000).toFixed(0)} s` : "open"}`).join("; ")}`);
  await page.screenshot({ path: __dirname + "/blip-after.png" });
  process.exit(0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
