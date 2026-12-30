/**
 * MOCK-UP (Dec 30, second look): the Mythic boards' moving borders, laid just outside the squares over the board's frame and under everything
 * else, as the frame is. Every part moves by transform or opacity alone, on the compositor, with no script once it's up.
 *
 * The trick they share: each side of the board is a strip (its x runs clockwise, its foot on the squares' edge), and a strip holds a window
 * that slides along it while the picture inside slides back by as much. So the picture stands still and only the window's edge travels: a
 * line that moves round the board, uncovering one picture and covering another.
 */
import { MYTHIC_ART as ART } from "@chessroyale/core";
import type { ComponentChildren } from "preact";

const pct = (v: number) => `${Math.round(v * 100000) / 1000}%`;
const at = (k: number) => ["0px, 0px", "var(--W), 0px", "var(--W), var(--W)", "0px, var(--W)"][k % 4]!;
/** Once round the board, clockwise from the top left corner, in the first `share` of a cycle: a leg a side, the turn at each corner in a leg's last twentieth. */
function lap(name: string, share: number): string {
  const leg = share / 4;
  let out = "";
  for (let k = 0; k < 4; k++) {
    out += `${pct(k * leg)}{transform:translate(${at(k)}) rotate(${k * 90}deg)}`;
    out += `${pct((k + 1) * leg - leg * 0.05)}{transform:translate(${at(k + 1)}) rotate(${k * 90}deg)}`;
  }
  out += share < 1 ? `${pct(share)},100%{transform:translate(0px, 0px) rotate(360deg)}` : `100%{transform:translate(0px, 0px) rotate(360deg)}`;
  const fade = share < 1 ? `@keyframes ${name}-in{0%{opacity:0}${pct(share * 0.03)}{opacity:1}${pct(share * 0.97)}{opacity:1}${pct(share)},100%{opacity:0}}` : "";
  return `@keyframes ${name}{${out}}${fade}`;
}
/** A window's slide over its strip and its picture's slide back: in over `leg` of the cycle, whole until `out`, away over the next `leg` (or it stays: `out` none). */
function slide(name: string, leg: number, out?: number): string {
  const l = leg * 0.95;
  const go = (sign: number) =>
    `0%{transform:translateX(${-100 * sign}%)}${pct(l)}{transform:none}` + (out === undefined ? "100%{transform:none}" : `${pct(out)}{transform:none}${pct(out + l)},100%{transform:translateX(${100 * sign}%)}`);
  return `@keyframes ${name}{${go(1)}}@keyframes ${name}-back{${go(-1)}}`;
}

/** The gleam's window: a fifth of a side long, a side in a quarter of its lap. */
const GLEAM = 0.2;
const gleamLeg = ((5 / 20) * (1 + GLEAM)) / 4;

const CSS = `
.mb{position:absolute;top:0;left:0;width:0;height:0;z-index:-2;pointer-events:none;--W:var(--board-width,300px);--t:var(--edge-side)}
.mb-side{position:absolute;top:0;left:0;width:var(--W);height:var(--t);transform-origin:0 0}
.mb-side[data-k="0"]{--t:var(--edge-w);transform:translate(0,calc(-1 * var(--edge-w)))}
.mb-side[data-k="1"]{transform:translate(calc(var(--W) + var(--edge-side)),0) rotate(90deg)}
.mb-side[data-k="2"]{--t:var(--edge-w);transform:translate(var(--W),calc(var(--W) + var(--edge-w))) rotate(180deg)}
.mb-side[data-k="3"]{transform:translate(calc(-1 * var(--edge-side)),var(--W)) rotate(-90deg)}
.mb-clip{overflow:hidden}
.mb-win,.mb-pic,.mb-fill{position:absolute;top:0;left:0;width:100%;height:100%}
.mb-win{overflow:hidden}
.mb-pic,.mb-fill{background-size:calc(var(--t) * 18) 100%;background-repeat:round no-repeat}
.mb-lap{position:absolute;top:0;left:0;width:0;height:0}
.mb-at{position:absolute;bottom:0;left:0;background-size:100% 100%;transform:translateX(-50%)}
.mb-puff{position:absolute;background:${ART.puff} 0 0/100% 100%;opacity:0;animation:mb-puff 2.1s ease-out infinite}
@keyframes mb-puff{0%{opacity:0;transform:scale(.35)}25%{opacity:1}100%{opacity:0;transform:translateY(-40%) scale(1.5)}}
.mb-bit{position:absolute;width:2px;height:2px;border-radius:1px;opacity:0;animation:mb-bit 1.4s ease-out infinite}
@keyframes mb-bit{0%{opacity:0;transform:none}15%{opacity:1}100%{opacity:0;transform:translate(9px,-11px)}}
${slide("mb-half", 0.25, 0.5)}
${lap("mb-round", 1)}
.mb-half{animation:mb-half 20s linear infinite}.mb-half>.mb-pic{animation:mb-half-back 20s linear infinite}
.mb-flick{animation:mb-flicker-a 2.9s ease-in-out infinite}
.mb-round{animation:mb-round 20s linear infinite}
@keyframes mb-seg{0%{opacity:0}9%{opacity:1}30%{opacity:.9}40%,100%{opacity:0}}
.mb-seg{position:absolute;top:0;height:100%;width:25%;overflow:hidden;opacity:0;animation:mb-seg 16s ease-in-out infinite}
.mb-seg>.mb-fill{width:400%}
.mb-round16{animation:mb-round 16s linear infinite}
@keyframes mb-shoot{0%{transform:translateX(0);opacity:0}.6%{opacity:1}3%{opacity:1}4.1%{transform:translateX(calc(var(--W) - 60px));opacity:0}100%{transform:translateX(calc(var(--W) - 60px));opacity:0}}
.mb-shoot{position:absolute;top:-10%;left:-60px;width:110px;height:120%;background:${ART.star} 0 0/100% 100%;opacity:0;animation:mb-shoot 40s cubic-bezier(.3,.1,.6,1) infinite}
${slide("mb-lit", 6 / 24 / 4)}
@keyframes mb-lit-out{0%,34%{opacity:1}48%,100%{opacity:0}}
.mb-lit{animation:mb-lit 24s linear infinite,mb-lit-out 24s ease-in-out infinite}.mb-lit>.mb-pic{animation:mb-lit-back 24s linear infinite}
${lap("mb-run", 6 / 24)}
.mb-run{animation:mb-run 24s linear infinite,mb-run-in 24s linear infinite}
${lap("mb-gleam", 5 / 20)}
@keyframes mb-gl{0%{transform:translateX(-100%)}${pct(gleamLeg)},100%{transform:translateX(${100 / GLEAM}%)}}
@keyframes mb-gl-back{0%{transform:translateX(${GLEAM * 100}%)}${pct(gleamLeg)},100%{transform:translateX(-100%)}}
.mb-gl{-webkit-mask-image:linear-gradient(90deg,transparent,#000 40%,#000 60%,transparent);mask-image:linear-gradient(90deg,transparent,#000 40%,#000 60%,transparent);width:${GLEAM * 100}%;animation:mb-gl 20s linear infinite}
.mb-gl>.mb-pic{width:${100 / GLEAM}%;animation:mb-gl-back 20s linear infinite}
.mb-gl::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgb(255 244 190/.3) 50%,transparent)}
@keyframes mb-open{0%,2%{transform:scale(.1) rotate(-70deg);opacity:0}7%{transform:scale(1.12) rotate(6deg);opacity:1}9%,38%{transform:none;opacity:1}47%,100%{transform:scale(.1) rotate(-50deg);opacity:0}}
.mb-flower{position:absolute;width:calc(var(--edge-side) * 1.45);height:calc(var(--edge-side) * 1.45);margin:calc(var(--edge-side) * -.725) 0 0 calc(var(--edge-side) * -.725)}
.mb-flower>i{position:absolute;inset:0;background-size:100% 100%}
.mb-bloom{animation:mb-open 36s ease-in-out infinite}
@keyframes mb-drift{
0%,4%{transform:translate(calc(var(--W) * .3),calc(var(--edge-w) * -.5))}
8%{transform:translate(calc(var(--W) * .42),calc(var(--edge-w) * -1.1))}
12%{transform:translate(calc(var(--W) * .56),calc(var(--edge-w) * -.3))}
16%{transform:translate(calc(var(--W) * .72),calc(var(--edge-w) * -1.05))}
20%{transform:translate(calc(var(--W) * .88),calc(var(--edge-w) * -.45))}
23%{transform:translate(calc(var(--W) + var(--edge-side) * .6),calc(var(--edge-w) * -.7))}
26%{transform:translate(calc(var(--W) + var(--edge-side) * .4),calc(var(--W) * .12))}
30%{transform:translate(calc(var(--W) + var(--edge-side) * .6),calc(var(--W) * .23))}
34%,54%{transform:translate(calc(var(--W) + var(--edge-side) * .5),calc(var(--W) * .34))}
58%{transform:translate(calc(var(--W) + var(--edge-side) * .6),calc(var(--W) * .24))}
62%{transform:translate(calc(var(--W) + var(--edge-side) * .35),calc(var(--W) * .13))}
66%{transform:translate(calc(var(--W) + var(--edge-side) * .5),calc(var(--edge-w) * -.8))}
70%{transform:translate(calc(var(--W) * .87),calc(var(--edge-w) * -.4))}
74%{transform:translate(calc(var(--W) * .7),calc(var(--edge-w) * -1.05))}
78%{transform:translate(calc(var(--W) * .52),calc(var(--edge-w) * -.35))}
82%{transform:translate(calc(var(--W) * .4),calc(var(--edge-w) * -1))}
86%,100%{transform:translate(calc(var(--W) * .3),calc(var(--edge-w) * -.5))}}
.mb-fly{position:absolute;top:0;left:0;width:0;height:0;animation:mb-drift 36s ease-in-out infinite}
.mb-fly>i{position:absolute;width:15px;height:15px;margin:-7.5px;background:${ART.fly} 0 0/100% 100%;animation:mb-pulse 1.9s ease-in-out infinite}
@keyframes mb-pulse{0%,100%{opacity:.75}50%{opacity:1}}
.mb-still *,.mb-still *::after{animation:none!important}
.mb-still .mb-lap,.mb-still .mb-shoot,.mb-still .mb-fly,.mb-still .mb-gl,.mb-still .mb-lit,.mb-still .mb-flick{display:none}
.mb-still .mb-away{transform:translateX(-100%)}
@media (prefers-reduced-motion:reduce){
.mb *,.mb *::after{animation:none!important}
.mb .mb-lap,.mb .mb-shoot,.mb .mb-fly,.mb .mb-gl,.mb .mb-lit,.mb .mb-flick{display:none}
.mb .mb-away{transform:translateX(-100%)}}
`;
function install() {
  if (typeof document === "undefined" || document.getElementById("mythic-border")) return;
  const s = document.createElement("style");
  s.id = "mythic-border";
  s.textContent = CSS;
  document.head.append(s);
}

const K = [0, 1, 2, 3] as const;
const Side = ({ k, clip, children }: { k: number; clip?: boolean; children: ComponentChildren }) => (
  <div class={`mb-side${clip ? " mb-clip" : ""}`} data-k={k}>
    {children}
  </div>
);
const wait = (s: number) => ({ animationDelay: `${s}s` });

/** Way 1: the line where they meet travels round the board. Fire licks forward over the ice; half a lap behind, ice grows back over the fire. */
function FireAndIce() {
  const T = 20;
  // (`from`: seconds into the cycle that this one comes to the top's left end.)
  const half = (k: number, art: string, from: number, away: boolean, extra?: ComponentChildren) => {
    const d = wait(from + (k * T) / 4 - 2 * T);
    return (
      <div class={`mb-win mb-half${away ? " mb-away" : ""}`} style={d}>
        <div class="mb-pic" style={{ ...d, backgroundImage: art }}>
          {extra}
        </div>
      </div>
    );
  };
  return (
    <>
      {K.map((k) => (
        <Side key={k} k={k} clip>
          {half(k, ART.ice, T / 2, k === 0 || k === 3)}
          {half(k, ART.fire, 0, k === 1 || k === 2, <div class="mb-fill mb-flick" style={{ backgroundImage: ART.flicker, ...wait(-k * 0.8) }} />)}
        </Side>
      ))}
      <div class="mb-lap mb-round" style={wait(-2 * T)}>
        <i class="mb-at" style={{ width: "30px", height: "14px", backgroundImage: ART.fireFront }} />
        <i class="mb-puff" style={{ left: "4px", bottom: "1px", width: "13px", height: "13px" }} />
        <i class="mb-puff" style={{ left: "10px", bottom: "0", width: "11px", height: "11px", ...wait(-1.1) }} />
        <i class="mb-bit" style={{ left: "6px", bottom: "7px", background: "#ffe08a" }} />
      </div>
      <div class="mb-lap mb-round" style={wait(T / 2 - 2 * T)}>
        <i class="mb-at" style={{ width: "30px", height: "14px", backgroundImage: ART.iceFront }} />
        <i class="mb-puff" style={{ left: "5px", bottom: "1px", width: "12px", height: "12px", ...wait(-0.6) }} />
        <i class="mb-bit" style={{ left: "8px", bottom: "5px", background: "#ff9a3a", ...wait(-0.7) }} />
      </div>
    </>
  );
}

/** Way 2: ice all the way round, and fire running inside it: the cracks glow as it passes, a few flames break out, then they freeze over. */
function FireInIce() {
  const T = 16;
  return (
    <>
      {K.map((k) => (
        <Side key={k} k={k}>
          <div class="mb-fill" style={{ backgroundImage: ART.slab }} />
          {K.map((j) => (
            <div key={j} class="mb-seg" style={{ left: `${j * 25}%`, ...wait(((k * 4 + j) * T) / 16 - 2 * T) }}>
              <div class="mb-fill" style={{ left: `${-j * 100}%`, backgroundImage: ART.veins }} />
            </div>
          ))}
        </Side>
      ))}
      {/* (The frost closing behind it: where the last glow is going out.) */}
      <div class="mb-lap mb-round16" style={wait(T * 0.36 - 2 * T)}>
        <i class="mb-at" style={{ width: "24px", height: "15px", backgroundImage: ART.frost }} />
      </div>
    </>
  );
}

const Starlight = () => (
  <>
    {[0, 1].map((i) => (
      <Side key={i} k={i} clip>
        <div class="mb-shoot" style={wait(i * 20)} />
      </Side>
    ))}
  </>
);

/** The torchlight's run: one flame carried round the wall, every arch it passes catching; all of them burn a while, then settle. */
const Colosseum = () => (
  <>
    {K.map((k) => (
      <Side key={k} k={k} clip>
        <div class="mb-win mb-lit" style={{ transform: "translateX(-100%)", ...wait(k * 1.5) }}>
          <div class="mb-pic" style={{ backgroundImage: ART.torches, ...wait(k * 1.5) }} />
        </div>
      </Side>
    ))}
    <div class="mb-lap mb-run">
      <i class="mb-at" style={{ width: "21px", height: "15px", backgroundImage: ART.torch }} />
    </div>
  </>
);

const CrownJewels = () => (
  <>
    {K.map((k) => (
      <Side key={k} k={k} clip>
        <div class="mb-win mb-gl" style={{ transform: "translateX(-100%)", ...wait(k * 1.25) }}>
          <div class="mb-pic" style={{ backgroundImage: ART.bright[k], ...wait(k * 1.25) }} />
        </div>
      </Side>
    ))}
  </>
);

/** A firefly drifts from one flower to another round the corner; the bud opens as it lands. Eighteen seconds on, it drifts home. */
const Garden = () => (
  <>
    {(
      [
        ["calc(var(--W) * .3)", "calc(var(--edge-w) * -.5)", 0.86 * 36],
        ["calc(var(--W) + var(--edge-side) * .5)", "calc(var(--W) * .34)", 0.33 * 36],
      ] as const
    ).map(([left, top, opens], i) => (
      <div key={i} class="mb-flower" style={{ left, top }}>
        <i style={{ backgroundImage: ART.bud }} />
        <i class="mb-bloom" style={{ backgroundImage: ART.bloom, ...wait(opens - 36) }} />
      </div>
    ))}
    <div class="mb-fly">
      <i />
    </div>
  </>
);

const BORDERS: Record<string, () => ComponentChildren> = { "fire-and-ice": FireAndIce, "fire-in-ice": FireInIce, starlight: Starlight, "firefly-garden": Garden, colosseum: Colosseum, "crown-jewels": CrownJewels };

export function MythicBorder({ skin, still }: { skin: string; still?: boolean }) {
  const Border = BORDERS[skin];
  if (!Border) return null;
  install();
  return (
    <div class={`mb${still ? " mb-still" : ""}`} aria-hidden="true">
      <Border />
    </div>
  );
}
