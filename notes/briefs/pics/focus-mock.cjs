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
  const cap = (strip, list, color, own) => {
    const n = ORDER.map((k) => [k, list.filter((x) => x === k).length]).filter((x) => x[1]);
    const el = document.createElement('button'); el.className = 'fk-cap' + (all ? ' all' : '');
    el.innerHTML = all ? n.map(([k, c]) => `<span class="fk-one">${pc(color, k)}${c > 1 ? `<em>${c}</em>` : ''}</span>`).join('') : `<span class="fk-one">${pc(color, 'p')}<em>${list.length}</em></span>`;
    const cl = strip.querySelector('.dv-clock'); cl.parentElement.insertBefore(el, cl);
    if (open === own) {
      el.classList.add('on');
      const r = el.getBoundingClientRect(); const d = document.createElement('div'); d.className = 'fk-bub';
      d.innerHTML = n.map(([k, c]) => `<div>${pc(color, k).repeat(c)}</div>`).join('');
      document.body.append(d); const right = cl.getBoundingClientRect().right;
      d.style.right = innerWidth - right + 'px';
      if (wide && own === 'you') d.style.bottom = innerHeight - r.top + 8 + 'px'; else d.style.top = r.bottom + 8 + 'px';
    }
  };
  const strips = [...document.querySelectorAll('.dv-strip')]; const mine = document.querySelector('.dv-strip.dv-you'); const theirs = strips.find((x) => x !== mine);
  cap(theirs, CAP.b, 'white', 'them'); cap(mine, CAP.w, 'black', 'you');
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
.dv-strip,.dv-strip *{overflow:visible}.fk-cap{flex:none;display:flex;align-items:center;justify-content:center;gap:5px;height:28px;min-width:36px;padding:0 5px;margin-right:8px;border:0;border-radius:8px;background:#c9b595;font:inherit}
.fk-cap.on{box-shadow:0 0 0 2px #d69e1e}
.fk-one{position:relative;display:block;width:20px;height:20px}.fk-one .mv-pc{display:block;width:20px;height:20px}
.fk-one em{position:absolute;right:-7px;top:-4px;min-width:13px;height:13px;padding:0 2px;box-sizing:border-box;border-radius:7px;background:#1d1b19;color:#fff;font-style:normal;font-size:9px;font-weight:800;line-height:13px;text-align:center}
.fk-cap.all{gap:7px;padding:0 9px 0 6px}
.fk-bub{position:fixed;z-index:90;background:#d8c6a8;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:10px 14px;display:flex;flex-direction:column;gap:4px}
.fk-bub div{display:flex;gap:4px}.fk-bub .mv-pc{width:32px;height:32px}
[data-theme=dark] .fk-row piece.black{filter:drop-shadow(0 0 .7px #fff) drop-shadow(0 0 .7px #fff)}
.fk-pop{position:fixed;z-index:90;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.28);padding:8px;display:flex;flex-direction:column;gap:6px;width:190px}
.fk-pop button{font:inherit;font-weight:700;font-size:15px;color:var(--text);text-align:left;padding:0 14px;height:46px;border:0;border-radius:10px;background:var(--surface-2,#eee)}
`;
(async () => {
  const b = await chromium.launch();
  for (const [name, w, h, theme, menu, all, open] of [['a1', 390, 844, 'light', false, false, 'you'], ['a2', 390, 844, 'dark', false, false, null], ['a3', 390, 844, 'light', false, true, null], ['s1', 360, 640, 'light', false, false, 'them'], ['s2', 360, 640, 'light', false, true, null], ['p1', 1366, 768, 'light', false, false, 'you'], ['p2', 1366, 768, 'light', true, true, null], ['p3', 1366, 768, 'dark', false, false, null]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 800, hasTouch: w < 800, colorScheme: theme });
    const p = await c.newPage(); await p.goto(base + '&theme=' + theme); await p.waitForSelector('.dv-strip', { timeout: 60000 }); await p.waitForTimeout(2500);
    const wide = w > 800;
    await p.addStyleTag({ content: css + (wide ? `.dv-box{height:100%}.fk-moves{flex:1}.fk-row{height:30px}` : `.fk-moves{position:fixed;left:14px;right:14px;bottom:14px;top:var(--ft)}`) });
    await p.evaluate(inject, { M, T, wide, menu, CAP, all, open });
    if (!wide) await p.evaluate(() => { const r = document.querySelector('.dv-strip.dv-you').getBoundingClientRect(); const room = innerHeight - 14 - r.bottom - 12; document.documentElement.style.setProperty('--ft', innerHeight - 14 - Math.floor(room / 28) * 28 + 'px'); document.querySelector('.fk-moves ol').scrollTop = 1e5; });
    await p.waitForTimeout(300); await p.evaluate(() => { document.querySelector('.fk-moves ol').scrollTop = 1e5; });
    await p.screenshot({ path: out + name + '.png' }); await c.close();
  }
  await b.close();
})();
