const { chromium } = require('playwright');
const out = '/tmp/claude-0/s/881837694579/scratchpad/fmock/';
const base = 'http://localhost:5391/?scene=duel-play&focus';
const { Chess } = require('/home/user/chessroyale/node_modules/chess.js');
const SAN = ["e4","e5","Nf3","d6","d4","Bg4","dxe5","Bxf3","Qxf3","dxe5","Bc4","Nf6","Qb3","Qe7","Nc3","c6","Bg5","b5","Nxb5","cxb5","Bxb5+","Nbd7","O-O-O","Rd8","Rxd7","Rxd7"];
const ch = new Chess(); const mv = SAN.map((x) => ch.move(x)); const M = [];
for (let i = 0; i < mv.length; i += 2) { const w = (m) => (m.san.startsWith('O-') ? m.san : (m.captured ? '×' : '') + m.to); M.push([mv[i].piece, w(mv[i]), mv[i + 1].piece, w(mv[i + 1])]); }
const CAP = { w: mv.filter((m) => m.captured && m.color === 'w').map((m) => m.captured), b: mv.filter((m) => m.captured && m.color === 'b').map((m) => m.captured) };
const T = mv.map((_, i) => "0:" + String(1 + ((i * 7) % 13)).padStart(2, "0"));
const inject = ({ M, T, wide, menu, CAP, all, open }) => {
  document.querySelector('.dv-strip.dv-you .dv-clock').classList.add('on');
  const flag = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5.5 21.5V3.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M6 4.6c2.4-1.4 4.7-1.3 6.9 0.1s4.4 1.5 6.6 0.2v8.8c-2.2 1.3-4.4 1.2-6.6-0.2S8.4 12 6 13.4z" fill="currentColor"/></svg>';
  const gear = document.querySelector('.mm-more');
  const f = gear.cloneNode(false); f.innerHTML = '<span>' + flag + '</span>'; f.classList.add('fk-flag'); f.removeAttribute('data-tut');
  gear.parentElement.insertBefore(f, gear);
  gear.parentElement.style.display = 'flex'; gear.parentElement.style.gap = wide ? '10px' : '4px';
  const N = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const pc = (c, k) => `<span class="mv-pc hb-pieces"><piece class="${c} ${N[k]}"></piece></span>`;
  const rows = M.map((m, i) => `<li class="fk-row"><span class="fk-no">${i + 1}</span><span class="fk-half">${pc('white', m[0])}<b>${m[1]}</b><i>${T[i * 2]}</i></span><span class="fk-half${i === M.length - 1 ? ' last' : ''}">${pc('black', m[2])}<b>${m[3]}</b><i>${T[i * 2 + 1]}</i></span></li>`).join('');
  const box = document.createElement('section'); box.className = 'fk-moves'; box.innerHTML = `<ol>${rows}</ol>`;
  if (wide) { const p = document.querySelector('.dv-box') || document.querySelector('.dv-side'); p.innerHTML = ''; p.append(box); }
  else { document.querySelector('.play-footer').remove(); document.querySelector('.dv-chat')?.remove(); document.querySelector('.duel-screen').append(box); }
  const ol = box.querySelector('ol'); ol.scrollTop = 1e5;
  const ORDER = ['p', 'n', 'b', 'r', 'q'];
  const cap = (strip, list, color) => {
    const seen = []; for (const k of list) { const e = seen.find((x) => x[0] === k); if (e) e[1]++; else seen.push([k, 1]); }
    const el = document.createElement('span'); el.className = 'fk-cap';
    el.innerHTML = seen.map(([k, c]) => k === 'p' || c > 2 ? `<span class="fk-one">${pc(color, k)}${c > 1 ? `<em>${c}</em>` : ''}</span>` : `<span class="fk-one${c > 1 ? ' two' : ''}">${pc(color, k).repeat(c)}</span>`).join('');
    const cl = strip.querySelector('.dv-clock'); cl.parentElement.insertBefore(el, cl);
  };
  const strips = [...document.querySelectorAll('.dv-strip')]; const mine = document.querySelector('.dv-strip.dv-you'); const theirs = strips.find((x) => x !== mine);
  cap(theirs, CAP.b, 'white'); cap(mine, CAP.w, 'black'); if (all) { for (const [st, nm] of [[theirs, 'Knightowl_Junior'], [mine, 'MaximilianBrown1']]) { const w = document.createTreeWalker(st, 4); let n; while ((n = w.nextNode())) if (n.data.trim() && !n.parentElement.closest('.fk-cap,.dv-clock,.rank-tag')) { n.data = nm; n.parentElement.classList.add('fk-nm'); break; } } }
  if (!wide) for (const st of [theirs, mine]) {
    const nm = st.querySelector('.dv-name') || st.querySelector('.dv-strip-who').firstElementChild; const em = st.querySelector('.dv-rank-btn');
    const room = st.querySelector('.fk-cap').getBoundingClientRect().left + 6 - st.getBoundingClientRect().left - 44;
    nm.style.cssText += ';max-width:none;flex:none;overflow:visible;transform:none'; const inner = nm.firstElementChild || nm; let f = 16; const c = document.createElement('canvas').getContext('2d');
    const w = () => { c.font = `800 ${f}px ` + getComputedStyle(nm).fontFamily; return c.measureText(nm.textContent).width; };
    while (w() > room && f > 11) f -= .25; nm.style.fontSize = f + 'px'; inner.style.fontSize = f + 'px'; nm.style.maxWidth = room + 'px'; nm.style.overflow = 'hidden'; nm.style.textOverflow = 'ellipsis';
    window.__f = (window.__f || '') + ' ' + nm.textContent + ' ' + f + '/' + Math.round(room);
  }
  if (menu) {
    f.classList.add('on');
    const r = f.getBoundingClientRect(); const d = document.createElement('div'); d.className = 'fk-pop';
    d.style.top = r.bottom + 8 + 'px'; d.style.right = innerWidth - gear.getBoundingClientRect().right + 'px';
    d.innerHTML = '<button>Offer a draw</button><button>Resign</button>'; document.body.append(d);
  }
};
const css = `.dv-status{display:none!important}
.fk-moves{color:var(--text);overflow:hidden;display:flex;flex-direction:column;min-height:0;box-sizing:border-box}
.fk-head{padding:9px 12px;font-weight:800;font-size:13px;background:#1a1d25;flex:none}
.fk-moves ol{list-style:none;margin:0;padding:0;overflow:hidden;flex:1;min-height:0}
.fk-row{display:grid;grid-template-columns:34px 1fr 1fr;align-items:center;height:28px;font-size:14px}

.fk-no{color:var(--muted,#7b7f8a);text-align:center;font-size:12px}
.fk-half{display:flex;align-items:center;gap:6px;height:100%;padding:0 10px 0 6px}
.fk-half b{font-weight:700}.fk-half i{margin-left:auto;font-style:normal;font-size:12px;color:var(--muted,#7b7f8a);font-variant-numeric:tabular-nums}
.fk-half.last{background:rgba(214,158,30,.2);border-radius:7px}
.fk-cap{flex:none;display:flex;flex-direction:row-reverse;align-items:center;gap:var(--g);margin-right:9px;margin-left:auto;padding-left:6px;height:28px;width:var(--cw);box-sizing:border-box;justify-content:flex-start}
.fk-one{display:flex;align-items:center;flex:none}.fk-one .mv-pc{display:block;width:var(--cp);height:var(--cp);flex:none}
.fk-one.two .mv-pc + .mv-pc{margin-left:calc(var(--cp) * -.5)}
.fk-one em{font-style:normal;font-size:10px;font-weight:700;color:var(--muted,#7b7f8a);margin-left:-1px;align-self:flex-end;line-height:1}
@media (max-width:799px){.dv-strip .dv-rank-btn > :not(.dv-strip-emblem){display:none!important}}:root{--cp:18px;--g:3px;--cw:124px}@media (max-width:380px){:root{--cp:14px;--g:2px;--cw:97px}}@media (min-width:800px){:root{--cp:20px;--g:5px;--cw:140px}}
[data-theme=dark] .fk-cap piece.black{filter:drop-shadow(0 0 .7px #fff) drop-shadow(0 0 .7px #fff)}
[data-theme=dark] .fk-row piece.black{filter:drop-shadow(0 0 .7px #fff) drop-shadow(0 0 .7px #fff)}
.fk-pop{position:fixed;z-index:90;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.28);padding:8px;display:flex;flex-direction:column;gap:6px;width:190px}
.fk-pop button{font:inherit;font-weight:700;font-size:15px;color:var(--text);text-align:left;padding:0 14px;height:46px;border:0;border-radius:10px;background:var(--surface-2,#eee)}
`;
(async () => {
  const b = await chromium.launch();
  const FULL = { w: [...'pnpbprppbnpprqp'], b: [...'npbprppnpqbprpp'] };
  for (const [name, w, h, theme, menu, all, open] of [['a1', 390, 844, 'light', false, false], ['a2', 390, 844, 'dark', false, false], ['w4', 430, 932, 'light', false, true], ['w1', 360, 640, 'light', false, true], ['w2', 390, 844, 'dark', false, true], ['p1', 1366, 768, 'light', false, false], ['p2', 1366, 768, 'dark', false, true], ['w3', 900, 700, 'light', false, true]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 800, hasTouch: w < 800, colorScheme: theme });
    const p = await c.newPage(); await p.goto(base + '&theme=' + theme); await p.waitForSelector('.dv-strip', { timeout: 60000 }); await p.waitForTimeout(2500);
    const wide = w > 800;
    await p.addStyleTag({ content: css + (wide ? `.dv-box{height:100%}.fk-moves{flex:1}.fk-row{height:30px}` : `.fk-moves{position:fixed;left:14px;right:14px;bottom:14px;top:var(--ft)}`) });
    await p.evaluate(inject, { M, T, wide, menu, CAP: all ? FULL : CAP, all, open }); console.log(name, await p.evaluate(() => window.__f));
    if (!wide) await p.evaluate(() => { const r = document.querySelector('.dv-strip.dv-you').getBoundingClientRect(); const room = innerHeight - 14 - r.bottom - 12; document.documentElement.style.setProperty('--ft', innerHeight - 14 - Math.floor(room / 28) * 28 + 'px'); document.querySelector('.fk-moves ol').scrollTop = 1e5; });
    await p.waitForTimeout(300); await p.evaluate(() => { document.querySelector('.fk-moves ol').scrollTop = 1e5; });
    await p.screenshot({ path: out + name + '.png' }); await c.close();
  }
  await b.close();
})();
