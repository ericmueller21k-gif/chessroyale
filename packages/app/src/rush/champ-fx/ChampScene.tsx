/**
 * The page to look at the champions (`?scene=rush-champ`; docs/areas/rush.md, "Champions"). In the address:
 *   who=<id>             one champion; left out: all 22, small
 *   who=<id>,<id>,…      up to four on one board, the first two yours, in a crowd of 40 pieces
 *   power=passive|ult|life   what he's shown doing over and over (life: he comes in, walks, is hurt and is beaten)
 *   side=0|1             only yours, or only theirs; left out: both, side by side
 *   square=40            a square's size in the page's pixels (40 is a 360 wide phone's); left out: as big as fits
 *   speed=0.25           slower or faster
 *   at=<ms>              stands still that long after it began, for a picture. `window.__rushChamp(ms)` does the same, a frame at a time, and answers with what the champions cost, ms
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { CHAMPIONS, FILES, RANKS, SQUARE, step, type Battle, type Side, type Unit } from "@chessroyale/chess/rush";
import { drawEffect, drawFigure, effectSteps, figureSteps, heroSteps, isDrawn, loadHeroes } from "../figures/index.ts";
import { loadLooks, lookSteps } from "./index.ts";
import { crowd, crowded, lasts, live, setUp, type Power } from "./scene-battle.ts";
import { Stage, type View } from "./stage.ts";
import { FEET } from "./types.ts";
import { STEP_MS } from "../rules.ts";

/** Room over and under the board, in squares, so one at the edge is whole. */
const ROOM = 1.2;

class Shown {
  private b!: Battle;
  private stage = new Stage();
  private began = 0;
  private done = 0;
  /** Where the pieces were a step ago. */
  private was = new Map<number, number>();
  /** Milliseconds a frame's drawing took, the champions' part only. */
  cost = 0;
  constructor(private canvas: HTMLCanvasElement, readonly who: string, readonly power: Power, readonly side: Side) {
    this.again(0);
  }
  again(now: number): void {
    this.b = this.who.includes(",") ? crowd(this.who.split(",")) : setUp(this.who, this.power, this.side);
    this.stage.clear();
    this.began = now;
    this.done = 0;
  }
  draw(now: number): void {
    if (now < this.began) this.again(0);
    if ((now - this.began) / STEP_MS >= (this.who.includes(",") ? 160 : lasts(this.who, this.power))) this.again(now);
    const steps = (now - this.began) / STEP_MS;
    let heard = 0;
    while (this.done < Math.floor(steps)) {
      this.done++;
      for (const u of this.b.units) this.was.set(u.id, u.y);
      const ev = this.who.includes(",") ? crowded(this.b) : this.power === "life" ? live(this.b, this.who, this.side) : step(this.b, []);
      const t = performance.now();
      this.stage.hear(ev, this.b, this.began + this.done * STEP_MS);
      heard += performance.now() - t;
    }
    const g = this.canvas.getContext("2d")!;
    const sq = this.canvas.width / FILES;
    const top = sq * ROOM;
    const part = steps - this.done;
    const v: View = { g, sq, x: (x) => (x / SQUARE) * sq, y: (y) => top + (RANKS - y / SQUARE) * sq, b: this.b, part, now };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#2a2320";
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    for (let y = 0; y < RANKS; y++) for (let x = 0; x < FILES; x++) (g.fillStyle = (x + y) % 2 ? "#a9835c" : "#dcc39a"), g.fillRect(Math.round(x * sq), Math.round(top + y * sq), Math.ceil(sq), Math.ceil(sq));
    const t0 = performance.now();
    this.stage.ground(v);
    let spent = heard + performance.now() - t0;
    const depth = (u: Unit): number => this.stage.depth(u, this.b);
    for (const u of [...this.b.units].sort((p, q) => depth(q) - depth(p))) {
      const t1 = performance.now();
      this.stage.standing(depth(u));
      spent += performance.now() - t1;
      const was = this.was.get(u.id) ?? u.y;
      const has = (id: string): boolean => u.on.some((s) => s.effect === id);
      const worn = u.on.map((s) => ({ effect: s.effect, ...this.stage.dress(s) }));
      const lift = Math.max(0, ...worn.map((s) => s.lift));
      const [x, y] = [v.x(u.x), v.y(was + (u.y - was) * part) + sq * (FEET - lift)];
      const look = worn.find((s) => s.look)?.look ?? (worn.some((s) => s.effect === "frozen" && !s.own) ? "frozen" : undefined);
      drawFigure(g, { kind: isDrawn(u.kind) ? u.kind : "king", side: u.side, state: u.wind <= 0 ? "stopped" : has("stuck") || has("frozen") ? "stopped" : "walk", t: has("frozen") ? 0 : now, px: sq, x, y, up: u.dir === 1, wind: u.wind * STEP_MS, look });
      for (const [on, id] of [["shielded", "shield"], ["burning", "flame"]] as const) if (worn.some((s) => s.effect === on && !s.own)) drawEffect(g, { id, t: now, px: sq, x, y, side: u.side });
    }
    const t2 = performance.now();
    this.stage.air(v);
    this.cost = spent + performance.now() - t2;
  }
}

const asked = (): URLSearchParams => new URLSearchParams(location.search);
const POWERS: readonly Power[] = ["passive", "ult", "life"];

export function ChampScene() {
  const q = asked();
  const [who, setWho] = useState(q.get("who") ?? "");
  const [power, setPower] = useState<Power>(POWERS.find((p) => p === q.get("power")) ?? "ult");
  const [ready, setReady] = useState("");
  const page = useRef<HTMLDivElement>(null);
  const costs = useRef<HTMLSpanElement>(null);
  const side = q.get("side");
  const ids = who ? who.split(",") : CHAMPIONS.map((c) => c.id);
  const shows = who.includes(",") ? [{ id: who, side: 0 as Side }] : ids.flatMap((id) => (side === null && who ? ([0, 1] as const) : [Number(side ?? 0) as Side]).map((s) => ({ id, side: s })));
  const def = CHAMPIONS.find((c) => c.id === who);
  const go = (to: { who?: string; power?: Power }): void => {
    const p = asked();
    for (const [k, v] of Object.entries(to)) v ? p.set(k, v) : p.delete(k);
    history.replaceState(null, "", `?${p}`);
    if (to.who !== undefined) setWho(to.who);
    if (to.power) setPower(to.power);
  };

  useEffect(() => {
    let gone = false;
    const key = ids.join();
    const at = q.get("at");
    const speed = Number(q.get("speed") ?? 1);
    void (async () => {
      await Promise.all([loadHeroes(ids), loadLooks(ids)]);
      for (const make of [...figureSteps(["pawn", "king", "queen", "bishop", "rook", "knight", "fork"]), ...effectSteps(), ...(who ? ids.flatMap((id) => heroSteps(id)) : []), ...lookSteps(ids, 40)]) make();
      if (gone) return;
      setReady(key);
      const drawn = [...page.current!.querySelectorAll("canvas")].map((c) => {
        const dpr = window.devicePixelRatio || 1;
        c.width = Math.round(c.offsetWidth * dpr);
        c.height = Math.round((c.width / FILES) * (RANKS + ROOM * 2));
        return new Shown(c, c.dataset.who!, power, Number(c.dataset.side) as Side);
      });
      const all = (ms: number): number => (drawn.forEach((d) => d.draw(ms)), Math.max(...drawn.map((d) => d.cost)));
      (window as unknown as { __rushChamp: typeof all }).__rushChamp = (ms) => ((gone = true), all(ms));
      if (at !== null) return void all(Number(at));
      const from = performance.now();
      let n = 0;
      let worst = 0;
      const frame = (): void => {
        if (gone) return;
        worst = Math.max(worst, all((performance.now() - from) * speed));
        if (++n % 60 === 0) {
          if (costs.current) costs.current.textContent = `${worst.toFixed(2)} ms`;
          worst = 0;
        }
        requestAnimationFrame(frame);
      };
      frame();
    })();
    return () => void (gone = true);
  }, [who, power]);

  const square = Number(q.get("square"));
  return (
    <div ref={page} data-ready={ready} style={{ position: "fixed", inset: 0, overflow: "auto", background: "#1b1715", color: "#eee", font: "14px system-ui", padding: "6px", boxSizing: "border-box" }}>
      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center", marginBottom: "6px" }}>
        <select value={who} onChange={(e) => go({ who: e.currentTarget.value })} style={{ font: "inherit" }}>
          <option value="">All 22</option>
          {CHAMPIONS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {POWERS.map((p) => <button key={p} onClick={() => go({ power: p })} style={{ font: "inherit", fontWeight: p === power ? 700 : 400 }}>{p}</button>)}
        <span ref={costs} title="The champions' part of the slowest frame of the last 60" />
        {def && power !== "life" && <span>{def[power].name}: {def[power].text}</span>}
      </div>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {shows.map((s) => (
          <figure key={`${s.id}${s.side}${power}`} style={{ margin: 0, width: square ? `${square * FILES}px` : who ? "min(100%, 460px)" : "min(48%, 210px)", flex: "none" }}>
            <canvas data-who={s.id} data-side={s.side} onClick={who ? undefined : () => go({ who: s.id })} style={{ display: "block", width: "100%" }} />
            <figcaption>{who ? (s.side ? "Theirs" : "Yours") : CHAMPIONS.find((c) => c.id === s.id)!.name}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
