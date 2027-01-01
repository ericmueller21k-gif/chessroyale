const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); 
  for (const [w, row] of [[360, 304], [390, 366], [430, 406], [900, 400], [1366, 640]]) {
    const p = await b.newPage({ viewport: { width: w, height: 1400 }, deviceScaleFactor: 2 });
    await p.goto("http://localhost:5199/"); await p.waitForTimeout(1500);
    const r = await p.evaluate((row) => {
      const d = document.createElement("div"); d.id = "dd"; d.style.cssText = `position:fixed;top:0;left:0;z-index:99999;width:${row}px;background:#ddd`; document.body.append(d);
      const out = [];
      const add = (name, html) => { d.insertAdjacentHTML("beforeend", `<div class="history-nav boss-dock-main"><button class="nav-btn">«</button><div class="boss-dock-status"><div class="dk-text">${html}</div><span class="dk-clock">10:00</span></div><button class="nav-btn">»</button></div>`);
        const t = d.lastElementChild.querySelector(".dk-text"); const f = t.firstElementChild; const k=[...t.children].filter(e=>e.scrollWidth>e.clientWidth+1).length;
        out.push(`${k ? "CUT" : "ok "} ${name}: room ${t.clientWidth}, first line ${f.scrollWidth}/${f.clientWidth}: ${f.innerText.trim()}`); };
      const crown = `<svg class="glyph" style="width:1.1em;height:1.1em"></svg>`;
      const two = (a, l, bb, s) => `<span class="${a}">${l}</span>\n<span class="${bb}">${s}</span>`;
      for (const he of ["He", "She"]) add(`${he} strikes`, `<span><strong>${crown} ${he} strikes the boss!</strong> <span class="muted dock-roomy">Clock stopped.</span></span>`);
      for (const [n, he] of [["The God King","He"],["The Storm Wizard","He"],["The God Queen","She"],["The Ninja","He"],["Reina","She"]]) {
        add(`${n} answers`, `<span class="dock-line"><strong>${crown} ${two("dock-roomy", n + " answers the call…", "dock-tight", he + " answers…")}</strong></span>`);
        add(`${n} fallen`, `<span class="dock-line"><strong class="gold">${crown} ${two("dock-roomy", n + " has fallen", "dock-tight", he + " has fallen")}</strong></span><span class="dock-line muted"><span class="dock-roomy">${he} leaves you </span>⚡×3</span>`);
        add(`${n} plays`, `<span class="dock-line"><strong class="gold">${crown} ${two("dock-long", n.replace("The ","") + " plays exd8=Q#", "dock-short", he + " plays exd8=Q#")}</strong></span><span class="dock-line muted dock-roomy">You called ${he === "He" ? "him" : "her"} · no score</span>`); }
      return out;
    }, row);
    console.log(w + "\n" + r.join("\n")); await p.locator("#dd").screenshot({ path: `/tmp/claude-0/s/881837694579/scratchpad/dock-${w}.png` }); await p.close();
  }
  await b.close();
})();
