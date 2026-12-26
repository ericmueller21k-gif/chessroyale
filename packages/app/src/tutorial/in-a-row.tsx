import { leaveAll } from "./leave.ts";
import type { TutorialId } from "./open.ts";
import type { Step, TutorialContext, TutorialPart } from "./types.ts";

/** One of the pieces a part is made of: its own steps, demo and View. Its lines are in its own folder's words files (`words`). */
export type TutorialPiece<D> = Pick<TutorialPart<D>, "load" | "open" | "steps" | "View"> & {
  /** Its folder in `tutorial/`, for its lines: `tutorial.<words>.<name>`. */
  words: string;
};

interface Row {
  at: number;
  /** Each piece's demo, opened as its turn comes. */
  demos: unknown[];
  turn(i: number): void;
}

/**
 * A part made of pieces played one after the other (the boss part: the walk through the town, then the battle). The next piece opens in the
 * skip-ahead's dark, once the one before is closed (its `onLeave`), so the two are never on the screen or running together.
 */
export function inARow(id: TutorialId, pieces: readonly TutorialPiece<any>[], more: Pick<TutorialPart<unknown>, "opening" | "keepPawn" | "asInTown"> = {}): TutorialPart<Row> {
  return {
    ...more,
    id,
    words: pieces.map((p) => p.words),
    load: () => Promise.all(pieces.map((p) => p.load?.())),
    open(ctx) {
      const closing: (() => void)[] = [];
      const close = () => leaveAll(closing);
      const row: Row = {
        at: -1,
        demos: [],
        turn(i) {
          if (row.at === i) return;
          close();
          // (What the piece before still waited for never comes.)
          const own: TutorialContext = {
            ...ctx,
            wait: (ms) => ctx.wait(ms).then(() => (row.at === i ? undefined : new Promise<void>(() => undefined))),
            redraw: () => void (row.at === i && ctx.redraw()),
            onLeave: (fn) => void (row.at === i ? closing.push(fn) : fn()),
          };
          row.at = i;
          if (i > 0) ctx.clock.run();
          row.demos[i] = pieces[i]!.open(own);
          ctx.redraw();
        },
      };
      ctx.onLeave(close);
      row.turn(0);
      return row;
    },
    steps: pieces.flatMap((p, i) =>
      p.steps.map((s: Step<unknown>, n): Step<Row> => {
        const { before, after, vars, when } = s;
        const first = i > 0 && n === 0;
        return {
          ...s,
          when: when && ((r) => when(r.demos[i])),
          vars: vars && ((r) => vars(r.demos[i])),
          skipAhead: s.skipAhead || first,
          ...(first ? { anew: true } : {}),
          before: (r) => {
            if (first) r.turn(i);
            return before?.(r.demos[i]);
          },
          after: after && ((r) => after(r.demos[i])),
        };
      }),
    ),
    View: ({ demo }) => {
      const Piece = pieces[demo.at]!.View;
      return <Piece key={demo.at} demo={demo.demos[demo.at]} />;
    },
  };
}
