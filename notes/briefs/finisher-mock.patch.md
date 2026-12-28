diff --git a/packages/app/src/components/Finisher.tsx b/packages/app/src/components/Finisher.tsx
new file mode 100644
index 000000000..bafe84f65
--- /dev/null
+++ b/packages/app/src/components/Finisher.tsx
@@ -0,0 +1,142 @@
+/** MOCK (Eric, Dec 28): your champion drops onto a boss battle's end page, finishes the boss and leaps off. A layer of its own over the row. */
+import { render } from "preact";
+import { useEffect, useRef } from "preact/hooks";
+import { FX_MS } from "../characters/champion-fx.tsx";
+import { fxIn } from "../characters/champions.ts";
+import { CHAMPIONS } from "../characters/champions-all.ts";
+import { chromaLook } from "../characters/champion-chromas.ts";
+import { GOD_KING_BOX } from "../characters/god-king.ts";
+import { renderFrame, type Frame } from "../characters/sprite.ts";
+import { playChampion } from "../sound.ts";
+import { beatAt, clipOf, msOf, type Beat } from "../champion-tab/moves.ts";
+
+const Q = new URLSearchParams(location.search);
+const championOn = () => CHAMPIONS[(Q.get("who") ?? "ninja") as keyof typeof CHAMPIONS];
+/** ms: the page is taken in, he drops, lands, strikes, cheers, crouches and leaps off. */
+const DROP = 380;
+const LAND = 420;
+const CHEER = 750;
+const OFF = 520;
+
+export function Finisher({ delay, scale, onLand, onHit, onDone }: { delay: number; scale: number; onLand: () => void; onHit: (i: number) => void; onDone: () => void }) {
+  const box = useRef<HTMLDivElement>(null);
+  const cv = useRef<HTMLCanvasElement>(null);
+  const svg = useRef<SVGSVGElement>(null);
+  const dust = useRef<SVGSVGElement>(null);
+  useEffect(() => {
+    const c = championOn();
+    const { ch } = c;
+    const look = Q.get("chroma") ? chromaLook(Q.get("chroma") as never, "primary") : undefined;
+    const g = cv.current!.getContext("2d")!;
+    const room = box.current!.parentElement!;
+    const strike = clipOf(ch, "strike");
+    const beats = (a: string): Beat[] => ch.anims[a]!.frames.map((frame) => ({ frame, ms: frame.ms }));
+    const stand = ch.anims.lastStand!.frames;
+    const cue = (n: string) => stand.findIndex((f) => f.cue === n);
+    const dive: Beat[] = stand.slice(0, cue("crash")).map((frame) => ({ frame, ms: frame.ms }));
+    const guard: Beat[] = stand.slice(cue("crash"), cue("blows")).map((frame) => ({ frame, ms: frame.ms }));
+    // (The strike without its long wind-up: he's here to finish it.)
+    const hits = strike.fx!.at;
+    const cut = Math.max(0, hits[0]! - 420);
+    const strikeMs = strike.ms - cut;
+    const t1 = DROP;
+    const t2 = t1 + LAND;
+    const t3 = t2 + strikeMs;
+    const t4 = t3 + CHEER;
+    const t5 = t4 + OFF;
+    const cheer = [...beats("raise"), ...beats("raised")];
+    const leap = beats("leap");
+    const imgs = new Map<Frame, ImageData>();
+    const img = (f: Frame) => {
+      let i = imgs.get(f);
+      if (!i) {
+        const r = renderFrame(ch, f, { look });
+        imgs.set(f, (i = new ImageData(new Uint8ClampedArray(r.data), r.w, r.h)));
+      }
+      return i;
+    };
+    for (const b of [...dive, ...guard, ...strike.beats, ...cheer, ...leap]) img(b.frame);
+    const place = () => {
+      const r = room.getBoundingClientRect();
+      const z = r.width / room.offsetWidth || 1;
+      const b = room.querySelector(".boss-char-sprite")!.getBoundingClientRect();
+      const p = room.querySelector(".you-pawn")!.getBoundingClientRect();
+      const bk = parseFloat(getComputedStyle(room.querySelector(".results-duo")!).getPropertyValue("--rd-bh"));
+      const k = b.height / z / room.querySelector<HTMLCanvasElement>(".boss-char-sprite")!.height;
+      const foot = (p.bottom - r.top) / z;
+      const bossX = (b.left + b.width / 2 - r.left) / z;
+      const s = k * scale;
+      const x = bossX + (bk * k) * 0.5 + 23 * s;
+      return { z, k, s, foot, bossX, x, bossY: foot - (bk * k) * 0.52, side: bk * k * 0.8, over: r.top / z + foot };
+    };
+    let raf = 0;
+    let landed = false;
+    let hit = 0;
+    let sound = 0;
+    let left = false;
+    let from = 0;
+    const paint = (now: number) => {
+      from ||= now + delay;
+      const t = now - from;
+      const p = place();
+      const el = cv.current!;
+      el.style.width = `${ch.w * p.s}px`;
+      el.style.left = `${p.x - ch.foot[0] * p.s}px`;
+      el.style.top = `${p.foot - ch.foot[1] * p.s}px`;
+      let frame: Frame = dive.at(-1)!.frame;
+      let y = 0;
+      if (t < t1) {
+        const u = Math.max(0, t / t1);
+        y = -(p.over + 40) * (1 - u * u);
+        frame = beatAt(dive, (t / t1) * msOf(dive)).beat.frame;
+      } else if (t < t2) frame = beatAt(guard, t - t1).beat.frame;
+      else if (t < t3) frame = beatAt(strike.beats, t - t2 + cut).beat.frame;
+      else if (t < t4) frame = beatAt(cheer, t - t3).beat.frame;
+      else {
+        const u = Math.min(1, (t - t4) / OFF);
+        frame = beatAt(leap, u * msOf(leap)).beat.frame;
+        y = u < 0.2 ? 0 : -(p.over + 160) * ((u - 0.2) / 0.8) ** 1.6;
+      }
+      el.style.visibility = t < 0 || t >= t5 ? "hidden" : "visible";
+      el.style.translate = `0 ${y}px`;
+      g.putImageData(img(frame), 0, 0);
+      if (t >= t1 && !landed) (landed = true), playChampion(c.id, "gkLastCrash"), onLand();
+      if (t >= t4 && !left) (left = true), playChampion(c.id, "gkLastLeap");
+      const st = t - t2 + cut;
+      for (; t >= t2 && sound < strike.sounds.length && strike.sounds[sound]!.at <= st; sound++) if (strike.sounds[sound]!.at >= cut) playChampion(c.id, strike.sounds[sound]!.name);
+      for (; hit < 3 && t >= t2 && st >= hits[hit]!; hit++) onHit(hit);
+      // His own hits, at the boss's middle.
+      const [fx, fy] = ch.foot;
+      const at = { from: { x: p.x + (GOD_KING_BOX.x + c.tip.raised[0] * GOD_KING_BOX.size - fx) * p.s, y: p.foot + (GOD_KING_BOX.y + c.tip.raised[1] * GOD_KING_BOX.size - fy) * p.s }, at: { x: p.bossX, y: p.bossY }, u: p.side / 100 };
+      render(
+        <>
+          {t >= t2 - FX_MS.lead &&
+            hits.map((h, i) => {
+              const ft = st - h;
+              return ft < -FX_MS.lead || ft > FX_MS.strike ? null : <g key={i}>{fxIn(c, "strike", look, { ...at, t: ft, i, flight: true })}</g>;
+            })}
+        </>,
+        svg.current!,
+      );
+      // The dust as he lands and as he goes.
+      const puff = (from: number) => {
+        const u = (t - from) / 420;
+        if (u < 0 || u > 1) return null;
+        return [-1, 1].flatMap((d) => [0, 1, 2].map((i) => <rect key={`${d}${i}`} x={p.x + d * (10 + (26 + i * 13) * u) * p.s - 4 * p.s} y={p.foot - (3 + i * 3 + 9 * u) * p.s} width={(6 - i) * p.s * (1 - u * 0.5)} height={(5 - i) * p.s * (1 - u * 0.5)} fill="#cdbfa4" stroke="#6d5f47" stroke-width={1} opacity={1 - u} />));
+      };
+      render(<>{[puff(t1), puff(t4 + OFF * 0.2)]}</>, dust.current!);
+      if (t < t5 + 450) raf = requestAnimationFrame(paint);
+      else onDone();
+    };
+    raf = requestAnimationFrame(paint);
+    return () => cancelAnimationFrame(raf);
+  }, []);
+  const layer = { position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" } as const;
+  return (
+    <div ref={box} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 30 }}>
+      <svg ref={dust} style={layer} />
+      <canvas ref={cv} width={championOn().ch.w} height={championOn().ch.h} style={{ position: "absolute", imageRendering: "pixelated", visibility: "hidden" }} />
+      <svg ref={svg} style={layer} />
+    </div>
+  );
+}
diff --git a/packages/app/src/components/ResultDuo.tsx b/packages/app/src/components/ResultDuo.tsx
index fb040d884..d3fa961d4 100644
--- a/packages/app/src/components/ResultDuo.tsx
+++ b/packages/app/src/components/ResultDuo.tsx
@@ -8,6 +8,7 @@ import { turned } from "../characters/sprite-kit.ts";
 import { pawnLook } from "../looks.ts";
 import { BossCharacter, bossStage, restsIn, resultFigures } from "./BossCharacter.tsx";
 import { YourPawn } from "./BossDock.tsx";
+import { Finisher } from "./Finisher.tsx";
 import { SpriteAnim } from "./BossEffect.tsx";
 import { pxOf, usePhoneRoom } from "./phone-room.ts";
 
@@ -55,6 +56,9 @@ export function ResultDuo({ match, result, hopAt = 0 }: { match: GameView; resul
   const mirrored = !!ka?.facesLeft;
   const reads = mirrored && !!ka?.ch.reads?.length;
   const ch = ka ? (reads ? turned(ka.ch) : ka.ch) : undefined;
+  const fin = result === "crowd" && new URLSearchParams(location.search).has("finisher");
+  const [hold, setHold] = useState(fin);
+  const [hitAt, setHitAt] = useState("");
   const attacking = stage === "on" && !!ka && !!ch;
   // (The pawn's jolts, by CSS, from the first lash: its delay from its first drawing, decided once, so a redraw never moves it.)
   const [lashIn] = useState(() => at + (KING_ATTACK.lashAt - KING_ATTACK.landAt) - Date.now());
@@ -97,7 +101,8 @@ export function ResultDuo({ match, result, hopAt = 0 }: { match: GameView; resul
   // (`--rd-bh`: his body's height from his head to his feet, his frame's px: your pawn is drawn at 3/4 of it, Eric, Dec 5.)
   // (The row's room: the XP bar's width, a container its places are worked out in. Eric, Dec 5: docs/decisions/2026-12-05-boss-room-every-size.md.)
   return (
-    <div class="rd-room">
+    <div class="rd-room" style={{ position: "relative" }}>
+      {fin && <Finisher delay={900} scale={Number(new URLSearchParams(location.search).get("fs") ?? 1)} onLand={() => setHitAt("land")} onHit={(i) => (setHitAt(`hit${i}`), i === 2 && setHold(false))} onDone={() => setHitAt("")} />}
       <div
         ref={row}
         class={`results-duo rd-is-${result}${attacking ? " rd-attacking" : ""}`}
@@ -108,7 +113,7 @@ export function ResultDuo({ match, result, hopAt = 0 }: { match: GameView; resul
         {/* (`--rd-top`: the first drawn row of his idle in his frame: the end screen's box starts at his head, not at the frame's empty top,
             Nov 25. His frame stays anchored at his feet.) */}
         <div class="rd-boss" style={{ "--rd-top": top }}>
-          <BossCharacter match={match} place="results" />
+          <div class={`fin-boss ${hitAt}`}><BossCharacter match={hold ? { ...match, phase: { kind: "crowd" } as unknown as GameView["phase"], boss: { ...boss, result: null } as unknown as typeof boss } : match} place="results" /></div>
           {attacking && (
             <span
               class={`rd-attack${mirrored && !reads ? " flip" : ""}`}
diff --git a/packages/app/src/end-screen.css b/packages/app/src/end-screen.css
index 81f025f98..2c650143c 100644
--- a/packages/app/src/end-screen.css
+++ b/packages/app/src/end-screen.css
@@ -2075,3 +2075,12 @@
     animation-iteration-count: 1 !important;
   }
 }
+/* MOCK */
+.fin-boss.land { animation: fin-shake 260ms steps(6); }
+.fin-boss.hit0 { animation: fin-hit0 260ms ease-out; }
+.fin-boss.hit1 { animation: fin-hit1 260ms ease-out; }
+.fin-boss.hit2 { animation: fin-hit2 360ms ease-out; }
+@keyframes fin-shake { 0%,100% { transform: none } 25% { transform: translate(-2px,-5px) } 60% { transform: translate(2px,2px) } }
+@keyframes fin-hit0 { 0% { transform: translateX(-9px); filter: brightness(2.4) } 100% { transform: none; filter: none } }
+@keyframes fin-hit1 { 0% { transform: translateX(-10px); filter: brightness(2.4) } 100% { transform: none; filter: none } }
+@keyframes fin-hit2 { 0% { transform: translateX(-15px); filter: brightness(3) } 100% { transform: none; filter: none } }
