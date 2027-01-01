import type { ComponentChildren, VNode } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { EXTRA_CHECKS as E } from "@chessroyale/core";
import { account } from "../account.ts";
import type { Opening } from "@chessroyale/chess";
import { madeUpSpots, openingSum, ownSpots, pickSpots, type OpeningAnswer, type PastGame } from "../checks-openings.ts";
import { CHECK_TRY, DuelChecks, openPlies, type CheckEvent, type CheckOpenings, type CheckSettings } from "../checks-run.ts";
import { DuelScreen } from "../components/DuelScreen.tsx";
import { GameFrame, type FrontNav } from "../components/FrontMenu.tsx";
import { BotDuel, type DuelSnapshot } from "../duel.ts";
import { loadOpenings } from "../solo.ts";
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
/** The openings of your games here, so that a check can ask your own (never in the copied times). */
const GAMES_KEY = "hunchess.bench.games";
const GAMES_KEPT = 100;

/** The practice bot's game with the check over it: a move goes to the check while one is on. */
export class CheckDuel extends BotDuel {
  private check: DuelChecks;

  constructor(rating: number, set: CheckSettings, event: CheckEvent, openings: (game: PastGame, used: ReadonlySet<string>) => ReturnType<CheckOpenings>) {
    super(rating, null, { you: Math.random() < 0.5 ? "w" : "b", control: "blitz-rapid" });
    this.check = new DuelChecks(
      { snapshot: () => super.snapshot(), subscribe: (f) => super.subscribe(f), move: (m) => super.move(m), hold: (think) => this.hold(think), release: (cost, floor) => this.release(cost, floor) },
      set,
      event,
      undefined,
      null,
      (used) => openings(this.past(), used),
    );
  }

  past(): PastGame {
    const s = super.snapshot();
    return { you: s.you, moves: s.moves };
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

function load<T>(key: string, ok: (x: T) => boolean): T[] {
  try {
    const kept = JSON.parse(localStorage.getItem(key) ?? "[]") as T[];
    return Array.isArray(kept) ? kept.filter((k) => k && ok(k)) : [];
  } catch {
    return [];
  }
}
function keep(key: string, list: readonly unknown[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* No storage: it lasts as long as the page. */
  }
}

const WORD = ["", "one", "two", "three", "four", "five"];
const two = (a: string, b: string) => [["a", a], ["b", b]] as const;
/** The table's rows; an opening's by where it came from and whose move it is, its first move (with the looking in it) apart. */
const STEP: Record<string, string> = {
  spot: "Earlier position", back: "Played back", own1: "Your opening: the first move", own: "Your opening: your side, later", other: "Your opening: the other side", popular1: "Popular opening: the first move", popular: "Popular opening: later moves", fast: "Fast move",
};
const rowOf = (l: Line) => (l.kind === "open" ? (l.own && !l.mine ? "other" : `${l.own ? "own" : "popular"}${l.step === 1 ? "1" : ""}`) : l.kind);
const nameOf = (l: Line) => (l.kind === "open" ? `${l.name} (${l.own ? `${l.made ? "as if" : ""} you played it ${l.seen} times`.trim() : "a popular opening"})` : STEP[l.kind]);
const answer = (l: Line) => (l.out ? "Out of time" : l.kind === "open" ? (l.plain ? "An obvious move, not counted" : l.same ? (l.own ? "Your usual move" : "The most common move") : l.known ? "Another known move" : "Not a known move") : l.kind === "fast" ? "Played" : l.same ? "The same move" : l.good ? "Another good move" : "A different move");
const answersOf = (lines: readonly Line[]) => lines.filter((l) => l.kind === "open") as unknown as OpeningAnswer[];
/** A sum as odds: which way it points, and how strongly. */
const odds = (sum: number) => (Math.abs(sum) < 0.1 ? "Even" : `${Math.exp(Math.abs(sum)).toFixed(Math.abs(sum) < 2.3 ? 1 : 0)} to 1 ${sum < 0 ? "you know them" : "you don't"}`);
const secs = (x: number) => `${(x / 1000).toFixed(1)} s`;
/** The middle time of the answers given, of one kind of step, and how many there were (an opening's: how many of them known). */
function middle(tries: Try[], how: How, row: string): string {
  const lines = tries.filter((x) => x.how === how).flatMap((x) => x.lines.filter((l) => rowOf(l) === row && !l.out && !l.plain));
  const t = lines.map((l) => Number(l.ms)).sort((a, b) => a - b);
  if (!t.length) return "–";
  return `${secs((t[(t.length - 1) >> 1]! + t[t.length >> 1]!) / 2)} (${lines[0]!.kind === "open" ? `${lines.filter((l) => l.known).length} of ${t.length} known` : t.length})`;
}

export function useCheckTry(nav: FrontNav, frame: (stage: ComponentChildren) => VNode): { screen: VNode | null; section: VNode } {
  const [set, setSet] = useState<CheckSettings>(CHECK_TRY);
  const [popular, setPopular] = useState(false);
  const [how, setHow] = useState<How>("own");
  const [tries, setTries] = useState(() => load<Try>(KEY, (k) => Array.isArray(k.lines)));
  const games = useRef(load<PastGame>(GAMES_KEY, (g) => Array.isArray(g.moves)));
  const library = useRef<readonly Opening[]>([]);
  const [said, setSaid] = useState("");
  const [game, setGame] = useState<CheckDuel | null>(null);
  const live = useRef<{ game: CheckDuel; lines: Line[] } | null>(null);
  useEffect(() => {
    // (Only the names of your own openings need it.)
    void loadOpenings().then((l) => void (library.current = l), () => undefined);
    return () => live.current?.game.dispose();
  }, []);

  const finish = () => {
    const was = live.current;
    live.current = null;
    const past = was?.game.past();
    was?.game.dispose();
    setGame(null);
    if (past && past.moves.length > E.openFrom) keep(GAMES_KEY, (games.current = [...games.current, { you: past.you, moves: past.moves.slice(0, E.openTo + 6) }].slice(-GAMES_KEPT)));
    if (!was) return;
    if (!was.lines.length) return setSaid("That game ended before a check came. One comes after about 12 to 15 moves.");
    const next = [...tries, { how, lines: was.lines }].slice(-KEPT);
    setSaid("");
    setTries(next);
    keep(KEY, next);
  };
  const play = () => {
    const lines: Line[] = [];
    const g = new CheckDuel(account().profile?.rating ?? 1500, set, (kind, data) => void lines.push({ kind, ...data }), (now, used) => pickSpots(set.openings, openPlies(set), popular ? [] : [...ownSpots(games.current, library.current, openPlies(set)), ...madeUpSpots(openPlies(set))], now, used));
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
  const [jump, open] = [set.kind === "jump", set.kind === "open"];
  const last = tries.at(-1)?.lines.filter((l) => rowOf(l) in STEP) ?? [];

  const answers = answersOf(last);
  const sums = Object.values(E.openNever).map((never) => openingSum(answers, never));

  return {
    screen: game && <DuelScreen queue={null} session={game} frame={frame} gameFrame={(board) => <GameFrame nav={nav}>{board}</GameFrame>} onCancel={finish} onBot={() => undefined} onAway={() => undefined} onHome={finish} onAgain={finish} />,
    section: (
      <section class="bn-col bn-check" data-testid="check-try">
        <h2>Try an extra check</h2>
        <p class="bn-intro">Play the practice bot. A check comes after about 12 to 15 moves, and then your game goes on. Resign or finish the game to see your times here. Your own openings are positions where you've made the same move {WORD[E.openSeen]} times in your games on this page. Until you have enough of them, we use made-up ones and say so.</p>
        <div class="bn-cols">
          <div class="bn-col">
            <Pick label="The check" options={[["jump", "Jump around"], ["back", "Play it back"], ["open", "Openings"]]} at={set.kind} onPick={(id) => change({ kind: id as CheckSettings["kind"] })} />
            <Pick label="Seconds for each earlier position" disabled={!jump} options={two("4 seconds", "5 seconds")} at={set.spotSeconds === 4 ? "a" : "b"} onPick={(id) => change({ spotSeconds: id === "a" ? 4 : 5 })} />
            <Pick label="Moves to play back" disabled={set.kind !== "back"} options={["3", "4", "5"].map((n) => [n, n] as const)} at={String(set.back)} onPick={(n) => change({ back: Number(n) })} />
            <Pick label="Which openings" disabled={!open} options={two("Your own", "Popular ones")} at={popular ? "b" : "a"} onPick={(id) => setPopular(id === "b")} />
            <Pick label="Moves in each opening" disabled={!open} options={["1", "2", "3"].map((n) => [n, n] as const)} at={String(set.openMoves)} onPick={(n) => change({ openMoves: Number(n) })} />
            <Pick label="Whose moves" disabled={!open} options={two("Both sides", "Your side only")} at={set.both ? "a" : "b"} onPick={(id) => change({ both: id === "a" })} />
            <Pick label="Seconds for each opening move" disabled={!open} options={[["5", "5"], ["8", "8"], ["15", "15, then 8"]]} at={String(set.openFirstSeconds)} onPick={(n) => change({ openFirstSeconds: Number(n), openSeconds: n === "5" ? 5 : 8 })} />
            <Pick label="The opening's name" disabled={!open} options={two("Name first", "Name after")} at={set.named ? "a" : "b"} onPick={(id) => change({ named: id === "a" })} />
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
                      <th scope="row">{nameOf(l)}</th>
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
            <table class="bn-table" data-testid="opening-sum">
              <thead>
                <tr>
                  <th scope="col">Openings, your last game</th>
                  <th scope="col">Known moves</th>
                </tr>
              </thead>
              <tbody>
                {([["Your openings, your side", "own"], ["Your openings, the other side", "other"], ["Popular openings", "popular"]] as const).map(([name, g]) => (
                  <tr key={g}>
                    <th scope="row">{name}</th>
                    <td>{sums[0]!.hits[g][1] ? `${sums[0]!.hits[g][0]} of ${sums[0]!.hits[g][1]}` : "–"}</td>
                  </tr>
                ))}
                {Object.keys(E.openNever).map((level, i) => (
                  <tr key={level}>
                    <th scope="row">The sum, against a {level} who never learned them</th>
                    <td>{answers.length ? odds(sums[i]!.sum) : "–"}</td>
                  </tr>
                ))}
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
