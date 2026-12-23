/**
 * The tower tutorial's floor: SoloMatch's own battle on a script (solo-demo.ts) against two bosses, on the game's screens, to its result.
 */
import { diceMove, isDiceMove } from "@chessroyale/core";
import { useEffect, useReducer } from "preact/hooks";
import { GameFrame, type FrontNav } from "../../components/FrontMenu.tsx";
import { game } from "../../lazy-game.ts";
import type { SoloMatch } from "../../solo.ts";
import type { DemoNext, SoloDemo } from "../../solo-demo.ts";
import type { FloorPlay } from "../../tower.ts";
import { seenKey } from "../../hooks.ts";
import { sceneGame } from "../../xp.ts";
import { BattleView, loadBattle } from "../BattleView.tsx";
import type { TutorialContext } from "../types.ts";
import { BOSSES, FLOOR, MATE_PLY, PAID, SCRIPT, SETTINGS, climb, deskState } from "./facts.ts";

type Make = (demo: SoloDemo) => SoloMatch;
let make: Make;
export async function loadFloor(): Promise<void> {
  const [screens, { loadSolo }] = await Promise.all([loadBattle(), import("../../match-load.ts")]);
  const solo = await loadSolo();
  if (!solo) throw new Error("The floor didn't load");
  make = (demo) => new solo.SoloMatch([], "", SETTINGS, false, false, demo);
  screens.prewarmBoss("Ginger");
  screens.prewarmBoss("Moo & Moon");
}

/** The floor's run as its screens read it: nothing kept on the device, nothing sent. */
const play = (): FloorPlay => {
  const run = climb();
  const nothing = () => undefined;
  return {
    floor: FLOOR,
    bosses: [...BOSSES],
    beaten: run.beaten.slice(0, FLOOR - 1),
    lives: run.lives,
    best: FLOOR - 1,
    begin: nothing,
    keep: nothing,
    noteXp: nothing,
    done: nothing,
    music: () => null,
    askBall: async () => false,
    settle: async () => ({ outcome: "won", floor: FLOOR, status: "open", run, best: deskState(run).best.solo, squad: false, lives: run.lives, lost: [], tickets: PAID }),
  } as unknown as FloorPlay;
};

/** The floor's one board (before your first turn too, when no seat has one yet). */
const boardOf = (m: SoloMatch) => m.runner.boards.get(m.runner.state.boards[0]!)!;

export class FloorDemo {
  match: SoloMatch | null = null;
  /** Lets the battle go on from his second answer, where it waits for the skip ahead. */
  private on: (() => void) | null = null;

  constructor(private readonly ctx: TutorialContext) {
    ctx.onLeave(() => this.match?.dispose());
  }

  private fresh(): SoloMatch {
    this.match?.dispose();
    this.on = null;
    const m: SoloMatch = make({ ...SCRIPT, wait: (next) => this.gate(m, next) });
    m.tower = play();
    // (Its result has no XP: the tutorial isn't a game.)
    sceneGame(m, null);
    this.match = m;
    return m;
  }
  /** Half moves played. */
  get ply(): number {
    return this.match?.runner ? boardOf(this.match).history.length : 0;
  }
  private gate(m: SoloMatch, next: DemoNext): Promise<void> | void {
    if (next !== "yours" || m !== this.match || this.ply !== 4) return;
    return new Promise<void>((ok) => (this.on = ok)).then(() => m.skipTo(MATE_PLY)).then(() => this.seen(m));
  }
  /** The moves skipped count as seen, so the board doesn't play them all again as it shows. */
  private seen(m: SoloMatch): void {
    const b = boardOf(m);
    m.seen.set(seenKey({ id: b.id, generation: b.generation }), b.history.length);
  }

  /** Waits until it's so (never, once the tutorial is left). */
  private async until(so: () => boolean): Promise<void> {
    while (!so()) await this.ctx.wait(50);
  }
  private yourTurn(ply: number): Promise<void> {
    return this.until(() => this.match?.phase.kind === "play" && this.match.phase.board.history.length >= ply);
  }

  /** The floor begins, with its bosses' entrance. */
  begin(): void {
    this.fresh().start();
  }
  ready(): Promise<void> {
    return this.yourTurn(0);
  }
  /** Your scripted move and his answer. */
  async move(): Promise<void> {
    const ply = this.ply;
    this.match!.submit(this.match!.scriptedMove);
    if (ply + 2 === 4) return this.until(() => !!this.on);
    await this.yourTurn(ply + 2);
  }
  /** Your champion tapped: his real menu opens. */
  async openMenu(): Promise<void> {
    document.querySelector<HTMLElement>('.tut-stage [data-tut~="champion"] .gk-unit-btn')?.click();
    await this.ctx.wait(300);
  }
  /** Roll tapped: the real roll, until it's your move again. */
  async roll(): Promise<void> {
    document.querySelector<HTMLElement>('.tut-stage [data-tut~="cmd-dice"]')?.click();
    await this.until(() => this.match!.phase.kind !== "play");
    await this.yourTurn(2);
  }
  /** The power it rolled. */
  get rolled(): string {
    const move = this.match?.runner.state.towerItems?.[0]?.roll?.move;
    return isDiceMove(move) ? diceMove(move).name : "";
  }
  /** On to your checkmate. */
  async toMate(): Promise<void> {
    if (this.on) this.on();
    else return this.show(MATE_PLY);
    await this.yourTurn(MATE_PLY);
  }
  /** The checkmate, their fall and the floor's result, as its tickets come. */
  async win(): Promise<void> {
    this.match!.submit(this.match!.scriptedMove);
    await this.until(() => !!document.querySelector('.tut-stage [data-tut~="tickets"]'));
  }
  /** The floor as it stands on your turn `ply` half moves in, with the dice rolled or not, for a start later on. */
  async show(ply: number, rolled = false): Promise<void> {
    const m = this.fresh();
    await m.skipTo(ply);
    this.seen(m);
    m.start();
    this.ctx.redraw();
    await this.yourTurn(ply);
    // (Its screen drawn, for whatever is pressed on it next.)
    await this.ctx.wait(150);
    if (!rolled) return;
    m.rollDice();
    await this.until(() => m.phase.kind !== "play");
    await this.yourTurn(ply);
  }
}

const noop = () => undefined;
const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };

export function FloorView({ demo }: { demo: FloorDemo }) {
  const [, draw] = useReducer((n: number, _: void) => n + 1, 0);
  const m = demo.match;
  useEffect(() => m?.subscribe(() => draw()), [m]);
  if (!m) return null;
  const S = game.loaded();
  if (m.phase.kind !== "results" || !S) return <BattleView match={m} />;
  return (
    <GameFrame nav={NO_NAV}>
      <S.ResultsScreen match={m} placement={m.phase.placement} winner={m.phase.winner} onHome={noop} />
    </GameFrame>
  );
}
