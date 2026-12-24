import { t as say } from "../i18n/index.ts";
import { useLayoutEffect, useRef } from "preact/hooks";
import { BOSS_POWERS, stackAt, stackEndMs, stackRowStarts, stackRows, stackRun, stackSliding } from "@chessroyale/core";
import { hash } from "../characters/boss-beats.ts";
import { play } from "../sound.ts";
import { CRITICAL, bossVoice } from "../speech.tsx";
import type { BossView, StackView } from "../game.ts";
import { notTwice } from "../characters/said.ts";

/**
 * Boingo's tower on screen (Eric, Dec 14: "like in the arcade ... those tower stacking games"; his rules: chess bosses/boingo.ts; the
 * mini-game's: core stack.ts; docs/decisions/2026-12-14-boingo-stack.md). The board freezes (nobody's clock runs) and a layer exactly on
 * its squares fades in over the pieces, so they fade off and the squares become the tower: a dark arcade grid. A row of cool blue tiles
 * slides from side to side along the bottom rank, off the board past each edge and back; a tap anywhere on the board (or Space or Enter
 * on a computer) stops it. The tiles past the row below fall away, and the next row up comes in narrower and faster. The run ends at a
 * miss, the top or a row's time out; the tower holds a beat, then (once the verdict is in) the layer fades and the pieces come back as
 * they were, before his moment takes a piece off. Everything here follows the clock and your taps: the same frame for the same moment.
 */

const S = BOSS_POWERS.boingoStack;
/** How long a tile that missed takes to fall off (ms) and how far it falls (rows). */
const FALL_MS = 480;
const FALL_ROWS = 2.5;
/** The layer's fade in as the tower begins (ms). */
const FADE_IN_MS = 600;

/** His line as the tower begins (into his voice; Eric, Dec 13: several lines a moment). */
export const STACK_START_LINES = [
  "Step right up! Stack 'em high, if you can!",
  "Big Top Tower! Tap to stop the lights. Hee hee!",
  "Let's see how steady those hands are!",
  "Higher and higher! Don't drop any. Honk!",
];

/** What this device has played or said once (a sound, a line), by key: a screen drawn again doesn't repeat it. */
const done = new Set<string>();
const once = (key: string, f: () => void) => {
  if (done.has(key)) return;
  done.add(key);
  if (done.size > 300) done.delete(done.values().next().value!);
  f();
};

/** A tile lit on the tower: its column (0 the left), its row (0 the bottom), and a falling tile's progress (0 to 1). */
interface Tile {
  col: number;
  row: number;
  fall?: number;
}

/** The tiles the tower shows `t` ms after its start, with these taps: the rows stopped, their tiles falling off, the row sliding. */
export function stackTiles(taps: readonly number[], t: number, live: boolean): { tiles: Tile[]; sliding: number | null } {
  const run = stackRun(taps);
  const starts = stackRowStarts(taps, S.introMs);
  const tiles: Tile[] = [];
  let sliding: number | null = null;
  run.rows.forEach((r, k) => {
    const start = starts[k] ?? Infinity;
    if (t < start) return;
    if (r.x === null) {
      // (The row on: where it stands now, while its time lasts and you're playing it here.)
      if (!live || t >= start + S.rowMs) return;
      sliding = k;
      const x = stackAt(k, r.width, t - start);
      for (let c = x; c < x + r.width; c++) if (c >= 0 && c < 8) tiles.push({ col: c, row: k });
      return;
    }
    const stopAt = start + taps[k]!;
    for (let c = r.x; c < r.x + r.width; c++) {
      if (c < 0 || c > 7) continue;
      const kept = !!r.kept && c >= r.kept[0] && c <= r.kept[1];
      if (kept) tiles.push({ col: c, row: k });
      else if (t < stopAt + FALL_MS) tiles.push({ col: c, row: k, fall: Math.max(0, (t - stopAt) / FALL_MS) });
    }
  });
  return { tiles, sliding };
}

/** Where the tower stands at `now`: its intro, a row sliding (`row`), the run over (`over`, with its height), or its verdict in. */
export function stackStage(view: StackView, now: number): { stage: "intro" | "slide" | "over" | "done"; row: number; height: number; top: boolean } {
  const t = now - view.at;
  const run = stackRun(view.taps);
  const top = run.height >= stackRows();
  if (view.doneAt !== undefined) return { stage: "done", row: view.taps.length, height: run.height, top };
  if (!view.play || t < S.introMs) return { stage: view.play ? "intro" : "over", row: 0, height: run.height, top };
  const over = !stackSliding(view.taps) || t >= stackEndMs(view.taps);
  return { stage: over ? "over" : "slide", row: view.taps.length, height: run.height, top };
}

const rowsOf = (n: number): string => say("boss.stackRowsOf", { n, of: stackRows() });

/** The dock's two lines in the tower (each short: Eric's phones at 360 px): what's on, and what it means for you. */
export function stackDock(boss: Pick<BossView, "powers">, view: StackView, now: number): { line: string; sub: string } {
  const st = stackStage(view, now);
  const done = boss.powers?.stack?.done;
  if (st.stage === "done" && done) return done.outcome === "none" ? { line: say("boss.noTaps"), sub: say("boss.nothingHappensDot") } : { line: rowsOf(done.height), sub: done.runs > 1 ? say("boss.crowdMiddle") : "" };
  // (Watching: this device heard of it late, or you're out. Bots never stack, so nothing here says anyone else is: the review of #1413.)
  if (!view.play) return { line: say("boss.holdOn"), sub: say("boss.sitOut") };
  if (st.stage === "intro") return { line: say("boss.getReady"), sub: say("boss.tapEachRow") };
  if (st.stage === "slide") return { line: say("boss.tapToStop"), sub: say("boss.rowOf", { n: st.row + 1, of: stackRows() }) };
  return st.top ? { line: say("boss.toTheTop"), sub: rowsOf(stackRows()) } : { line: say("boss.itFell"), sub: rowsOf(st.height) };
}

/**
 * The tower over the board: the grid, the rows, the row sliding, the tiles falling off; a tap (or Space or Enter) stops the row on,
 * timed by the input's own time. Its sounds: a blip each square the row moves (so they come faster as the rows speed up), the lock as a
 * tap stops it, a drop for tiles that fall, a jingle at the top and a sad slide down for a miss or a row's time out.
 */
export function StackLayer({ view, now, onTap }: { view: StackView; now: number; onTap: (at: number) => void }) {
  const t = now - view.at;
  const { tiles, sliding } = stackTiles(view.taps, t, view.play && view.doneAt === undefined);
  const st = stackStage(view, now);
  const fade = view.doneAt !== undefined ? Math.max(0, 1 - (now - view.doneAt) / S.outroMs) : Math.min(1, Math.max(0, t) / FADE_IN_MS);
  const key = view.key;
  // His line as it begins, said once.
  useLayoutEffect(() => {
    once(`${key}:start`, () => bossVoice.say(notTwice(STACK_START_LINES, key, hash(key)), `${key}:start`, CRITICAL));
  }, [key]);
  // Its sounds, as the screen changes: a blip for each new square the row stands on (one a frame at most), and for each tap its lock,
  // a drop when tiles fell, and the run's end (the top's jingle, a miss's slide).
  const seen = useRef({ key: "", taps: 0, step: "", end: false });
  useLayoutEffect(() => {
    const s = seen.current;
    if (s.key !== key) Object.assign(s, { key, taps: view.taps.length, step: "", end: false });
    if (!view.play) return;
    if (sliding !== null) {
      const starts = stackRowStarts(view.taps, S.introMs);
      const step = `${sliding}:${Math.floor((t - starts[sliding]!) / S.stepMs[sliding]!)}`;
      if (step !== s.step) {
        s.step = step;
        play("clownStackBlip");
      }
    }
    if (view.taps.length > s.taps) {
      s.taps = view.taps.length;
      const run = stackRun(view.taps);
      const row = run.rows[view.taps.length - 1];
      play("clownStackLock");
      if (row && row.x !== null && (!row.kept || row.kept[1] - row.kept[0] + 1 < row.width)) play("clownStackDrop");
    }
    if (!s.end && t >= stackEndMs(view.taps)) {
      s.end = true;
      play(st.top ? "clownStackTop" : "clownStackMiss");
    }
  });
  // Space or Enter on a computer stops the row too (in a layout effect: a key pressed as it appears isn't lost).
  const tap = useRef(onTap);
  tap.current = onTap;
  useLayoutEffect(() => {
    if (!view.play || view.doneAt !== undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== " " && e.key !== "Enter") || e.repeat) return;
      e.preventDefault();
      tap.current(Date.now() - (performance.now() - e.timeStamp));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view.key, view.play, view.doneAt]);
  const title = st.stage === "intro" ? say("boss.bigTop") : st.stage === "over" || st.stage === "done" ? (st.top ? say("boss.stackTop") : view.play ? say("boss.fellCaps") : "") : "";
  return (
    <div
      class={`bstk${view.play && view.doneAt === undefined ? " live" : ""}`}
      style={{ opacity: fade }}
      data-stack={st.stage}
      onPointerDown={(e) => {
        if (!view.play || view.doneAt !== undefined) return;
        e.preventDefault();
        onTap(Date.now() - (performance.now() - e.timeStamp));
      }}
    >
      {tiles.map((x) => (
        <i key={`${x.row}:${x.col}:${x.fall === undefined ? "s" : "f"}`} class={`bstk-tile${x.fall !== undefined ? " falling" : ""}`} style={{ left: `${x.col * 12.5}%`, bottom: `${(x.row - (x.fall ?? 0) ** 2 * FALL_ROWS) * 12.5}%`, ...(x.fall !== undefined ? { opacity: 1 - x.fall } : {}) }} />
      ))}
      {title && <span class={`bstk-title${st.top ? " top" : ""}`}>{title}</span>}
    </div>
  );
}
