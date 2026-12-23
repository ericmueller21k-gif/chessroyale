/**
 * The tower tutorial's floor: SoloMatch's own battle on a script (solo-demo.ts) against two bosses, on the game's screens, to its result.
 * Its powers come from SEED: Ginger freezes your queen after your first move, and the Dice Block rolls a hold of one of his pieces that
 * leaves the script's next moves legal. test/tutorial-tower.test.ts plays it, so a settings change that moves either one is caught there
 * (try other seeds until it passes).
 */
import { DEFAULT_SETTINGS, RAID_SETTINGS, diceMove, isDiceMove, type Settings } from "@chessroyale/core";
import { useEffect, useReducer } from "preact/hooks";
import { GameFrame, type FrontNav } from "../../components/FrontMenu.tsx";
import { game } from "../../lazy-game.ts";
import type { SoloMatch } from "../../solo.ts";
import type { DemoNext, SoloDemo } from "../../solo-demo.ts";
import type { FloorPlay } from "../../tower.ts";
import { sceneGame } from "../../xp.ts";
import { BattleView, loadBattle } from "../BattleView.tsx";
import type { TutorialContext } from "../types.ts";
import { BOSSES, BROUGHT, FLOOR, PAID, climb, deskState } from "./facts.ts";

export const SEED = 23;
export const MOVES = "e4 e5 Nf3 Nc6 Bc4 Bc5 Nc3 Nge7 Ng5 O-O Qh5 d6 Qxh7#".split(" ");
/** Half moves played as your checkmate is there. */
export const MATE_PLY = MOVES.length - 1;
/** Your moves in the lesson: the piece, then its square. */
export const YOURS = { pawn: ["e2", "e4"], knight: ["g1", "f3"], mate: ["h5", "h7"] } as const;

export const SETTINGS = {
  ...DEFAULT_SETTINGS,
  ...RAID_SETTINGS,
  bossId: BOSSES[0],
  bossIds: [...BOSSES],
  bossFixedElo: 1600,
  towerFloor: FLOOR,
  towerItems: [{ item: BROUGHT, holder: "you", seed: SEED * 7919 }],
} as Settings;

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
    const m: SoloMatch = make({ moves: MOVES, seed: SEED, wait: (next) => this.gate(m, next) });
    m.tower = play();
    // (Its result has no XP: the tutorial isn't a game.)
    sceneGame(m, null);
    this.match = m;
    return m;
  }
  /** Half moves played. */
  get ply(): number {
    return this.match?.runner?.state.boards.length ? this.match.runner.boards.get(this.match.runner.state.boards[0]!)!.history.length : 0;
  }
  private gate(m: SoloMatch, next: DemoNext): Promise<void> | void {
    if (next !== "yours" || m !== this.match || this.ply !== 4) return;
    return new Promise<void>((ok) => (this.on = ok)).then(() => m.skipTo(MATE_PLY));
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
  /** What it rolled. */
  get rolled(): { name: string; square: string } {
    const r = this.match?.runner.state.towerItems?.[0]?.roll;
    return { name: isDiceMove(r?.move) ? diceMove(r.move).name : "", square: r?.done?.squares?.[0] ?? "" };
  }
  /** The piece Ginger froze. */
  get frozen(): string {
    return this.match?.boss?.powers?.iced?.[0] ?? "";
  }
  /** On to your checkmate. */
  async toMate(): Promise<void> {
    if (this.on) this.on();
    else return this.show(MATE_PLY);
    await this.yourTurn(MATE_PLY);
  }
  /** The checkmate, their fall and the floor's result, its tickets in. */
  async win(): Promise<void> {
    this.match!.submit(this.match!.scriptedMove);
    await this.until(() => !!document.querySelector('.tut-stage [data-tut~="tickets"][data-tix="done"]'));
  }
  /** The floor as it stands on your turn `ply` half moves in, with the dice rolled or not, for a start later on. */
  async show(ply: number, rolled = false): Promise<void> {
    const m = this.fresh();
    await m.skipTo(ply);
    m.start();
    this.ctx.redraw();
    await this.yourTurn(ply);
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
