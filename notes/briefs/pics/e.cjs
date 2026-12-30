const { chromium } = require('playwright');
const out = '/tmp/claude-0/s/881837694579/scratchpad/fmock/';
const { Chess } = require('/home/user/chessroyale/node_modules/chess.js');
const SAN = ["e4","e5","Nf3","d6","d4","Bg4","dxe5","Bxf3","Qxf3","dxe5","Bc4","Nf6","Qb3","Qe7","Nc3","c6","Bg5","b5","Nxb5","cxb5","Bxb5+","Nbd7","O-O-O","Rd8","Rxd7","Rxd7"];
const ch = new Chess(); const mv = SAN.map((x) => ch.move(x)); const M = [];
const w = (m) => (m.san.startsWith('O-') ? m.san : (m.captured ? '×' : '') + m.to);
for (let i = 0; i < mv.length; i += 2) M.push([mv[i].piece, w(mv[i]), mv[i + 1].piece, w(mv[i + 1])]);
const cap = (c) => mv.filter((m) => m.captured && m.color === c).map((m) => m.captured);
const CAP = { w: cap('w'), b: cap('b') }, FULL = { w: [...'pnbpprppbnpprqp'], b: [...'npbprppnpqbprpp'] };
const T = mv.map((_, i) => '0:' + String(1 + ((i * 7) % 13)).padStart(2, '0'));
const G = 7;
const inject = async ({ M, T, wide, CAP, full, G, menu }) => {
  const N = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const pc = (c, k) => `<span class="hb-pieces fk-p"><piece class="${c} ${N[k]}"></piece></span>`;
  const strips = [...document.querySelectorAll('.dv-strip')];
  const medals = strips.map((s) => s.querySelector('.re-box').outerHTML);
  strips.forEach((s) => (s.style.visibility = 'hidden'));
  const wrap = document.querySelector('.board-wrap');
  const W = innerWidth, H = innerHeight;
  let b = wrap.getBoundingClientRect();
  const INK = wide ? 22 : 18;
  if (!wide) {
    const size = Math.floor((W - 28) / 8) * 8; const x = (W - size) / 2; const y = 46 + INK + G + 4;
    wrap.style.cssText += `;position:fixed;left:0;top:0;transform-origin:0 0;transform:none;z-index:2`;
    await new Promise((r) => setTimeout(r, 500));
    const now = wrap.querySelector('.hb-container').getBoundingClientRect(); const z = size / now.width;
    wrap.style.transform = `translate(${x - now.left * z}px,${y - now.top * z}px) scale(${z})`;
    b = { left: x, top: y, right: x + size, bottom: y + size, width: size };
  }
  const SZ = wide ? 26 : W < 380 ? 19 : 21, GAP = wide ? 5 : 3.5; const ink = {};
  const inkOf = async (color, k) => {
    const key = color + k; if (ink[key]) return ink[key];
    const h = document.createElement('div'); h.innerHTML = pc(color, k); h.style.cssText = 'position:fixed;left:-99px;--s:40px'; document.body.append(h);
    const url = getComputedStyle(h.querySelector('piece')).backgroundImage.slice(5, -2); h.remove();
    const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 200, 200);
    const d = x.getImageData(0, 0, 200, 200).data; let l = 200, r = 0, t = 200, bt = 0;
    for (let i = 0; i < 40000; i++) if (d[i * 4 + 3] > 60) { const X = i % 200, Y = (i / 200) | 0; l = Math.min(l, X); r = Math.max(r, X + 1); t = Math.min(t, Y); bt = Math.max(bt, Y + 1); }
    return (ink[key] = { l: l / 200, r: r / 200, t: t / 200, b: bt / 200 });
  };
  const caps = async (list, color) => {
    const seen = []; for (const k of list) { const e = seen.find((q) => q[0] === k); if (e) e[1]++; else seen.push([k, 1]); }
    const H = SZ * 0.73; let right = 0; let html = '';
    const put = (k, i, s, r, bottom) => `<span style="position:absolute;right:${r - (1 - i.r) * s}px;bottom:${bottom - (1 - i.b) * s}px;width:${s}px;height:${s}px;--s:${s}px" class="fk-q"><span class="hb-pieces"><piece class="${color} ${N[k]}"></piece></span></span>`;
    for (const [k, c] of seen) {
      const i = await inkOf(color, k);
      if (c === 1) { html += put(k, i, SZ, right, 0); right += (i.r - i.l) * SZ + GAP; continue; }
      if (c > 2) { const w = wide ? 13 : 11; html += `<em style="right:${right}px;width:${w}px">×${c}</em>`; right += w + 0.5; }
      const s = SZ * 0.82, dx = s * 0.3, dy = SZ * 0.73 - (i.b - i.t) * s; const up = Math.min(Math.max(dy, 2), s * 0.24);
      html += put(k, i, s, right, up) + put(k, i, s, right + dx, 0); right += (i.r - i.l) * s + dx + GAP;
    }
    window.__c = (window.__c || '') + ' ' + Math.round(right);
    return `<span class="fk-cap" style="display:block;position:relative;width:${right}px;height:${H}px">${html}</span>`;
  };
  const strip = async (top, name, rank, medal, list, color, time, on) => {
    const d = document.createElement('div'); d.className = `fk-strip ${top ? 'top' : 'bot'}`;
    d.style.cssText = `left:${b.left}px;width:${b.width}px;height:${INK}px;top:${top ? b.top - G - INK : b.bottom + G}px`;
    d.innerHTML = `<b class="fk-name"><span>${name}</span></b><span class="fk-medal">${medal}</span>${wide ? `<span class="fk-rank">${rank}</span>` : ''}<span class="fk-sp"></span>${wide && top ? '<span class="fk-mode"><b>1 v 1</b> · Rapid 7+2</span>' : ''}${await caps(list, color)}<span class="fk-time${on ? ' on' : ''}">${time}</span>`;
    document.body.append(d);
    const nm = d.querySelector('.fk-name'), sp = nm.firstElementChild; let f = wide ? 19 : 17; sp.style.fontSize = f + 'px';
    const min = 11; while (sp.scrollWidth > sp.clientWidth + 0.5 && f > min) { f -= 0.25; sp.style.fontSize = f + 'px'; }
    if (sp.scrollWidth > sp.clientWidth + 0.5) { sp.style.textOverflow = 'ellipsis'; sp.style.overflow = 'hidden'; }
    const box = d.querySelector('.re-box'), art = box.querySelector('img,svg,canvas') || box; const ar = art.getBoundingClientRect(), sr = d.getBoundingClientRect();
    window.__m = (window.__m || []); window.__m.push([Math.round(ar.top - sr.top), Math.round(ar.bottom - sr.bottom), Math.round(ar.width), art.tagName]);
    window.__f = (window.__f || '') + ` ${name} ${f} cut ${sp.scrollWidth - sp.clientWidth};`;
  };
  await strip(true, full ? 'Knightowl_Junior' : 'Knightowl', 'Gold III – 76', medals[0], CAP.b, 'white', '2:42', false);
  await strip(false, full ? 'MaximilianBrown1' : 'You', 'Gold III – 45', medals[1], CAP.w, 'black', '2:31', true);
  // the title, the flag and the gear on one line
  const flag = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5.5 21.5V3.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M6 4.6c2.4-1.4 4.7-1.3 6.9 0.1s4.4 1.5 6.6 0.2v8.8c-2.2 1.3-4.4 1.2-6.6-0.2S8.4 12 6 13.4z" fill="currentColor"/></svg>';
  const gear = document.querySelector('.mm-more'); const gsvg = gear.querySelector('svg').outerHTML; gear.style.visibility = 'hidden';
  if (!wide) document.querySelector('.hud-row').style.visibility = 'hidden';
  const bar = document.createElement('div'); bar.className = 'fk-bar';
  const right = wide ? 29 : b.left; const cy = wide ? b.top - G - INK / 2 : 24;
  bar.style.cssText = `right:${right}px;top:${cy - 18}px`; bar.innerHTML = `<span>${flag}</span><span>${gsvg}</span>`; document.body.append(bar);
  if (!wide) { const t = document.createElement('div'); t.className = 'fk-title'; t.style.cssText = `left:${b.left}px;top:${cy - 18}px`; t.innerHTML = '<b>1 v 1</b><span>Rapid 7+2</span>'; document.body.append(t); }
  const ROW = wide ? 30 : 28;
  const rows = M.map((m, i) => `<li class="fk-row"><span class="fk-no">${i + 1}</span><span class="fk-half">${pc('white', m[0])}<b>${m[1]}</b><i>${T[i * 2]}</i></span><span class="fk-half${i === M.length - 1 ? ' last' : ''}">${pc('black', m[2])}<b>${m[3]}</b><i>${T[i * 2 + 1]}</i></span></li>`).join('');
  const box = document.createElement('ol'); box.className = 'fk-moves';
  document.querySelector('.play-footer')?.remove(); document.querySelector('.dv-chat')?.remove();
  if (wide) { document.querySelector('.dv-box').innerHTML = ''; box.style.cssText = `left:1010px;width:327px;top:${b.top}px;height:${Math.floor(b.width / ROW) * ROW}px`; }
  else { const top = b.bottom + G + INK + 10; const n = Math.floor((H - 8 - top) / ROW); box.style.cssText = `left:${b.left}px;width:${b.width}px;top:${top}px;height:${n * ROW}px`; }
  box.innerHTML = rows; document.body.append(box); box.scrollTop = 1e5;
};
const css = `.dv-status{display:none!important}
.fk-strip{position:fixed;display:flex;z-index:5;white-space:nowrap;gap:6px;color:var(--text)}
.fk-strip.top{align-items:flex-end}.fk-strip.bot{align-items:flex-start}
.fk-name{min-width:0;flex:0 1 auto;font-weight:800;display:block;text-box:trim-both cap alphabetic}.fk-name span{display:block;overflow:clip;overflow-clip-margin:6px;line-height:1.2;text-box:trim-both cap alphabetic}
.fk-medal{flex:none;width:23px;height:18px;position:relative}.fk-medal .re-box{position:absolute!important;left:50%;top:50%;transform:translate(-50%,-50%) scale(.46)}
.fk-rank{font-size:13px;font-weight:700;color:#8a6400;line-height:1;text-box:trim-both cap alphabetic}
.fk-mode{font-size:14px;color:var(--muted,#7b7f8a);text-box:trim-both cap alphabetic;margin-right:8px}.fk-mode b{color:var(--text)}
.fk-strip.bot .fk-medal{margin-top:-2px}
.fk-sp{flex:1 1 0;min-width:0}
.fk-time{flex:none;font-size:22px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;text-box:trim-both cap alphabetic;color:var(--muted,#8a8d96);opacity:.75;margin-left:6px}.fk-time.on{color:var(--text);opacity:1}
.fk-cap{flex:none;display:flex;flex-direction:row-reverse;gap:var(--g);--s:21px;--g:5px;align-items:inherit}
.fk-p{display:block;width:var(--s);height:calc(var(--s)*.73);position:relative;flex:none}.fk-p piece{position:absolute!important;left:0!important;top:calc(var(--s)*-.145)!important;width:var(--s)!important;height:var(--s)!important;transform:none!important}
.fk-q piece{position:absolute!important;left:0!important;top:0!important;width:var(--s)!important;height:var(--s)!important;transform:none!important}
.fk-cap>em{position:absolute;top:-1px;text-align:left;font-style:normal;font-size:10px;font-weight:600;line-height:1;text-box:trim-both cap alphabetic;color:var(--muted,#7b7f8a);letter-spacing:-.3px}
@media(min-width:800px){.fk-cap>em{font-size:11px}}
.fk-one{display:flex;align-items:flex-end}.fk-one em{font-style:normal;font-size:11px;font-weight:700;color:var(--muted,#7b7f8a);line-height:1;text-box:trim-both cap alphabetic;margin-left:-2px}
.fk-cap .fk-one .fk-p{margin:0 calc(var(--s)*-.1)}.fk-one em{margin-left:2px}
.fk-two{display:block;position:relative;width:calc(var(--s)*.98);height:calc(var(--s)*.73)}
.fk-two .fk-p{--s2:calc(var(--s)*.8);position:absolute;width:var(--s2);height:calc(var(--s2)*.73)}.fk-two .fk-p piece{width:var(--s2)!important;height:var(--s2)!important;top:calc(var(--s2)*-.145)!important}
.fk-two .fk-p:nth-child(1){right:0;top:0}.fk-two .fk-p:nth-child(2){left:0;bottom:0}
.fk-bar{position:fixed;display:flex;gap:4px;z-index:6;color:var(--text)}.fk-bar span{width:36px;height:36px;display:grid;place-items:center}.fk-bar span:last-child{margin-right:-8px}
.fk-title{position:fixed;height:36px;display:flex;align-items:center;gap:8px;color:var(--text)}.fk-title b{font-size:19px;font-weight:800}.fk-title span{font-size:14px;font-weight:600;color:var(--muted,#7b7f8a)}
.fk-moves{position:fixed;list-style:none;margin:0;padding:0;overflow:hidden;color:var(--text);z-index:4}
.fk-row{display:grid;grid-template-columns:28px 1fr 1fr;align-items:center;height:28px;font-size:14px}
.fk-no{color:var(--muted,#7b7f8a);font-size:12px}
.fk-half{display:flex;align-items:center;gap:7px;height:100%;padding:0 8px 0 6px;--s:18px}.fk-half b{font-weight:700}.fk-half i{margin-left:auto;font-style:normal;font-size:12px;color:var(--muted,#7b7f8a);font-variant-numeric:tabular-nums}
.fk-half.last{background:rgba(214,158,30,.2);border-radius:7px}
[data-theme=dark] :is(.fk-row,.fk-cap) piece.black{filter:drop-shadow(0 0 .7px #fff) drop-shadow(0 0 .7px #fff)}[data-theme=dark] .fk-rank{color:#e0aa2e}
@media(max-width:380px){.fk-cap{--s:19px;--g:4px}}
@media(min-width:800px){.fk-cap{--s:26px;--g:7px}.fk-time{font-size:26px}.fk-row{height:30px}.fk-strip{gap:8px}.fk-medal{width:27px;height:22px}.fk-medal .re-box{transform:translate(-50%,-50%) scale(.54)}}
`;
(async () => {
  const b = await chromium.launch(); const only = process.argv[2]?.split(',');
  for (const [name, W, H, theme, full] of [['a1', 390, 844, 'light', false], ['w2', 390, 844, 'dark', true], ['w1', 360, 640, 'light', true], ['p1', 1366, 768, 'light', false], ['p2', 1366, 768, 'dark', true]]) {
    if (only && !only.includes(name)) continue;
    const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: W < 800, hasTouch: W < 800, colorScheme: theme });
    const p = await c.newPage(); await p.goto('http://localhost:5391/?scene=duel-play&focus&theme=' + theme); await p.waitForSelector('.dv-strip', { timeout: 60000 }); await p.waitForTimeout(2200);
    await p.addStyleTag({ content: css }); await p.evaluate(inject, { M, T, wide: W > 800, CAP: full ? FULL : CAP, full, G });
    await p.waitForTimeout(300); await p.evaluate(() => (document.querySelector('.fk-moves').scrollTop = 1e5)); await p.waitForTimeout(100);
    console.log(name, await p.evaluate(() => window.__f + window.__c + JSON.stringify((({left,top,right,bottom})=>[left,top,right,bottom])(document.querySelector('.hb-container').getBoundingClientRect()))));  await p.screenshot({ path: out + name + '.png' }); await c.close();
  }
  await b.close();
})();
