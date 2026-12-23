import { useLayoutEffect, useRef } from "preact/hooks";
import type { SoloMatch } from "../../solo.ts";
import { BattleView, loadBattle } from "../BattleView.tsx";
import { inARow, type TutorialPiece } from "../in-a-row.tsx";
import { TOWN_OPENING, town } from "../town/index.ts";
import { HollowFight, SETTINGS } from "./fight.ts";
import { steps } from "./steps.ts";

let Solo: typeof SoloMatch;

/** An empty frame round your pawn and your champion, wherever this screen puts them, so the light on your side is one box. */
function SideFrame() {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const place = () => {
      frame = requestAnimationFrame(place);
      const f = el.current!;
      const stage = f.parentElement!;
      // (His crowns hang under his box, and his cape sticks out of it a little.)
      const boxes = [...stage.querySelectorAll('[data-tut="you-pawn"], [data-tut="champion"], .gk-unit-charges')].map((e) => e.getBoundingClientRect());
      const o = stage.getBoundingClientRect();
      const left = Math.max(o.left, Math.min(...boxes.map((r) => r.left)) - 8);
      const top = Math.min(...boxes.map((r) => r.top)) - 8;
      const right = Math.min(o.right, Math.max(...boxes.map((r) => r.right)) + 8);
      const bottom = Math.min(o.bottom, Math.max(...boxes.map((r) => r.bottom)) + 8);
      const at = { left: left - o.left, top: top - o.top, width: right - left, height: bottom - top };
      for (const [k, v] of Object.entries(at)) f.style.setProperty(k, `${v}px`);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div ref={el} data-tut="your-side" style={{ position: "absolute", pointerEvents: "none", borderRadius: "12px" }} />;
}

/** The scripted fight with Hollow on the game's own screens (fight.ts), a step at a time (steps.ts). It begins from black. */
const fight: TutorialPiece<HollowFight> = {
  words: "boss",
  load: async () => {
    const [screens, { loadSolo }] = await Promise.all([loadBattle(), import("../../match-load.ts")]);
    const solo = await loadSolo();
    if (!solo) throw new Error("The battle didn't load");
    Solo = solo.SoloMatch;
    screens.prewarmBoss("Hollow");
  },
  open: (ctx) => new HollowFight(ctx, (demo) => new Solo([], ctx.you.name, SETTINGS, false, false, demo)),
  steps,
  View: ({ demo }) => (demo.black ? <div style={{ height: "100%", background: "#000" }} /> : <><BattleView match={demo.match} />{demo.side && <SideFrame />}</>),
};

/** The Boss Battle tutorial: the walk through the town to his home (town/), then the battle. With no WebGL there's no town: just the battle. */
export const part = inARow("boss", [town, fight], { opening: TOWN_OPENING, keepPawn: true });
