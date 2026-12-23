/**
 * The mockup itself (Eric, Dec 23: "a little information thing that we can click that shows … a check next to each level of difficulty …
 * where it currently is in Chess Town"): what would be added to the boss's card in the town, to the Boss Battle screen's stage, and the
 * panel its button opens. Laid into the running game by stills.spec.ts with made-up numbers; the app has none of this.
 */
export interface Mock {
  name: string;
  /** The boss's level in Chess Town now, and the highest beaten there (null: none yet). */
  level: string;
  best: string | null;
  /** The Boss Battle difficulties beaten, easiest first. */
  beaten: number;
}

export const CSS = `
.tl-i{position:absolute;display:grid;place-items:center;width:40px;height:40px;padding:0;border:0;background:none;cursor:pointer;font-family:Archivo,system-ui,sans-serif}
.tl-i span{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;border:1.5px solid currentColor;font:800 13px/1 Archivo,system-ui,sans-serif}
.town-card .tl-i{top:0;right:0;color:#d9bb8c}
.town-card.tl h2{margin:0 26px 2px}
.town-card .tl-lvl{margin:0 0 6px;font:700 13px/1.35 Archivo,sans-serif;color:#f3d58a}
.bs-stage .bs-side{position:relative}
.bs-stage .tl-i{right:max(-6px,calc(50% - 130px));color:var(--fd-text)}
.tl-sheet{gap:14px}
.tl-sheet .fd-sheet-head h2{font-size:20px}
.tl-part{display:flex;flex-direction:column;gap:8px}
.tl-part h3{margin:0;font-size:15px;font-weight:800}
.tl-part p{margin:0;font-size:14px;line-height:1.4;color:var(--fd-muted)}
.tl-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tl-box{padding:10px 8px;border-radius:14px;background:var(--fd-panel-2);text-align:center}
.tl-box b{display:block;font:400 24px/1.2 "Archivo Black",Archivo,sans-serif}
.tl-box small{font-size:13px;color:var(--fd-muted)}
.tl-rows{margin:0;padding:0;list-style:none;border-radius:14px;background:var(--fd-panel-2)}
.tl-rows li{display:flex;align-items:center;justify-content:space-between;height:42px;padding:0 14px;font-size:15px;font-weight:700}
.tl-rows li+li{border-top:1px solid var(--fd-line)}
.tl-rows svg,.tl-rows i{width:22px;height:22px;box-sizing:border-box}
.tl-rows i{border:2px solid var(--fd-dim);border-radius:50%;opacity:.55}
`;

export const infoButton = (name: string) => `<button type="button" class="tl-i" aria-label="${name}'s levels"><span aria-hidden="true">i</span></button>`;

const CHECK = `<svg viewBox="0 0 22 22" role="img" aria-label="Beaten"><circle cx="11" cy="11" r="11" fill="var(--fd-green)"/><path d="M6 11.500l3.400 3.400L16 8.200" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const DIFFICULTIES = ["Very easy", "Easy", "Medium", "Hard", "Very hard"];

export const panel = (m: Mock) => `<div class="fd-sheet-scrim tl-scrim"><div class="fd-sheet tl-sheet" role="dialog" aria-modal="true" aria-labelledby="tl-title" style="animation:none">
<div class="fd-sheet-head"><h2 id="tl-title">${m.name}</h2><button type="button" class="fd-icon-btn" aria-label="Close">✕</button></div>
<section class="tl-part"><h3>Chess Town</h3>
<div class="tl-two"><div class="tl-box"><b>${m.level}</b><small>Level now</small></div><div class="tl-box"><b>${m.best ?? "None yet"}</b><small>Highest beaten</small></div></div>
<p>A win raises the level and a loss lowers it.</p></section>
<section class="tl-part"><h3>Boss Battle</h3>
<ul class="tl-rows">${DIFFICULTIES.map((d, i) => `<li><span>${d}</span>${i < m.beaten ? CHECK : `<i role="img" aria-label="Not beaten yet"></i>`}</li>`).join("")}</ul></section>
</div></div>`;
