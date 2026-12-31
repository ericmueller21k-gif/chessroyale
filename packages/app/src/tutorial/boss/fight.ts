import { BOSS_POWERS, DEFAULT_SETTINGS, FIRST_DIFFICULTY, RAID_SETTINGS, type Settings } from "@chessroyale/core";
import { difficultyElo, difficultyMaia } from "../../boss-difficulty.ts";
import { lendChampion } from "../../champion-on.ts";
import { lightsBeat } from "../../components/LightsOut.tsx";
import { seenKey } from "../../hooks.ts";
import type { SoloMatch } from "../../solo.ts";
import type { DemoNext, SoloDemo } from "../../solo-demo.ts";
import type { TutorialContext } from "../types.ts";

/**
 * The scripted battle with Hollow (solo-demo.ts): his real rules on a fixed seed. The dark falls on e5 after his first move, taking his queen
 * fills his meter, and Lights Out comes after 7. d4. Checked move by move in packages/app/test/tutorial-boss.test.ts.
 */
const MOVES = "e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+ Be7 Nxd8 Kxd8 d4 Re8 Be3 Nc6 c3 a6 Nd2 d6 Nf3 Bd7 Ng5 Rc8 Nxf7#".split(" ");
export const SCRIPT: SoloDemo = {
  moves: MOVES,
  seed: 4,
  expected: (ply) => (ply < 11 ? 0.61 + Math.floor(ply / 2) * 0.01 : 0.95),
  // (His extra move, after the first Lights Out, which nobody answers: a quiet one.)
  also: { "rnbkr3/ppppbppp/5n2/8/3P4/8/PPP1QPPP/RNB1KB1R b": "a7a6" },
  tries: ["e4e5"],
  tried: { 4: "e4e5" },
  king: 22,
  // (Stockfish 19, 200k nodes: 1 before it, as Nxf7 is mate, and 0 after it: his bishop takes your queen and leaves his king the square it was on.)
  blunder: { ply: 24, move: "e2g4", expected: 0.02, reply: "d7g4" },
};
/** (At the difficulty a new player meets first, so his bar shows the level it does in their first real battle.) */
export const SETTINGS = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: "hollow", bossFixedElo: 1600, bossDifficulty: difficultyElo(FIRST_DIFFICULTY), bossAloneMaia: difficultyMaia(FIRST_DIFFICULTY) } as Settings;

/** Half moves played as each part of the lesson begins. */
export const PLY = { start: 0, queen: 10, lights: 12, late: 22, end: 24, mate: 25 } as const;

/**
 * The champions on the empty board (Crew.tsx). bare: not yet, and the pieces wait; down: they land; lit: the light's on the Turtle; picked: he goes to
 * his place and the rest leave; in: the pieces come. Null: the battle as it always is.
 */
export type CrewAt = "bare" | "down" | "lit" | "picked" | "in";
/** How long each takes (ms): the last champion landed, the Turtle in his place, the pieces in. */
const CREW_MS = { down: 1350, picked: 750, in: 450 } as const;

/** Where the battle stands at the end of a step, for `&at=` a later one. */
export interface Scene {
  /** On your turn, this many half moves in; -1: before he has come. */
  ply: number;
  /** The champions' scene on the board. */
  crew?: CrewAt;
  /** Every dark square is lit, for the save. */
  light?: boolean;
  /** Your champion has taken your bad move back. */
  saved?: boolean;
  /** In the slow Lights Out, with this many of his pieces found. */
  found?: number;
  /** Your champion's menu is open. */
  menu?: boolean;
  /** This turn's try into the dark is made. */
  tried?: boolean;
  /** Then your move, and his first Lights Out about to begin. */
  held?: boolean;
  /** Then your move, his first Lights Out with nobody answering it, and his two moves. */
  missed?: boolean;
}

/** What waits for you waits this long: longer than anyone stays. */
const DAY_MS = 86_400_000;

type Make = (demo: SoloDemo) => SoloMatch;

export class HollowFight {
  match: SoloMatch;
  /** The dark this begins from, as the town's part left it, and ends in when it's left early. */
  black = true;
  crew: CrewAt | null = null;
  /** They stand there already, with nothing to see fall (a return, `&at=`). */
  landed = false;
  /** Going ahead to `&at=`: where the steps gone past leave the battle (steps.ts). */
  ahead: Scene | null = null;
  /** Lights Out waits for you: each round stays open until its pieces are found. */
  private slow = false;
  /** The battle is being set up in the dark (`show`). */
  private unseen = false;
  /** The next Lights Out is held just before it begins. */
  private holding = false;
  /** Your move is played, and Lights Out begins once this is called. */
  private begins: (() => void) | null = null;
  private left = false;

  constructor(
    readonly ctx: TutorialContext,
    private readonly make: Make,
    /** The champions' code and pictures are here (index.tsx): nothing shows before. */
    private readonly loaded: () => Promise<void> = async () => undefined,
  ) {
    // (The Turtle is everyone's champion here, on a replay too. The battle on the screen keeps him until it goes: champion-on.ts `held`.)
    lendChampion("turtle");
    ctx.onLeave(() => lendChampion(null));
    this.match = this.fresh();
    // (With no town before it, the opening's pawn is still up.)
    ctx.pawn.off();
    ctx.onLeave(() => {
      this.left = true;
      this.match.dispose();
      // (Left before the end, the screen goes black: his scenes run on by their own timers and sounds for as long as they're drawn.)
      if (!this.match.boss?.result) this.black = true;
    });
  }

  private fresh(): SoloMatch {
    const m: SoloMatch = this.make({ ...SCRIPT, unseen: () => this.unseen, wait: (next) => this.gate(m, next) });
    return m;
  }

  private gate(m: SoloMatch, next: DemoNext): Promise<void> | void {
    // (The battle ends on the board, his bar saying so, not on the result screen.)
    if (next === "end") {
      m.runner.finishBossBattle();
      this.ctx.redraw();
      return new Promise(() => undefined);
    }
    if (next === "lightsout" && this.holding) {
      this.holding = false;
      return new Promise((go) => (this.begins = go));
    }
    if (next !== "lightsout" || !this.slow || m.runner.begunStep()) return;
    m.runner.startStep();
    for (const r of m.runner.state.boss!.powers!.lightsOut!.rounds) r.ms = DAY_MS;
  }

  /** Waits until it's so (never, once the tutorial is left). */
  async until(so: () => boolean): Promise<void> {
    while (!so()) await this.ctx.wait(50);
  }
  private yourTurn(ply: number): Promise<void> {
    return this.until(() => this.match.phase.kind === "play" && this.match.phase.board.history.length >= ply);
  }

  /** He comes: the dark lifts on his real entrance, and it's your move, on a board with no pieces yet. */
  async begin(): Promise<void> {
    await this.loaded();
    this.crew = "bare";
    this.match.start();
    this.black = false;
    this.ctx.redraw();
    await this.yourTurn(0);
  }

  /** Your scripted move, and his answer: until it's your move again. */
  async move(): Promise<void> {
    const p = this.match.phase;
    if (p.kind !== "play") return;
    const ply = p.board.history.length;
    this.match.submit(this.match.scriptedMove);
    await this.yourTurn(ply + 2);
  }

  /** The move that brings Lights Out, up to the moment it would begin. */
  async holdLights(): Promise<void> {
    this.holding = true;
    this.match.submit(this.match.scriptedMove);
    await this.until(() => !!this.begins);
  }
  /** That Lights Out at its real speed, with nobody answering it: until it's your move again. */
  async playLights(): Promise<void> {
    this.begins?.();
    this.begins = null;
    await this.yourTurn(PLY.lights + 2);
  }

  /** The pawn pushed into the dark, where his own still is. */
  async tryDark(): Promise<void> {
    this.match.darkTry("e4e5");
    await this.ctx.wait(1600);
  }

  /** Straight to your turn `ply` half moves in, back or ahead: the same battle from its start, played there unseen. `missed`: his pieces not found in Lights Out. */
  async jump(ply: number, saved = false, missed = 0): Promise<void> {
    await this.loaded();
    if (this.left) return;
    this.match.dispose();
    this.slow = this.holding = false;
    this.begins = null;
    const m = this.fresh();
    this.match = m;
    this.black = false;
    // (Your clock reads what it did in a straight walk: it stood still on every move but the ones skipped past.)
    await m.skipTo(ply, { still: (at) => at < 6 || at === PLY.queen || at === PLY.lights || at >= PLY.late, saved, missed });
    // (Left meanwhile: it never starts.)
    if (this.left) return;
    // (The board opens as it stands, with no replay of the moves you didn't see.)
    const board = m.runner.boardOf("you");
    if (board) m.seen.set(seenKey(board), board.history.length);
    m.start();
    this.ctx.redraw();
    await this.yourTurn(ply);
  }

  /** The move that brings Lights Out, played again with each round waiting for you: until the first one asks. */
  async slowLights(): Promise<void> {
    this.slow = true;
    this.match.submit(this.match.scriptedMove);
    await this.asked(0);
  }
  private asked(round: number): Promise<void> {
    return this.until(() => {
      const p = this.match.phase;
      if (p.kind !== "boss" || !p.lights) return false;
      const b = lightsBeat(p.lights, this.match.settings.lateGraceMs, this.ctx.clock.now());
      const comes = b.tl.rounds[round]!.at - b.t;
      if (this.unseen && comes > 0) this.ctx.clock.skip(comes);
      return b.round === round && b.open;
    });
  }

  /** One of his pieces tapped in the dark; the round's last one waits for the next round, the test's last for your move. */
  async find(square: string): Promise<void> {
    this.match.lightsTap(square);
    const left = this.unfound();
    if (!left.length) return this.yourTurn(PLY.lights + 2);
    await this.asked(FIND.findIndex((r) => r.includes(left[0]!)));
  }
  private unfound(): string[] {
    const p = this.match.phase;
    const found = p.kind === "boss" && p.lights ? p.lights.mine.flatMap((r) => r.found) : [];
    return FIND.flat().filter((s) => !found.includes(s));
  }

  private scene(at: CrewAt | null): void {
    this.crew = at;
    this.ctx.redraw();
  }
  /** The champions land on the empty board. */
  async drop(): Promise<void> {
    this.scene("down");
    await this.ctx.wait(CREW_MS.down);
  }
  /** The light goes to the Turtle. */
  light(): void {
    this.scene("lit");
  }
  /** He's picked: he goes to his place, and the pieces come. */
  async pick(): Promise<void> {
    this.scene("picked");
    await this.ctx.wait(CREW_MS.picked);
    this.scene("in");
    await this.ctx.wait(CREW_MS.in);
    this.scene(null);
  }

  /** Your champion tapped: its real menu opens. */
  openMenu(): void {
    document.querySelector<HTMLElement>('.tut-stage [data-tut~="champion"] .gk-unit-btn')?.click();
  }
  /** "Play move" chosen: your champion's strong move, and his answer. */
  async playMove(): Promise<void> {
    document.querySelector<HTMLElement>('.tut-stage [data-tut~="cmd-move"]')?.click();
    await this.yourTurn(PLY.end);
  }
  /** Every dark square lit. */
  lightsOn(): void {
    this.match.demoLight();
    this.ctx.redraw();
  }
  /** The bad move, on purpose: your champion takes it back, by the game's own rule, and it's your move again. */
  async blunder(): Promise<void> {
    this.match.submit(SCRIPT.blunder!.move);
    await this.until(() => !!this.match.boss?.lastStand && this.match.phase.kind === "play");
  }
  /** Your winning move, and he's beaten. */
  async mate(): Promise<void> {
    this.match.submit(this.match.scriptedMove);
    await this.until(() => !!this.match.boss?.result);
  }

  /** The battle as a step leaves it, for a start later on. */
  async show(s: Scene): Promise<void> {
    if (s.ply < 0) return;
    if (s.ply === PLY.mate) {
      await this.jump(PLY.end, true);
      return this.mate();
    }
    this.crew = s.crew ?? null;
    this.landed = s.crew === "down";
    if (s.missed) return this.jump(PLY.lights + 3, false, FIND.flat().length);
    await this.jump(s.ply, s.saved);
    if (s.light) this.lightsOn();
    if (s.menu) this.openMenu();
    if (s.tried) await this.tryDark();
    if (s.held) await this.holdLights();
    if (s.found === undefined) return;
    // (Nobody sees his rounds come here, so none is waited for: it was 7 to 10 s of dark on a return, Dec 31.)
    this.unseen = true;
    await this.slowLights();
    for (const sq of FIND.flat().slice(0, s.found)) await this.find(sq);
    this.unseen = false;
  }
}

/** The pieces you tap in the slow Lights Out, round by round: his king; a rook and a bishop; a knight and two pawns. */
export const FIND: readonly (readonly string[])[] = [["d8"], ["a8", "c8"], ["b8", "f7", "h7"]];
/** Each round's pieces and seconds. */
export const ROUNDS = BOSS_POWERS.lightsOutRounds.map((r) => ({ pieces: r.pieces, seconds: r.ms / 1000 }));
