// Friend trades mockups (Dec 16): the real app on the local server, signed in as "Hunter" (friend: "Maya"), with each mockup's
// markup put over the real page in the app's own classes (fd-*, locker cells with their real item art). Nothing here is app code.
const { chromium } = require('playwright');
const fs = require('fs');
const S = '/tmp/claude-0/s/759858858620/scratchpad';
const OUT = process.argv[2] || S + '/mock/out';
const BASE = 'http://localhost:8791';
fs.mkdirSync(OUT, { recursive: true });
const cells = JSON.parse(fs.readFileSync(S + '/mock/cells.json'));
const h = JSON.parse(fs.readFileSync(S + '/mock/hunter.json'));
const m = JSON.parse(fs.readFileSync(S + '/mock/maya.json'));

// ---- pieces -------------------------------------------------------------------------------------------------------------
const cell = (name, cls = '') => `<div class="mk-c ${cls}">${cells[name].replace(/<button type="button" aria-label="[^"]*" class="locker-peek[\s\S]*?<\/button>/, '')}</div>`;
const empty = (n) => Array.from({ length: n }, () => '<div class="mk-slot"></div>').join('');
const slots = (names, max = 6, cls = '') => names.map((n) => cell(n, cls)).join('') + empty(max - names.length);
const tradeIcon = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h14l-4-4"/><path d="M20 16H6l4 4"/></svg>`;
const giftIcon = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/></svg>`;
const ready = (on) => `<span class="mk-ready${on ? ' on' : ''}">${on ? '✓ Ready' : 'Not ready'}</span>`;
const listRow = (name, color, pct) => `<div class="mk-li">${cell(name, 'mk-tiny')}<div><b>${name}</b><span>${color} · ${pct}</span></div></div>`;

const CSS = `
.mk-c { display:grid; }
.mk-c .locker-cell, .mk-c .locker-item { width:100%; }
.mk-c .locker-item { padding:4px 2px 5px; gap:0; cursor:default; }
.mk-c .locker-item .item-art { width:46px; height:46px; }
.mk-c .locker-item strong { font-size:11px; }
.mk-c .locker-item span, .mk-c .locker-item small { font-size:10.5px; }
.mk-c.mk-big .locker-item .item-art { width:58px; height:58px; }
.mk-c.mk-tiny .locker-item { padding:2px; border-bottom-width:4px; }
.mk-c.mk-tiny .locker-item > :not(.locker-art) { display:none; }
.mk-c.mk-tiny .locker-item .item-art { width:40px; height:40px; }
.mk-slot { border:2px dashed var(--fd-line, #d8d3c8); border-radius:10px; min-height:84px; }
@media (min-width:900px){ .mk-tw .mk-slots{ grid-template-columns:repeat(3,1fr);} .mk-tw .mk-grid{ grid-template-columns:repeat(5,1fr);} }
.mk-held .locker-item > * { opacity:.38; }
.mk-held .locker-item::after { content:"Tradeable Dec 30"; position:absolute; left:2px; right:2px; top:36%; font:800 10.5px Archivo,system-ui; color:var(--fd-text,#222); text-align:center; background:var(--fd-panel,#fff); border-radius:6px; padding:3px 0; }
.mk-in .locker-item { outline:3px solid var(--fd-gold,#f2c14e); outline-offset:-2px; }
.mk-in .locker-item::after { content:"✓"; position:absolute; top:4px; left:6px; font:900 14px system-ui; color:#2e7d32; }
.mk-ready { font:800 12px Archivo,system-ui; padding:4px 9px; border-radius:999px; background:var(--fd-panel-2,#e9e5dc); color:var(--fd-sub,#666); white-space:nowrap; }
.mk-ready.on { background:#2f9e5b; color:#fff; }
.mk-tw { box-sizing:border-box; display:flex; flex-direction:column; gap:10px; padding:12px 14px 0; height:100%; font-family:Archivo,system-ui,sans-serif; color:var(--fd-text,#1d1d1f); }
.mk-top { display:grid; grid-template-columns:48px 1fr 48px; align-items:center; }
.mk-top h1 { margin:0; text-align:center; font:800 19px Archivo,system-ui; }
.mk-top .fd-icon-btn { width:44px; height:44px; }
.mk-sides { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.mk-side { background:var(--fd-panel,#fff); border-radius:14px; padding:9px; box-shadow:0 1px 0 rgba(0,0,0,.06); display:flex; flex-direction:column; gap:8px; }
.mk-side-head { display:flex; align-items:center; justify-content:space-between; gap:6px; min-height:24px; }
.mk-side-head b { white-space:nowrap; font:800 11px Archivo,system-ui; letter-spacing:.06em; color:var(--fd-sub,#555); }
.mk-slots { display:grid; grid-template-columns:repeat(2,1fr); gap:6px; }
.mk-note { margin:0; font:600 13px Archivo,system-ui; color:var(--fd-sub,#555); text-align:center; }
.mk-label { font:800 12px Archivo,system-ui; letter-spacing:.06em; color:var(--fd-sub,#555); }
.mk-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; overflow:hidden; flex:1; align-content:start; }
.mk-bar { display:grid; grid-template-columns:1fr 1.4fr; gap:10px; padding:10px 0 14px; }
.mk-bar .fd-btn { min-height:52px; }
.mk-nothing { grid-column:1/-1; display:grid; place-items:center; text-align:center; border:2px dashed var(--fd-line,#d8d3c8); border-radius:10px; min-height:198px; font:700 13px Archivo,system-ui; color:var(--fd-sub,#666); padding:0 10px; }
.mk-sheet.fd-sheet { width:min(92vw,420px); max-height:none; }
.mk-sheet .fd-sheet-head h2 { font-size:19px; }
.mk-final { display:flex; flex-direction:column; gap:12px; }
.mk-final h3 { margin:2px 0 0; font:800 12px Archivo,system-ui; letter-spacing:.06em; color:var(--fd-sub,#555); }
.mk-li { display:grid; grid-template-columns:52px 1fr; gap:10px; align-items:center; }
.mk-li b { display:block; font:800 15px Archivo,system-ui; }
.mk-li span { font:600 13px Archivo,system-ui; color:var(--fd-sub,#666); }
.mk-final .mk-warn { margin:4px 0 0; padding:10px 12px; border-radius:12px; background:var(--fd-panel-2,#f1ede4); font:600 14px/1.35 Archivo,system-ui; }
.mk-final .mk-warn b { display:block; font-size:16px; margin-bottom:2px; }
.mk-btns { display:grid; grid-template-columns:1fr 1.4fr; gap:10px; margin-top:4px; }
.mk-status { text-align:center; font:700 13px Archivo,system-ui; color:var(--fd-sub,#666); min-height:18px; }
.mk-rows { display:flex; flex-direction:column; gap:12px; }
.mk-row { display:flex; flex-direction:column; gap:7px; }
.mk-row .mk-row-head { display:flex; justify-content:space-between; align-items:center; }
.mk-row .mk-slots { grid-template-columns:repeat(3,1fr); }
.mk-add { border:2px dashed var(--fd-gold,#e2b23a); border-radius:10px; min-height:96px; display:grid; place-items:center; font:800 13px Archivo,system-ui; color:var(--fd-gold-text,#9a6a08); }
.mk-readies { display:flex; align-items:center; justify-content:center; gap:8px; font:800 13px Archivo,system-ui; }
.mk-readies span:nth-of-type(3) { margin-left:10px; }
.mk-pp-trade { grid-column:1/-1; }
.fr-row-actions .mk-fr-trade { margin-right:6px; }
`;

// ---- option A: from the friend's profile, a trade page in the shop's frame -------------------------------------------------
const youGiveA = ['Candy Cane', 'Santa Hat'];
const mayaGivesA = ['Gift-Wrap Tube'];
const lockerA = ['Fire & Ice Crown', 'Candy Cane', 'Snowman', 'Present', 'Ski Goggles', 'Santa Hat', 'Antlers', 'Scarf', 'Party Hat'];
const tradeA = ({ youReady = false, mayaReady = true, mine = youGiveA, theirs = mayaGivesA, gift = false } = {}) => `
<div class="mk-tw">
  <div class="mk-top"><button class="fd-icon-btn" aria-label="Back">‹</button><h1>${gift ? 'Gift to Maya' : 'Trade with Maya'}</h1><span></span></div>
  <div class="mk-sides">
    <section class="mk-side"><div class="mk-side-head"><b>YOU GIVE</b>${ready(youReady, 'You’re')}</div><div class="mk-slots">${slots(mine)}</div></section>
    <section class="mk-side"><div class="mk-side-head"><b>MAYA GIVES</b>${ready(mayaReady, 'Maya')}</div><div class="mk-slots">${gift ? '<div class="mk-nothing">Nothing. Maya gets your items as a gift.</div>' : slots(theirs)}</div></section>
  </div>
  <p class="mk-note">Tap your items to add or take them out. If either of you changes anything, you both press Ready again.</p>
  <div class="mk-label">YOUR LOCKER</div>
  <div class="mk-grid">${lockerA.map((n) => cell(n, (mine.includes(n) ? 'mk-in' : '') + (n === 'Present' ? ' mk-held' : ''))).join('')}</div>
  <div class="mk-bar"><button class="fd-btn">Cancel</button><button class="fd-btn primary">${youReady ? 'Not ready' : gift ? 'Ready to send' : 'Ready'}</button></div>
</div>`;
const finalSheet = ({ gift = false, receiver = false } = {}) => `
<div class="fd-sheet-scrim"><div class="fd-sheet mk-sheet" role="dialog"><div class="fd-sheet-head"><h2>${receiver ? 'A gift from Hunter' : gift ? 'Send this gift?' : 'Check your trade'}</h2><button class="fd-icon-btn" aria-label="Close">✕</button></div>
<div class="mk-final">
  ${gift && !receiver ? '' : `<h3>YOU GET</h3>${receiver ? listRow('Candy Cane', 'Cobalt', '83.0%') + listRow('Santa Hat', 'Red', '90.0%') : listRow('Gift-Wrap Tube', 'Red & Yellow', '85.0%')}`}
  ${receiver ? '' : `<h3>MAYA GETS</h3>${listRow('Candy Cane', 'Cobalt', '83.0%')}${listRow('Santa Hat', 'Red', '90.0%')}`}
  <p class="mk-warn"><b>Trades are final.</b>Once you both confirm, the items move to their new lockers and we can't undo it. Anything you agreed to outside HunChess is between the two of you.</p>
  <div class="mk-btns"><button class="fd-btn">Back</button><button class="fd-btn primary">${receiver ? 'Accept gift' : gift ? 'Send gift' : 'Confirm trade'}</button></div>
  <div class="mk-status">${receiver ? '' : gift ? 'Maya accepts it on her side too.' : 'Maya has confirmed.'}</div>
</div></div></div>`;

// ---- option B: a Trade button on each friend's row, the trade in a card over the screen ----------------------------------------
const cardB = ({ gift = false } = {}) => `
<div class="fd-sheet-scrim"><div class="fd-sheet mk-sheet" role="dialog"><div class="fd-sheet-head"><h2>Trade with Maya</h2><button class="fd-icon-btn" aria-label="Close">✕</button></div>
<div class="mk-rows">
  <div class="mk-row"><div class="mk-row-head"><span class="mk-label">YOU GIVE</span></div><div class="mk-slots">${['Candy Cane', 'Santa Hat'].map((n) => cell(n, 'mk-big')).join('')}<div class="mk-add">+ Add</div>${empty(3)}</div></div>
  <div class="mk-row"><div class="mk-row-head"><span class="mk-label">YOU GET</span></div><div class="mk-slots">${gift ? '<div class="mk-nothing" style="min-height:96px">Nothing. Leave this empty to send a gift.</div>' : cell('Gift-Wrap Tube', 'mk-big') + '<div class="mk-add">+ Ask</div>' + empty(4)}</div></div>
  <p class="mk-note">Tap Add to pick from your locker, or Ask to pick from Maya's. If either of you changes anything, you both press Ready again.</p>
  <div class="mk-readies"><span>You</span>${ready(false)}<span>Maya</span>${ready(true)}</div>
  <div class="mk-btns"><button class="fd-btn">Cancel</button><button class="fd-btn primary">${gift ? 'Ready to send' : 'Ready'}</button></div>
</div></div></div>`;

// ---- shooting -----------------------------------------------------------------------------------------------------------------
const SIZES = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, computer: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 } };

async function open(browser, size, path) {
  const ctx = await browser.newContext({ ...SIZES[size], serviceWorkers: 'block' });
  await ctx.addCookies(h.cookies);
  const page = await ctx.newPage();
  await page.goto(BASE + path);
  await page.waitForTimeout(3500);
  await page.addStyleTag({ content: CSS });
  return page;
}
async function shot(page, name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name);
  await page.context().close();
}
async function onShop(browser, size, html, sheet) {
  const page = await open(browser, size, '/shop?scene=locker');
  await page.evaluate(([html, sheet]) => {
    const s = document.querySelector('.screen.shop');
    const bd = s.querySelector('.area-backdrop');
    s.innerHTML = html;
    if (bd) s.prepend(bd);
    s.style.height = '100dvh';
    s.style.overflow = 'hidden';
    if (sheet) document.body.insertAdjacentHTML('beforeend', sheet);
  }, [html, sheet]);
  return page;
}
async function onFriends(browser, size, sheet, trade = true) {
  const page = await open(browser, size, '/friends');
  await page.evaluate(([sheet, trade, icon]) => {
    if (trade) for (const r of document.querySelectorAll('.fr-row')) { let a = r.querySelector('.fr-row-actions'); if (!a) { r.insertAdjacentHTML('beforeend', '<span class="fr-row-actions"></span>'); a = r.querySelector('.fr-row-actions'); } a.insertAdjacentHTML('afterbegin', `<button class="fd-btn small mk-fr-trade">Trade</button>`); }
    if (sheet) document.body.insertAdjacentHTML('beforeend', sheet);
  }, [sheet, trade, tradeIcon]);
  return page;
}
async function onProfile(browser, size) {
  const page = await open(browser, size, '/friends');
  await page.locator('.fr-name', { hasText: 'Maya' }).first().click();
  await page.waitForTimeout(3000);
  await page.evaluate((icon) => {
    const a = document.querySelector('.pp-actions');
    a.insertAdjacentHTML('beforeend', `<button class="fd-btn mk-pp-trade">${icon}Trade</button>`);
  }, tradeIcon);
  return page;
}

(async () => {
  const browser = await chromium.launch();
  for (const size of ['phone', 'computer']) {
    // A
    await shot(await onProfile(browser, size), `A1-start-${size}`);
    await shot(await onShop(browser, size, tradeA()), `A2-trade-${size}`);
    await shot(await onShop(browser, size, tradeA({ youReady: true }), finalSheet()), `A3-final-${size}`);
    await shot(await onShop(browser, size, tradeA({ gift: true, mayaReady: false, mine: ['Candy Cane', 'Santa Hat'] }), ''), `A4-gift-${size}`);
    // B
    await shot(await onFriends(browser, size, ''), `B1-start-${size}`);
    await shot(await onFriends(browser, size, cardB()), `B2-trade-${size}`);
    await shot(await onFriends(browser, size, finalSheet()), `B3-final-${size}`);
    await shot(await onFriends(browser, size, finalSheet({ receiver: true })), `B4-gift-received-${size}`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
