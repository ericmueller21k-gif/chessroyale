/** Dev only (not in the build): stills of the tutorial's small town for Eric. `?at=start|meet|moo|hollow|talk`; the box is a stand-in for the kit's. */
import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { TownScene } from "../tutorial/town/scene.ts";
import "../styles.css";

const LINES: Record<string, string> = {
  start: "This is Chess Town. The bosses live here.",
  meet: "He isn't saying anything. I think he wants you to follow him.",
  moo: "Tap the lit square to walk there.",
  hollow: "That's Hollow. He likes the dark.",
  talk: "",
};
const at = new URLSearchParams(location.search).get("at") ?? "start";

function Preview() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [bubbles, set] = useState<{ x: number; y: number; text: string }[]>([]);
  useEffect(() => {
    let id = 0;
    void TownScene.start(cv.current!).then((s) => {
      const p = s.place.stops;
      s.resize(innerWidth, innerHeight, devicePixelRatio);
      const put = (you: { x: number; y: number }, sh: { x: number; y: number } | null, cam: { x: number; y: number }) => {
        s.you.put(you);
        if (sh) (s.shadow.put(sh), s.show(true, true));
        s.look(cam, true);
      };
      if (at === "start") put(p.you, null, p.you);
      if (at === "meet") (put(p.you, p.meet, { x: 16, y: 12 }), s.turn("front"));
      if (at === "moo") (put({ x: p.moo.you.x - 2, y: p.moo.you.y }, p.moo.shadow, { x: p.moo.you.x + 0.6, y: 12 }), s.turn("side", true), (s.lit = p.moo.you));
      if (at === "hollow" || at === "talk") (s.hollowOut(true, true), put(p.hollow.you, p.hollow.shadow, { x: p.hollow.shadow.x + 0.4, y: 12 }), s.turn("side"));
      const loop = (t: number) => (s.draw(t), (id = requestAnimationFrame(loop)));
      id = requestAnimationFrame(loop);
      setTimeout(() => {
        const a = s.screenOf(p.hollow.boss.x, p.hollow.boss.y, 2.7)!;
        const b = s.screenOf(p.hollow.shadow.x, p.hollow.shadow.y, 1.6)!;
        if (at === "talk") set([{ ...a, text: "You brought someone." }, { ...b, text: "• • •" }]);
        (window as unknown as { __ready: boolean }).__ready = true;
      }, 1500);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#000" }}>
      <canvas ref={cv} style={{ position: "absolute", left: 0, top: 0 }} />
      {bubbles.map((b) => (
        <div style={{ position: "absolute", left: b.x, top: b.y, transform: "translate(-50%,-100%)", background: "#fff", color: "#1d1b19", borderRadius: 12, padding: "5px 10px", font: "500 13px/17px Archivo, system-ui", whiteSpace: "nowrap" }}>{b.text}</div>
      ))}
      {LINES[at] && <div style={{ position: "absolute", ...(innerWidth >= 900 ? { right: 16, bottom: 16, width: 340, height: 168 } : { left: 12, right: 12, bottom: 12, height: 122 }), background: "#fffdf6", color: "#20242e", borderRadius: 16, padding: "12px 16px", boxSizing: "border-box", font: "500 17px/24px Archivo, system-ui" }}>{LINES[at]}</div>}
      <div style={{ position: "absolute", left: 10, top: 8, padding: "5px 11px", borderRadius: 999, background: "rgba(12,14,20,.82)", color: "#fff", font: "600 13px/18px Archivo, system-ui" }}>Skip tutorial</div>
    </div>
  );
}
render(<Preview />, document.getElementById("app")!);
