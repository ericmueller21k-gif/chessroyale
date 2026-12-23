import { SQUADS_LOBBY } from "@chessroyale/core";
import type { TutorialContext } from "../types.ts";
import { dutyFreeMs, dutyOf } from "../../squads-view.ts";
import { DemoSquads } from "./client.ts";
import { YOU, type DemoServer } from "./server.ts";

/** The Squads tutorial's match, as its steps play it: the stand-in lobby on the part's clock, which runs only while something moves. */
export class SquadsDemo {
  readonly client: DemoSquads;
  readonly stage: DemoServer;

  constructor(readonly ctx: TutorialContext) {
    ctx.clock.hold();
    this.client = new DemoSquads(() => ctx.clock.now());
    this.stage = this.client.stage;
    ctx.onLeave(this.client.subscribe(ctx.redraw));
    ctx.onLeave(() => this.client.dispose());
  }

  /** Your match now. */
  private get key(): string {
    return this.stage.live!.m.key;
  }

  /** The match runs for `ms`, then stands still again. (Going ahead to a step, the wait is over at once: the clock still moves on.) */
  async play(ms: number): Promise<void> {
    const { clock } = this.ctx;
    const end = clock.now() + ms;
    clock.run();
    await this.ctx.wait(ms);
    clock.hold();
    if (clock.now() < end) clock.skip(end - clock.now());
  }

  /** One of the lobby's votes: your vote, then everyone else's, then its result. */
  async vote(index: number): Promise<void> {
    this.client.castVote(this.stage.voteOption(index));
    this.stage.othersVote(1500);
    await this.play(2400);
    this.stage.closeVote();
    await this.play(1200);
  }

  /** The next half begins. The moves you missed on your board play first, as they do in a match. */
  async half(): Promise<void> {
    this.stage.startHalf();
    await this.play(500 + this.replayMs());
  }

  /** How long the missed moves take on the board that asks for your move. */
  private replayMs(): number {
    const m = this.client.matches.get(this.key)!;
    const d = dutyOf(m, YOU);
    return d ? dutyFreeMs(m, d.duty) - m.delayMs : 0;
  }

  /** Ahead in the dark to a turn that asks for your move, its missed moves already shown. */
  ahead(turn: number, half: "w" | "b"): void {
    this.client.skipTo((s) => s.playTo(turn, half));
    this.ctx.clock.skip(500 + this.replayMs());
    this.ctx.redraw();
  }

  /** You make the lit move, and the screen goes on to your next board. */
  async move(): Promise<void> {
    this.client.choose(this.key, this.stage.yourMove()!);
    await this.play(SQUADS_LOBBY.watching.jumpAfterMs + 400);
  }

  /** The half ends and its moves show, for `ms`. */
  async end(ms: number): Promise<void> {
    this.stage.endHalf();
    await this.play(ms);
  }

  /** You lock your pick in, then the half ends. */
  async lockIn(ms: number): Promise<void> {
    this.client.lock(this.key);
    await this.play(600);
    await this.end(ms);
  }
}
