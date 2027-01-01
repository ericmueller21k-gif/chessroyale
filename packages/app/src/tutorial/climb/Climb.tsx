import { useLayoutEffect, useRef } from "preact/hooks";
import { FrontFrame } from "../../components/FrontMenu.tsx";
import { PAWN_PATH } from "../../components/Items.tsx";
import { useMedia } from "../../components/QuickChat.tsx";
import { tt } from "../words.ts";
import { BOARDS, type ClimbDemo } from "./climb.ts";
import { NO_NAV } from "../duel/View.tsx";
import "./climb.css";

/** A chessboard lying flat, seen from its front: 100 wide, `DEEP` deep, its far side `FAR` wide; under it its front edge. */
const [FAR, DEEP, EDGE] = [76, 36, 10];
/** A corner of its squares: `c` of 8 across, `r` of 8 from the far side. (Nearer rows are deeper, as they look.) */
function corner(c: number, r: number): string {
  const y = (DEEP * r * FAR) / (r * FAR + (8 - r) * 100);
  const w = FAR + ((100 - FAR) * y) / DEEP;
  return `${(50 + w * (c / 8 - 0.5)).toFixed(2)} ${y.toFixed(2)}`;
}
const cells = (dark: boolean) =>
  Array.from({ length: 64 }, (_, i) => [i % 8, i >> 3] as const)
    .filter(([c, r]) => ((c + r) % 2 === 1) === dark)
    .map(([c, r]) => `M${corner(c, r)}L${corner(c + 1, r)}L${corner(c + 1, r + 1)}L${corner(c, r + 1)}Z`)
    .join("");
const DARK = cells(true);
const TOP = `M${corner(0, 0)}L${corner(8, 0)}L100 ${DEEP}V${DEEP + EDGE}H0V${DEEP}Z`;

export function ClimbView({ demo: d }: { demo: ClimbDemo }) {
  const computer = useMedia("(min-width: 1024px)");
  return (
    <FrontFrame page="queue" nav={computer ? NO_NAV : undefined}>
      <ClimbPage demo={d} />
    </FrontFrame>
  );
}

/** The top board is always on the left, so the meter's words have the corner beside it. */
const sideOf = (i: number) => ((BOARDS - 1 - i) % 2 ? "right" : "left");
const place = (i: number) => ({ "--i": i, "--x": `var(--${sideOf(i)})` });

function ClimbPage({ demo: d }: { demo: ClimbDemo }) {
  const { run, at, over } = d;
  const pawn = useRef<HTMLSpanElement>(null);
  const was = useRef({ run, at });
  // (He's drawn on his new board and hops there from the last one, over its edge.)
  useLayoutEffect(() => {
    const from = was.current;
    was.current = { run, at };
    const el = pawn.current;
    if (!el || from.run !== run || at !== from.at + 1 || d.ctx.ahead() || d.ctx.reduced) return;
    const css = getComputedStyle(el);
    const [step, left, right] = ["--step", "--left", "--right"].map((n) => parseFloat(css.getPropertyValue(n)));
    const dx = (sideOf(at) === "left" ? 1 : -1) * (right! - left!);
    el.animate(
      [
        { transform: `translate(${dx}px, ${step}px)`, easing: "cubic-bezier(0.3, 0, 0.6, 1)" },
        { transform: `translate(${dx * 0.42}px, ${-step! * 0.25}px)`, offset: 0.55, easing: "cubic-bezier(0.5, 0, 0.8, 0.6)" },
        { transform: "none" },
      ],
      { duration: d.hop },
    );
  }, [run, at]);
  const found = over < 0 ? 0 : run.games[over]!.found;
  return (
    <div class="tcl-page" style={{ "--boards": BOARDS }}>
      <div class={`tcl ${run.id}${d.off ? " off" : ""}${d.acted ? " acted" : ""}${d.deep >= 0 ? " deep" : ""}`} data-tut="climb" aria-hidden="true">
        {Array.from({ length: BOARDS }, (_, i) => {
          const game = i <= over ? run.games[i] : undefined;
          return (
            <div key={i} class={`tcl-game${game ? " over" : ""}${game?.odd ? " odd" : ""}${d.acted && i === at ? " last" : ""}${i <= d.deep ? " swept" : ""}`} style={place(i)}>
              <svg viewBox={`-2 -2 104 ${DEEP + EDGE + 4}`}>
                <path class="top" d={TOP} />
                <path class="dark" d={DARK} />
                <rect y={DEEP} width={100} height={EDGE} />
                <path class="ring" d={TOP} />
              </svg>
            </div>
          );
        })}
        <i class="tcl-beam" style={place(at)} />
        <i class="tcl-scan" style={{ "--i": Math.max(0, d.deep) }} />
        <span class="tcl-pawn" ref={pawn} style={place(at)}>
          <svg viewBox="8 6 29 35">
            <path d={PAWN_PATH} />
          </svg>
        </span>
        <div class="tcl-meter">
          <i style={{ "--found": found }} />
        </div>
        <span class="tcl-enough">{tt("tutorial.climb.full")}</span>
        {/* (Where he talks on a computer.) */}
        <i class="tcl-spot" data-tut="climb-spot" />
        <p class="tcl-from">{tt("tutorial.climb.from")}</p>
      </div>
    </div>
  );
}
