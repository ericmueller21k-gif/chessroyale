import { START_FEN, applyMove } from "@chessroyale/chess";
import { createPortal } from "preact/compat";
import { BackStep } from "../../back-steps.ts";
import { Board } from "../../components/Board.tsx";
import { TimerBar } from "../../components/Countdown.tsx";
import { inARow, type TutorialPiece } from "../in-a-row.tsx";
import type { TutorialContext } from "../types.ts";

/**
 * The kit's own part, for its test (e2e/tutorial-kit.spec.ts) and as the shape to copy: one of everything a part can ask of the kit. Only
 * the admins' switch opens it (`/?tutorial=sample`); it's in no list.
 */
interface Demo {
  ctx: TutorialContext;
  fen: string;
  last: string | null;
  /** When the clock on the board started and runs out (the script's time). */
  clock: { startsAt: number; deadline: number } | null;
  zone: boolean;
  sheet: boolean;
}
const show = (d: Demo, to: Partial<Demo>) => {
  Object.assign(d, to);
  d.ctx.redraw();
};
const CLOCK_MS = 20_000;

const first: TutorialPiece<Demo> = {
  words: "sample",
  open: (ctx) => {
    // (Counted for the test: a part is left once, as its end card comes up.)
    const seen = globalThis as { tutorialLeft?: number };
    ctx.onLeave(() => {
      if ("tutorialLeaveBreaks" in globalThis) throw new Error("The tutorial sample's cleanup breaks, as asked");
    });
    ctx.onLeave(() => (seen.tutorialLeft = (seen.tutorialLeft ?? 0) + 1));
    return { ctx, fen: START_FEN, last: null, clock: null, zone: false, sheet: false };
  },
  steps: [
    { id: "board", say: { k: "tutorial.sample.board", vars: { squares: 64 } }, light: "board" },
    {
      id: "clock",
      before: (d) => {
        show(d, { clock: { startsAt: d.ctx.clock.now(), deadline: d.ctx.clock.now() + CLOCK_MS } });
        d.ctx.clock.hold();
      },
      say: "tutorial.sample.clock",
      light: "sample-words",
      after: (d) => d.ctx.clock.run(),
    },
    { id: "piece", say: "tutorial.sample.piece", only: "square:e2" },
    { id: "square", only: "square:e4", after: (d) => show(d, { fen: applyMove(d.fen, "e2e4"), last: "e2e4" }) },
    { id: "zone", before: (d) => show(d, { zone: true }), say: "tutorial.sample.zone", only: "vote-zone-one", after: (d) => show(d, { zone: false }) },
    { id: "sheet", before: (d) => show(d, { sheet: true }), say: "tutorial.sample.sheet", only: "sample-button", after: (d) => show(d, { sheet: false }) },
  ],
  // (`tutorialBreaks`, set by the test: a screen that throws.)
  View: ({ demo: d }) => ("tutorialBreaks" in globalThis ? broken() : sample(d)),
};

const broken = (): never => {
  throw new Error("The tutorial sample breaks, as asked");
};

const sample = (d: Demo) => (
  <div class="screen tut-placeholder">
    <div class="tut-placeholder-board" data-tut="board">
      <Board fen={d.fen} orientation="white" lastMove={d.last} interactive={false}>
        {d.clock && <TimerBar startsAt={d.clock.startsAt} deadline={d.clock.deadline} total={CLOCK_MS} quiet />}
        {d.zone && <div data-tut="vote-zone-one" style={{ position: "absolute", left: 0, top: "50%", width: "50%", height: "25%" }} />}
      </Board>
    </div>
    <p class="tut-placeholder-under" data-tut="sample-words">
      Under the board
    </p>
    {d.sheet &&
      createPortal(
        <div class="tut-sample-sheet" data-testid="sample-sheet">
          <BackStep onClose={() => show(d, { sheet: false })} />
          <button type="button" data-tut="sample-button" onClick={() => show(d, { sheet: false })}>
            Button
          </button>
        </div>,
        document.body,
      )}
  </div>
);

const second: TutorialPiece<TutorialContext> = {
  words: "sample",
  open: (ctx) => ctx,
  steps: [{ id: "second", say: "tutorial.sample.second", light: "second-board" }],
  View: () => (
    <div class="screen tut-placeholder">
      <div class="tut-placeholder-board" data-tut="second-board">
        <Board fen={START_FEN} orientation="black" interactive={false} />
      </div>
    </div>
  ),
};

export const part = inARow("sample", [first, second], { opening: ["tutorial.sample.hello"] });
