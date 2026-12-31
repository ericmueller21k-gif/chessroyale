import { championDeck, deckFor, type CardId } from "@chessroyale/chess/rush";
import { useInnerStep } from "../back-steps.ts";
import { lazyGroup } from "../lazy.tsx";
import type { Skill } from "./kept.ts";
import { CARDS, CHAMPS } from "./rules.ts";
import { fillUp, loadDeck } from "./champs/deck.ts";
import type { Champions } from "./runner.ts";

const group = lazyGroup(() => import("./Battle.tsx"));
const RushBattle = group.screen("RushBattle");
export const seedNow = (): number => Math.floor(Math.random() * 2 ** 31);

type Decks = [CardId[], CardId[]];
/** The next battle's decks, picked ahead so their heroes' pictures are here by PLAY. */
let coming: Decks | null = null;
/** A battle may be next: its code comes, and its pictures are made while the page is used (ready.ts). */
export function readyNext(deck: () => CardId[]): void {
  // (The computer keeps its deck while you change yours, or each change would bring more heroes.)
  const decks: Decks = (coming = CARDS ? [deck(), coming?.[1] ?? deckFor(seedNow())] : [[], []]);
  if (CHAMPS) tens = [fillUp(loadDeck()), tens?.[1] ?? championDeck(seedNow())];
  void group.preload().then((m) => coming === decks && m?.warm([...m.heroesIn(...decks), ...(tens ?? []).flat()]));
}
/** Rush is left: nothing more is made, and its heroes go. */
export function restNext(): void {
  coming = tens = null;
  group.loaded()?.rest();
}
function takeDecks(deck: () => CardId[]): Decks {
  const decks: Decks = coming ?? (CARDS ? [deck(), deckFor(seedNow())] : [[], []]);
  coming = null;
  return decks;
}

/** Your ten as the device keeps them, any gap filled, and a ready-made deck for the computer. */
let tens: Champions | null = null;
function takeTens(): Champions {
  const both: Champions = [fillUp(loadDeck()), tens?.[1] ?? championDeck(seedNow())];
  tens = null;
  return both;
}

/** The battle in its box (the frame's middle on a computer, the whole window on a phone), against a new deck each time. Back leaves it. */
export function BattlePlace({ deck, skill, onExit }: { deck: () => CardId[]; skill: Skill; onExit: () => void }) {
  useInnerStep(onExit);
  return (
    <div class="rk-battle-box">
      <RushBattle decks={() => takeDecks(deck)} champs={CHAMPS ? takeTens : undefined} skill={skill} onEnd={() => readyNext(deck)} onBack={onExit} />
    </div>
  );
}
