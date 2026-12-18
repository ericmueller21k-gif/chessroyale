/**
 * The token dungeon (Eric, Dec 18; admins only at /dungeon-tokens: docs/areas/dungeon-tokens.md). The map on the town's 3D engine, a
 * tray of round piece tokens in the corner: tap one and the tiles that piece can reach glow; tap a glowing tile and your pawn moves
 * there, the token used. A minion who sees you ends your move on the first tile of its sight line, walks up, and you fight it.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { TOKEN_MAP } from "./map.ts";
import { PIECES, isGoal, onPath, placeOf, reachable, route, same, sightOf, stopOf, type Minion, type Piece, type Tile } from "./rules.ts";
import { canSpend, loadRun, newRun, saveRun, settle, spend, type Run } from "./state.ts";
import type { Scene, TokenWorld } from "./world.ts";
import "./dungeon-tokens.css";

/** The fight a minion starts: the screen asks the app for it (App.tsx `fightFromDungeon`). */
export interface FightAsk {
  minion: Minion;
  /** The roster boss that stands in for the minion, and the Maia rating its moves are picked at. */
  bossId: string;
  maia: number;
  /** The match's challenges (claude/match-challenges' `matchChallenges` option): none until that lands. */
  matchChallenges?: unknown;
}
/** A fight's result, handed back as you come back from it (`n` tells two results apart). */
export interface FightResult {
  won: boolean;
  n: number;
}

const PLACE = placeOf(TOKEN_MAP);
/** Our part of the last frames (ms), for the @perf check. */
const FRAMES = 600;
const ours = new Float64Array(FRAMES);
let frames = 0;
const NAMES: Record<Piece, string> = { pawn: "Pawn", knight: "Knight", bishop: "Bishop", rook: "Rook", queen: "Queen", king: "King" };

type Stage = "idle" | "picked" | "moving" | "spotted" | "fight" | "done";
/** What's moving now: your pawn along a move, or a minion walking up to you. */
type Anim =
  | { kind: "move"; piece: Piece; from: Tile; tiles: Tile[]; t0: number; minion: Minion | null }
  | { kind: "spot"; minion: Minion; t0: number }
  | { kind: "walk"; minion: Minion; tiles: Tile[]; t0: number };

/**
 * The tiles a minion walks to come up beside the tile you stopped on: to the path tile next to you nearest it, one beside you in your
 * row first (so the camera, looking north, shows you side by side, never one behind the other), one tile at a time.
 */
export function walkUp(m: Tile, at: Tile): Tile[] {
  const near: Tile[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) if ((dc || dr) && onPath(PLACE, at.c + dc, at.r + dr)) near.push({ c: at.c + dc, r: at.r + dr });
  const cost = (t: Tile) => (t.r === at.r ? 0 : 100) + Math.max(Math.abs(t.c - m.c), Math.abs(t.r - m.r));
  const goal = near.sort((a, b) => cost(a) - cost(b))[0] ?? m;
  const out: Tile[] = [];
  let c = m.c;
  let r = m.r;
  while (c !== goal.c || r !== goal.r) {
    c += Math.sign(goal.c - c);
    r += Math.sign(goal.r - r);
    out.push({ c, r });
  }
  return out;
}

const boardOf = (run: Run) => ({ beaten: new Set(run.beaten) });

export function DungeonTokensScreen(props: { allowed: boolean; result: FightResult | null; onFight: (a: FightAsk) => void; onLeave: () => void }) {
  if (!props.allowed) return <p class="dt-refused">This page is for admins only.</p>;
  return <Dungeon {...props} />;
}

function Dungeon({ result, onFight, onLeave }: { result: FightResult | null; onFight: (a: FightAsk) => void; onLeave: () => void }) {
  const [run, setRunState] = useState<Run>(() => loadRun(TOKEN_MAP.start));
  const runRef = useRef(run);
  const setRun = (r: Run) => {
    runRef.current = r;
    saveRun(r);
    setRunState(r);
  };
  const [stage, setStageState] = useState<Stage>(() => (run.fight ? "fight" : run.done ? "done" : "idle"));
  const stageRef = useRef(stage);
  const setStage = (s: Stage) => {
    stageRef.current = s;
    setStageState(s);
  };
  const [picked, setPicked] = useState<Piece | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<TokenWorld | null>(null);
  const anim = useRef<Anim | null>(null);
  const glowRef = useRef<Tile[]>([]);
  const lastNow = useRef(0);
  const cam = useRef({ x: (run.fight?.at ?? run.at).c, y: (run.fight?.at ?? run.at).r });

  const board = boardOf(run);
  const glow = picked && (stage === "idle" || stage === "picked") ? reachable(picked, run.at, PLACE, board) : [];
  glowRef.current = glow;
  const fightMinion = run.fight ? TOKEN_MAP.minions.find((m) => m.id === run.fight!.minion) ?? null : null;

  // A fight's result, as you come back from it: a win leaves you where the move stopped; a loss puts you back, the token returned.
  const seenResult = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (!result || seenResult.current === result.n || !runRef.current.fight) return;
    seenResult.current = result.n;
    const name = TOKEN_MAP.minions.find((m) => m.id === runRef.current.fight!.minion)?.name ?? "The minion";
    const next = settle(runRef.current, result.won);
    setRun(next);
    cam.current = { x: next.at.c, y: next.at.r };
    setStage("idle");
    setNote(result.won ? `You beat ${name}. Keep going!` : `${name} won this time. You're back where your move started, and you have the token back.`);
  }, [result?.n]);

  // The world: started once, drawn every frame while the screen is up.
  useEffect(() => {
    const cv = canvasRef.current!;
    let alive = true;
    let raf = 0;
    let world: TokenWorld | null = null;
    const fit = () => {
      if (!world) return;
      world.resize(cv.clientWidth || innerWidth, cv.clientHeight || innerHeight, Math.min(2, devicePixelRatio || 1));
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!world) return;
      const t0 = performance.now();
      world.draw(now, sceneAt(now));
      // (Our part of each frame, kept for the @perf check: the last FRAMES of them.)
      ours[frames++ % FRAMES] = performance.now() - t0;
    };
    void import("./world.ts")
      .then((m) => m.TokenWorld.start(cv, PLACE))
      .then((w) => {
        if (!alive) return w.dispose();
        world = worldRef.current = w;
        fit();
        setReady(true);
        raf = requestAnimationFrame(frame);
      })
      .catch(() => alive && setFailed(true));
    addEventListener("resize", fit);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener("resize", fit);
      world?.dispose();
      worldRef.current = null;
    };
  }, []);

  /**
   * Where everything stands at `now`, moving the story on as each step ends. Nothing is made a frame (Eric's town rule, Oct 27): the scene
   * and its minions' slots are made once and written again; the sight lines are worked out again only when a minion is beaten, and a
   * waiting minion's spot only when a fight starts.
   */
  const scene = useRef<Scene>({ you: { x: 0, y: 0, z: 0 }, cam: cam.current, glow: [], sight: [], minions: TOKEN_MAP.minions.map(() => ({ x: 0, y: 0, walking: false, bang: false, show: false })) });
  const sightKey = useRef<string | null>(null);
  const waitSpot = useRef<{ key: string; at: Tile } | null>(null);
  const sceneAt = (now: number): Scene => {
    const r = runRef.current;
    const sc = scene.current;
    const you = sc.you;
    // (Waiting to fight, you stand where the minion stopped you.)
    const here = r.fight?.at ?? r.at;
    you.x = here.c;
    you.y = here.r;
    you.z = 0;
    const a = anim.current;
    const f = DUNGEON_TOKENS;
    // (The minion moving now, and where: its slot is written below.)
    let wid: string | null = null;
    let wx = 0;
    let wy = 0;
    let walking = false;
    if (a?.kind === "move") {
      const hop = a.piece === "knight";
      const total = hop ? f.hopMs : f.stepMs * a.tiles.length;
      // (A frame's time can be a hair before the tap's: never before the start.)
      const t = Math.min(1, Math.max(0, (now - a.t0) / total));
      if (hop) {
        const to = a.tiles[0]!;
        you.x = a.from.c + (to.c - a.from.c) * t;
        you.y = a.from.r + (to.r - a.from.r) * t;
        you.z = Math.sin(Math.PI * t) * 0.7;
      } else {
        const pos = t * a.tiles.length;
        const i = Math.min(a.tiles.length - 1, Math.floor(pos));
        const prev = i === 0 ? a.from : a.tiles[i - 1]!;
        const to = a.tiles[i]!;
        const u = pos - i;
        you.x = prev.c + (to.c - prev.c) * u;
        you.y = prev.r + (to.r - prev.r) * u;
      }
      if (t >= 1) arrive(a, now);
    } else if (a?.kind === "spot") {
      wid = a.minion.id;
      wx = a.minion.c;
      wy = a.minion.r;
      if (now - a.t0 >= f.spotMs) {
        const tiles = walkUp(a.minion, r.fight?.at ?? r.at);
        anim.current = tiles.length ? { kind: "walk", minion: a.minion, tiles, t0: now } : null;
        if (!tiles.length) setStage("fight");
      }
    } else if (a?.kind === "walk") {
      const pos = Math.min(a.tiles.length, Math.max(0, (now - a.t0) / f.minionStepMs));
      const i = Math.min(a.tiles.length - 1, Math.floor(pos));
      const prev = i === 0 ? a.minion : a.tiles[i - 1]!;
      const to = a.tiles[i]!;
      const u = Math.min(1, pos - i);
      wid = a.minion.id;
      wx = prev.c + (to.c - prev.c) * u;
      wy = prev.r + (to.r - prev.r) * u;
      walking = pos < a.tiles.length;
      if (pos >= a.tiles.length) {
        anim.current = null;
        setStage("fight");
      }
    }
    // (The camera follows you, easing. With a token picked it looks at the middle of you and every tile that glows, so a far tile is on
    // the screen too: a rook's whole stretch on a phone. The rows nearer the camera than the focus are drawn much bigger, so the nearest
    // of them is kept within two rows of it.)
    let fx = you.x;
    let fy = you.y;
    const g = glowRef.current;
    if (g.length && !a) {
      let x0 = you.x;
      let x1 = you.x;
      let y0 = you.y;
      let y1 = you.y;
      for (const t of g) {
        x0 = Math.min(x0, t.c);
        x1 = Math.max(x1, t.c);
        y0 = Math.min(y0, t.r);
        y1 = Math.max(y1, t.r);
      }
      fx = (x0 + x1) / 2;
      fy = Math.min((y0 + y1) / 2, y0 + 2);
    }
    const k = 1 - Math.exp(-Math.min(0.1, (now - (lastNow.current || now)) / 1000) * 7);
    lastNow.current = now;
    cam.current.x += (fx - cam.current.x) * k;
    cam.current.y += (fy - cam.current.y) * k;
    // The minions: each slot written in place.
    const key = r.beaten.join(",");
    if (sightKey.current !== key) {
      sightKey.current = key;
      const b = boardOf(r);
      sc.sight = TOKEN_MAP.minions.filter((m) => !b.beaten.has(m.id)).flatMap((m) => sightOf(m, PLACE));
    }
    const fightKey = r.fight ? `${r.fight.minion}@${r.fight.at.c},${r.fight.at.r}` : "";
    if (r.fight && waitSpot.current?.key !== fightKey) {
      const m = TOKEN_MAP.minions.find((x) => x.id === r.fight!.minion)!;
      const w = walkUp(m, r.fight.at);
      waitSpot.current = { key: fightKey, at: w[w.length - 1] ?? m };
    }
    TOKEN_MAP.minions.forEach((m, i) => {
      const slot = sc.minions[i]!;
      slot.show = !r.beaten.includes(m.id);
      slot.walking = false;
      slot.bang = false;
      slot.x = m.c;
      slot.y = m.r;
      if (wid === m.id) {
        slot.x = wx;
        slot.y = wy;
        slot.walking = walking;
        slot.bang = true;
      } else if (r.fight?.minion === m.id && !a && waitSpot.current) {
        // (One waiting to fight you stands where it walked up to.)
        slot.x = waitSpot.current.at.c;
        slot.y = waitSpot.current.at.r;
        slot.bang = true;
      }
    });
    sc.glow = g;
    return sc;
  };

  /** A move has ended: where it stopped, and the minion who stopped it (its "!" and walk up, then the fight), or the goal. */
  const arrive = (a: Extract<Anim, { kind: "move" }>, now: number) => {
    const r = runRef.current;
    const at = a.tiles[a.tiles.length - 1]!;
    if (a.minion) {
      setRun({ ...r, fight: { minion: a.minion.id, from: a.from, at, piece: a.piece } });
      anim.current = { kind: "spot", minion: a.minion, t0: now };
      setStage("spotted");
      return;
    }
    anim.current = null;
    const done = isGoal(PLACE, at);
    setRun({ ...r, at, done });
    setStage(done ? "done" : "idle");
  };

  const pick = (p: Piece) => {
    if (stageRef.current !== "idle" && stageRef.current !== "picked") return;
    setNote(null);
    if (picked === p) {
      setPicked(null);
      return setStage("idle");
    }
    setPicked(p);
    setStage("picked");
  };

  const moveTo = (to: Tile) => {
    const r = runRef.current;
    if (!picked || !glowRef.current.some((t) => same(t, to)) || !canSpend(r.tokens, picked)) return;
    const stop = stopOf(picked, r.at, to, PLACE, boardOf(r));
    const all = route(picked, r.at, to);
    const tiles = picked === "knight" ? all : all.slice(0, all.findIndex((t) => same(t, stop.at)) + 1);
    setRun({ ...r, tokens: spend(r.tokens, picked) });
    anim.current = { kind: "move", piece: picked, from: { ...r.at }, tiles, t0: performance.now(), minion: stop.minion };
    setPicked(null);
    setStage("moving");
  };

  const onTap = (e: PointerEvent) => {
    const w = worldRef.current;
    const cv = canvasRef.current;
    if (!w || !cv || stageRef.current !== "picked") return;
    const box = cv.getBoundingClientRect();
    const t = w.tileAt(e.clientX - box.left, e.clientY - box.top);
    if (t && glowRef.current.some((g) => same(g, t))) moveTo(t);
    else {
      // (A tap anywhere else puts the token back.)
      setPicked(null);
      setStage("idle");
    }
  };

  const fight = () => {
    if (!fightMinion) return;
    onFight({ minion: fightMinion, bossId: DUNGEON_TOKENS.standIn, maia: fightMinion.maia });
  };
  const restart = () => {
    anim.current = null;
    const r = newRun(TOKEN_MAP.start);
    setRun(r);
    cam.current = { x: r.at.c, y: r.at.r };
    setPicked(null);
    setNote(null);
    setStage("idle");
  };

  // (Tests: the run, the glowing tiles, where a tile is on the page, and our part of the last frames: e2e/perf.spec.ts.)
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__dungeonFrames = (reset = false) => {
      if (reset) return void (frames = 0);
      const xs = Array.from(ours.subarray(0, Math.min(frames, FRAMES))).sort((a, b) => a - b);
      return { n: xs.length, mean: xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length), p95: xs[Math.floor(xs.length * 0.95)] ?? 0, max: xs[xs.length - 1] ?? 0 };
    };
    w.__dungeonTokens = () => ({ ready, stage: stageRef.current, you: runRef.current.fight?.at ?? runRef.current.at, glow: glowRef.current, beaten: runRef.current.beaten, fight: runRef.current.fight, tokens: runRef.current.tokens });
    w.__dungeonTile = (c: number, r: number) => {
      const p = worldRef.current?.screenOf(c, r);
      const box = canvasRef.current?.getBoundingClientRect();
      return p && box ? { x: box.left + p.x, y: box.top + p.y } : null;
    };
    return () => {
      delete w.__dungeonTokens;
      delete w.__dungeonTile;
      delete w.__dungeonFrames;
    };
  }, [ready]);

  const busy = stage === "moving" || stage === "spotted" || stage === "fight" || stage === "done";
  const line =
    note ??
    (stage === "picked"
      ? "Tap a glowing tile to move there, or tap the token again to put it back."
      : stage === "moving"
        ? " "
        : stage === "spotted" || stage === "fight"
          ? `${fightMinion?.name ?? "A minion"} spotted you!`
          : stage === "done"
            ? "You made it through the dungeon!"
            : "Tap a token to see where that piece can go.");

  return (
    <div class="dt-root" data-testid="dungeon-tokens" data-ready={ready ? "1" : "0"} data-stage={stage}>
      <canvas ref={canvasRef} class="dt-canvas" onPointerUp={onTap} />
      <header class="dt-top">
        <button type="button" class="dt-btn" onClick={onLeave}>
          Back
        </button>
        <span class="dt-title">Token Dungeon</span>
        <button type="button" class="dt-btn" onClick={restart}>
          Start over
        </button>
      </header>
      <p class="dt-line" data-testid="dt-line">
        {failed ? "The dungeon couldn't load on this device." : line}
      </p>
      <div class="dt-tray" role="group" aria-label="Your tokens">
        {PIECES.map((p) => {
          const count = p === "king" ? null : run.tokens[p];
          const can = canSpend(run.tokens, p) && reachable(p, run.at, PLACE, board).length > 0;
          return (
            <button
              key={p}
              type="button"
              class={`dt-token${picked === p ? " dt-on" : ""}`}
              data-piece={p}
              disabled={busy || !can}
              aria-pressed={picked === p}
              aria-label={`${NAMES[p]} token, ${count === null ? "unlimited" : count}`}
              onClick={() => pick(p)}
            >
              <span class={`dt-piece dt-${p}`} />
              <span class="dt-count">{count === null ? "∞" : `×${count}`}</span>
            </button>
          );
        })}
      </div>
      {stage === "fight" && fightMinion && (
        <div class="dt-card" role="dialog" aria-label={`${fightMinion.name} spotted you`}>
          <h2>{fightMinion.name} spotted you!</h2>
          <p>Beat {fightMinion.name} to go on. If you lose, you go back to where your move started and get your token back.</p>
          <button type="button" class="dt-go" onClick={fight}>
            Fight
          </button>
        </div>
      )}
      {stage === "done" && (
        <div class="dt-card" role="dialog" aria-label="The end of the dungeon">
          <h2>You made it!</h2>
          <p>You reached the end of the dungeon.</p>
          <button type="button" class="dt-go" onClick={restart}>
            Start over
          </button>
        </div>
      )}
    </div>
  );
}
