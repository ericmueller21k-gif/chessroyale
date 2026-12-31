import { RushBattle } from "./Battle.tsx";
import { deckFor } from "./rules.ts";
import type { Runner } from "./runner.ts";
import { PIECES } from "./words.ts";

/** Rush's scenes (scenes.ts): a battle to play, one mid-fight with 30 pieces that stands still, and the end. */
const decks = (): ReturnType<Parameters<typeof RushBattle>[0]["decks"]> => [deckFor(1), deckFor(2)];

/** 30 pieces sent as a player would send them, then let walk. */
function crowd(run: Runner): void {
  const b = run.battle;
  for (let i = 0; i < 30; i++) {
    for (const side of [0, 1] as const) {
      if (i % 2 !== side) continue;
      b.sides[side].bar = 9_000;
      run.say({ side, do: "aim", file: (i * 5 + side * 2) % 8 });
      run.say({ side, do: "wind", piece: PIECES[(i * 7) % PIECES.length]! });
    }
    for (let n = 0; n < 6; n++) run.stepOnce();
    run.say({ side: (i % 2) as 0 | 1, do: "send" });
  }
  run.stepOnce();
  b.sides[0].points = 14;
  b.sides[1].points = 9;
  run.say({ side: 0, do: "aim", file: 4 });
  run.stepOnce();
}

export function RushScene({ is }: { is: "live" | "battle" | "end" }) {
  return (
    <RushBattle
      decks={decks}
      skill="normal"
      onBack={() => {}}
      still={
        is === "live"
          ? undefined
          : (run) => {
              crowd(run);
              if (is === "end") ((run.battle.sides[0].points = 21), (run.battle.over = { winner: 0, why: "points" }));
            }
      }
    />
  );
}
