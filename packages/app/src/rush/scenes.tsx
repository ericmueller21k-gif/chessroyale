import { RushBattle } from "./Battle.tsx";
import { championDeck } from "@chessroyale/chess/rush";
import { CARDS, PIECES, TO_WIN, deckFor } from "./rules.ts";
import type { Runner } from "./runner.ts";

/** Rush's scenes (scenes.ts): a battle to play, one mid-fight with 30 pieces that stands still, and the end. */

/** 30 pieces sent as a player would send them, then let walk. */
function crowd(run: Runner): void {
  const b = run.battle;
  for (let i = 0; i < 30; i++) {
    for (const side of [0, 1] as const) {
      if (i % 2 !== side) continue;
      b.sides[side].bar = 10_000;
      run.say({ side, do: "aim", file: (i * 5 + side * 2) % 8 });
      run.say({ side, do: "send", piece: PIECES[(i * 7) % PIECES.length]! });
    }
    for (let n = 0; n < 6; n++) run.stepOnce();
  }
  run.stepOnce();
  b.sides[0].points = 14;
  b.sides[1].points = 9;
  run.say({ side: 0, do: "aim", file: 4 });
  run.stepOnce();
}

/** Big Boy out, and both bars part full: one card gray for him, one for the champion bar, and three that light. */
function champions(run: Runner): void {
  const me = run.battle.sides[0];
  me.champs.cards = ["gingerbread", "bigboy", "hopper", "stranger", "pig"];
  me.bar = me.champs.bar = 8_000;
  run.say({ side: 0, do: "champ", slot: 1, champ: "bigboy" });
  run.stepOnce();
  me.champs.cards[1] = "bigboy";
  me.champs.bar = 5_400;
  me.bar = 7_100;
  for (let i = 0; i < 30; i++) run.stepOnce();
  me.champs.bar = 5_400;
  me.bar = 7_100;
}

export function BattleScene({ is, champs = false }: { is: "live" | "battle" | "end"; champs?: boolean }) {
  return (
    <RushBattle
      decks={() => (CARDS ? [deckFor(1), deckFor(2)] : [[], []])}
      champs={champs ? () => [championDeck(0), championDeck(1)] : undefined}
      skill="normal"
      onBack={() => {}}
      still={
        is === "live"
          ? undefined
          : (run) => {
              crowd(run);
              if (champs) champions(run);
              if (is === "end") ((run.battle.sides[0].points = TO_WIN), (run.battle.over = { winner: 0, why: "points" }));
            }
      }
    />
  );
}
