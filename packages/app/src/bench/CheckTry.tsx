import type { ComponentChildren, VNode } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { account } from "../account.ts";
import { CHECK_TRY, DuelChecks, type CheckEvent, type CheckSettings } from "../checks-run.ts";
import { DuelScreen } from "../components/DuelScreen.tsx";
import { GameFrame, type FrontNav } from "../components/FrontMenu.tsx";
import { BotDuel, type DuelSnapshot } from "../duel.ts";
import { Pick } from "./Bench.tsx";

/**
 * The extra checks, to try (on /bench, admins only; Eric, Jan 1, 2027): the practice bot's game on the real 1 v 1 screen with a check in it,
 * and how each answer went. Kept on this device; never on a rank or a record. In English only.
 */
type How = "own" | "copy";
type Line = { kind: string } & Record<string, number | string | boolean>;
interface Try {
  how: How;
  lines: Line[];
}
const KEY = "hunchess.bench.checks";
/** Games kept, the newest. */
const KEPT = 40;

/** The practice bot's game with the check over it: a move goes to the check while one is on. */
export class CheckDuel extends BotDuel {
  private check: DuelChecks;

  constructor(rating: number, set: CheckSettings, event: CheckEvent) {
    super(rating, null, { you: Math.random() < 0.5 ? "w" : "b", control: "blitz-rapid" });
    this.check = new DuelChecks(
      { snapshot: () => super.snapshot(), subscribe: (f) => super.subscribe(f), move: (m) => super.move(m), hold: (think) => this.hold(think), release: (cost, floor) => this.release(cost, floor) },
      set,
      event,
    );
  }

  override snapshot(): DuelSnapshot {
    const view = this.check.view(Date.now());
    return { ...super.snapshot(), checksOn: true, ...(view ? { check: view, canOffer: { w: false, b: false } } : {}), ...(this.check.over() ? { checkOver: true } : {}) };
  }

  override subscribe(fn: () => void): () => void {
    const off = [super.subscribe(fn), this.check.subscribe(fn)];
    return () => off.forEach((f) => f());
  }

  override move(uci: string) {
    if (!this.check.move(uci)) super.move(uci);
  }

  override dispose() {
    this.check.dispose();
    super.dispose();
  }
}

function load(): Try[] {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Try[];
    return Array.isArray(kept) ? kept.filter((k) => Array.isArray(k?.lines)) : [];
  } catch {
    return [];
  }
}
function keep(tries: Try[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(tries));
  } catch {
    /* No storage: it lasts as long as the page. */
  }
}

const two = (a: string, b: string) => [["a", a], ["b", b]] as const;
const STEP: Record<string, string> = { spot: "Earlier position", back: "Played back", fast: "Fast move" };
const answer = (l: Line) => (l.out ? "Out of time" : l.kind === "fast" ? "Played" : l.same ? "The same move" : l.good ? "Another good move" : "A different move");
const secs = (x: number) => `${(x / 1000).toFixed(1)} s`;
/** The middle time of the answers given, of one kind of step. */
function middle(tries: Try[], how: How, kind: string): string {
  const t = tries.filter((x) => x.how === how).flatMap((x) => x.lines.filter((l) => l.kind === kind && !l.out).map((l) => Number(l.ms))).sort((a, b) => a - b);
  return t.length ? `${secs((t[(t.length - 1) >> 1]! + t[t.length >> 1]!) / 2)} (${t.length})` : "–";
}

export function useCheckTry(nav: FrontNav, frame: (stage: ComponentChildren) => VNode): { screen: VNode | null; section: VNode } {
  const [set, setSet] = useState<CheckSettings>(CHECK_TRY);
  const [how, setHow] = useState<How>("own");
  const [tries, setTries] = useState(load);
  const [said, setSaid] = useState("");
  const [game, setGame] = useState<CheckDuel | null>(null);
  const live = useRef<{ game: CheckDuel; lines: Line[] } | null>(null);
  useEffect(() => () => live.current?.game.dispose(), []);

  const finish = () => {
    const was = live.current;
    live.current = null;
    was?.game.dispose();
    setGame(null);
    if (!was) return;
    if (!was.lines.length) return setSaid("That game ended before a check came. One comes after about 12 to 15 moves.");
    const next = [...tries, { how, lines: was.lines }].slice(-KEPT);
    setSaid("");
    setTries(next);
    keep(next);
  };
  const play = () => {
    const lines: Line[] = [];
    const g = new CheckDuel(account().profile?.rating ?? 1500, set, (kind, data) => void lines.push({ kind, ...data }));
    live.current = { game: g, lines };
    setGame(g);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ v: 1, tries }));
      setSaid("Copied.");
    } catch {
      setSaid("This browser can't copy.");
    }
  };
  const change = (part: Partial<CheckSettings>) => setSet({ ...set, ...part });
  const jump = set.kind === "jump";
  const last = tries.at(-1)?.lines.filter((l) => l.kind in STEP) ?? [];

  return {
    screen: game && <DuelScreen queue={null} session={game} frame={frame} gameFrame={(board) => <GameFrame nav={nav}>{board}</GameFrame>} onCancel={finish} onBot={() => undefined} onAway={() => undefined} onHome={finish} onAgain={finish} />,
    section: (
      <section class="bn-col bn-check" data-testid="check-try">
        <h2>Try an extra check</h2>
        <p class="bn-intro">Play the practice bot. A check comes after about 12 to 15 moves, and then your game goes on. Resign or finish the game to see your times here.</p>
        <div class="bn-cols">
          <div class="bn-col">
            <Pick label="The check" options={two("Jump around", "Play it back")} at={jump ? "a" : "b"} onPick={(id) => change({ kind: id === "a" ? "jump" : "back" })} />
            <Pick label="Seconds for each earlier position" disabled={!jump} options={two("4 seconds", "5 seconds")} at={set.spotSeconds === 4 ? "a" : "b"} onPick={(id) => change({ spotSeconds: id === "a" ? 4 : 5 })} />
            <Pick label="Moves to play back" disabled={jump} options={["3", "4", "5"].map((n) => [n, n] as const)} at={String(set.back)} onPick={(n) => change({ back: Number(n) })} />
            <Pick label="Fast moves" options={two("2", "3")} at={set.fast === 2 ? "a" : "b"} onPick={(id) => change({ fast: id === "a" ? 2 : 3 })} />
            <Pick label="Checks in a game" options={two("One", "Three")} at={set.times === 1 ? "a" : "b"} onPick={(id) => change({ times: id === "a" ? 1 : 3 })} />
            <Pick label="How you play" options={two("On your own", "Through a second board")} at={how === "own" ? "a" : "b"} onPick={(id) => setHow(id === "a" ? "own" : "copy")} />
            <button type="button" class="fd-btn primary" onClick={play}>
              Play with a check
            </button>
          </div>
          <div class="bn-col">
            <table class="bn-table">
              <thead>
                <tr>
                  <th scope="col">Usual time (answers)</th>
                  <th scope="col">On your own</th>
                  <th scope="col">Through a second board</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(STEP).map(([kind, name]) => (
                  <tr key={kind}>
                    <th scope="row">{name}</th>
                    <td>{middle(tries, "own", kind)}</td>
                    <td>{middle(tries, "copy", kind)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table class="bn-table">
              <thead>
                <tr>
                  <th scope="col">Your last game</th>
                  <th scope="col">Answer</th>
                  <th scope="col">Time</th>
                </tr>
              </thead>
              <tbody>
                {last.length ? (
                  last.map((l, i) => (
                    <tr key={i}>
                      <th scope="row">{STEP[l.kind]}</th>
                      <td>{answer(l)}</td>
                      <td>{secs(Number(l.ms))}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <th scope="row">–</th>
                    <td>–</td>
                    <td>–</td>
                  </tr>
                )}
              </tbody>
            </table>
            <button type="button" class="fd-btn" disabled={!tries.length} onClick={() => void copy()}>
              Copy these times
            </button>
            <p class="bn-intro" role="status">
              {said}
            </p>
          </div>
        </div>
      </section>
    ),
  };
}
