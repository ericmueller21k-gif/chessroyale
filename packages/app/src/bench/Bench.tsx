import type { ComponentChildren, VNode } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { BENCH } from "@chessroyale/core";
import { account } from "../account.ts";
import { DuelScreen } from "../components/DuelScreen.tsx";
import { BackButton } from "../components/FrontDoor.tsx";
import { FrontFrame, GameFrame, type FrontNav } from "../components/FrontMenu.tsx";
import { useCheckTry } from "./CheckTry.tsx";
import { BenchDuel, draw, gameMoves } from "./bench-duel.ts";
import { summarize, type BenchFile, type Run, type RunKind, type Summary } from "./record.ts";
import "./bench.css";

/**
 * The bench (/bench; docs/areas/fairplay.md, guide: docs/fairplay-bench.md): a volunteer plays the practice bot twice on the real 1 v 1 screen,
 * once on their own and once passing every move through a second board by hand, and copies the seconds of each move for us. Admins only
 * (App.tsx), in English only. Everything stays on this device until they press the button.
 */
const KEY = "hunchess.bench";
type Kept = BenchFile & { side: "w" | "b" };

const fresh = (): Kept => {
  const { side, first } = draw();
  return { v: 1, id: String(100_000 + Math.floor(Math.random() * 900_000)), first, side, device: matchMedia("(pointer: coarse)").matches ? "touch" : "mouse", second: "device", level: "", missed: "", runs: { own: [], copy: [] } };
};
function load(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Kept | null;
    if (k?.v === 1 && Array.isArray(k.runs?.own) && Array.isArray(k.runs.copy) && k.side) return k;
  } catch {
    /* Nothing kept, or no storage: a new pair of games. */
  }
  return fresh();
}
function keep(k: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(k));
  } catch {
    /* No storage: it lasts as long as the page. */
  }
}

const LEVELS = ["Under 1200", "1200–1800", "Over 1800"];
const MISSED = ["None", "1 to 3", "More"];
const SECOND = [
  ["device", "Another device"],
  ["window", "Another window"],
] as const;
const GAMES: Record<RunKind, { title: string; words: string }> = {
  own: { title: "On your own", words: "Play as you always do, with no help." },
  copy: { title: "Through a second board", words: "Make each of the bot's moves on your second board, then play here the first move its engine shows, as fast as you comfortably can." },
};
const ROWS: [string, (s: Summary) => string][] = [
  ["Moves read", (s) => String(s.n)],
  ["Usual time for a move", (s) => secs(s.middle)],
  ["Your quickest moves", (s) => secs(s.low)],
  ["Your slowest moves", (s) => secs(s.high)],
  ["Moves within 3 seconds", (s) => share(s.quick)],
  ["First touch of the board", (s) => secs(s.touch)],
  ["Taking a piece back", (s) => (s.takebacks ? `${secs(s.takeback)} (${s.takebacks})` : "–")],
  ["Moves with this page left", (s) => share(s.left)],
];
const secs = (x: number) => (Number.isFinite(x) ? `${x.toFixed(1)} s` : "–");
const share = (x: number) => (Number.isFinite(x) ? `${Math.round(100 * x)}%` : "–");

export function Pick({ label, options, at, disabled = false, onPick }: { label: string; disabled?: boolean; options: readonly (readonly [string, string])[]; at: string; onPick: (id: string) => void }) {
  return (
    <section class="bn-pick">
      <h2>{label}</h2>
      <div class="fd-modes" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
        {options.map(([id, name]) => (
          <button type="button" key={id} role="radio" aria-checked={at === id} disabled={disabled} class={at === id ? "on" : ""} onClick={() => onPick(id)}>
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}

/** `frame`: what the versus moment stands in, as every 1 v 1's (App.tsx). */
export function BenchScreen({ onBack, nav, frame }: { onBack: () => void; nav: FrontNav; frame: (stage: ComponentChildren) => VNode }) {
  const [kept, setKept] = useState(load);
  const [game, setGame] = useState<BenchDuel | null>(null);
  const [said, setSaid] = useState("");
  const live = useRef<BenchDuel | null>(null);
  const change = (k: Kept) => {
    setKept(k);
    keep(k);
  };
  useEffect(() => () => live.current?.dispose(), []);

  const finish = (d: BenchDuel) => {
    if (live.current !== d) return;
    live.current = null;
    const run = d.run();
    d.dispose();
    setGame(null);
    if (run.mine.length < Math.min(BENCH.atLeast, gameMoves())) return setSaid(`That game was too short to read. Play at least ${BENCH.atLeast} moves.`);
    setSaid("");
    change({ ...kept, first: kept.runs.own.length + kept.runs.copy.length ? kept.first : run.kind, runs: { ...kept.runs, [run.kind]: [...kept.runs[run.kind], run] } });
  };
  const play = (kind: RunKind) => {
    live.current?.dispose();
    const d: BenchDuel = new BenchDuel(kind, account().profile?.rating ?? 1500, kept.side, () => setTimeout(() => finish(d), BENCH.holdMs));
    live.current = d;
    setGame(d);
  };
  const check = useCheckTry(nav, frame);
  if (check.screen) return check.screen;
  if (game) return <DuelScreen queue={null} session={game} frame={frame} gameFrame={(board) => <GameFrame nav={nav}>{board}</GameFrame>} onCancel={() => finish(game)} onBot={() => undefined} onAway={() => undefined} onHome={() => finish(game)} onAgain={() => finish(game)} />;

  const order: RunKind[] = kept.first === "own" ? ["own", "copy"] : ["copy", "own"];
  const next = order.find((k) => !kept.runs[k].length);
  const read = (games: Run[]) => (games.length ? summarize(games, BENCH.fromPly) : null);
  const [own, copy] = [read(kept.runs.own), read(kept.runs.copy)];
  const copyNumbers = async () => {
    const { side: _, ...file } = kept;
    const text = JSON.stringify(file satisfies BenchFile);
    try {
      await navigator.clipboard.writeText(text);
      setSaid("Copied. Paste it into your message to us.");
    } catch {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      a.download = "bench.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      setSaid("This browser can't copy, so the numbers were saved as bench.json.");
    }
  };
  return (
    <FrontFrame nav={nav}>
      <div class="fd-page bn">
        <header class="fd-page-head">
          <BackButton onClick={onBack} />
          <h1>The bench</h1>
          <span class="fd-head-spacer" />
        </header>
        <p class="bn-intro">
          This is a test. You play our practice bot twice, {BENCH.moves} moves each time. We measure how long each move takes, so we can tell people who play their own moves from people who copy them. We keep the moves, their times, your touches of the board and when you leave this page, under the number {kept.id} and never your name. The
          games don't count for your rank or your record, and nothing is sent to us until you copy the numbers and send them yourself.
        </p>
        <div class="bn-cols">
          <div class="bn-col">
            <Pick label="About your level" options={LEVELS.map((l) => [l, l] as const)} at={kept.level} onPick={(level) => change({ ...kept, level })} />
            <Pick label="Where your second board is" options={SECOND} at={kept.second} onPick={(s) => change({ ...kept, second: s as Kept["second"] })} />
            {order.map((k, i) => (
              <section class="bn-game" key={k}>
                <h2>
                  Game {i + 1}: {GAMES[k].title}
                </h2>
                <p>{GAMES[k].words}</p>
                <button type="button" class={`fd-btn${next === k ? " primary" : ""}`} disabled={!kept.level} onClick={() => play(k)}>
                  {kept.runs[k].length ? `Play another (${kept.runs[k].length} kept)` : "Play"}
                </button>
              </section>
            ))}
          </div>
          <div class="bn-col">
            <table class="bn-table">
              <thead>
                <tr>
                  <td />
                  <th scope="col">{GAMES.own.title}</th>
                  <th scope="col">{GAMES.copy.title}</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([name, of]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{own ? of(own) : "–"}</td>
                    <td>{copy ? of(copy) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pick label="Moves not passed along" options={MISSED.map((m) => [m, m] as const)} at={kept.missed} disabled={!copy} onPick={(missed) => change({ ...kept, missed })} />
            <button type="button" class="fd-btn primary" disabled={(!own && !copy) || (!!copy && !kept.missed)} onClick={() => void copyNumbers()}>
              Copy the numbers
            </button>
            <p class="bn-said" role="status">
              {said}
            </p>
            <button type="button" class="fd-btn" disabled={!own && !copy} onClick={() => (setSaid(""), change({ ...fresh(), level: kept.level, second: kept.second }))}>
              Delete these games and start over
            </button>
          </div>
        </div>
        {check.section}
      </div>
    </FrontFrame>
  );
}
