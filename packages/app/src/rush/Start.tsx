import { useState } from "preact/hooks";
import type { CardId } from "@chessroyale/chess/rush";
import { BackButton } from "../components/FrontDoor.tsx";
import { BattlePlace, warmBattle } from "./battle-place.tsx";
import { buildDeck, deckFor, DECK_SIZE } from "./cards-source.ts";
import { DeckView } from "./Deck.tsx";
import { RushMark } from "./HomeCard.tsx";
import { keep, loadKept, SKILLS, type Kept } from "./kept.ts";
import { PacksView } from "./Packs.tsx";
import "./cards.css";

/**
 * Rush's way in (/rush; docs/areas/rush.md): its start page, and the views it opens over itself, each a step of its own so Back is one
 * screen back. A prototype, in English only, for admins and the test switches (App.tsx).
 */
export type RushView = "start" | "packs" | "deck" | "battle";
const seedNow = () => Math.floor(Math.random() * 2 ** 31);

export function RushScreen({ onBack, view: first = "start", kept: given }: { onBack: () => void; /** The scenes': the view and the cards to show, with nothing kept. */ view?: RushView; kept?: Kept }) {
  const [view, setView] = useState<RushView>(first);
  const [kept, setKept] = useState<Kept>(() => given ?? loadKept());
  const [deck, setDeck] = useState<CardId[]>([]);
  const change = (k: Partial<Kept>) => {
    const next = { ...kept, ...k };
    setKept(next);
    if (!given) keep(next);
  };
  const start = () => setView("start");
  // (A deck with gaps is filled from your own cards; with no packs opened, it's a ready-made one.)
  const play = () => {
    setDeck(kept.cards.length ? buildDeck(kept.cards, seedNow(), kept.deck) : deckFor(seedNow()));
    setView("battle");
  };
  if (view === "battle") return <BattlePlace deck={deck} skill={kept.skill} onExit={start} />;
  if (view === "packs") return <PacksView onBack={start} onOpened={(cards) => change({ cards, deck: buildDeck(cards, seedNow()) })} onDeck={() => setView("deck")} />;
  if (view === "deck") return <DeckView kept={kept} onDeck={(d) => change({ deck: d })} onBack={start} />;
  const none = !kept.cards.length;
  return (
    <div class="fd-page rush-page rush-start">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>Rush</h1>
        <span class="fd-head-spacer" />
      </header>
      <div class="rush-hero">
        <RushMark size={120} />
        <p>Wind up your pieces and send them across the board. The first side to 21 points wins.</p>
      </div>
      <div class="fd-modes" role="radiogroup" aria-label="The computer's level">
        {SKILLS.map((s) => (
          <button type="button" key={s} role="radio" aria-checked={kept.skill === s} class={kept.skill === s ? "on" : ""} onClick={() => change({ skill: s })}>
            {{ easy: "Easy", normal: "Normal", hard: "Hard" }[s]}
          </button>
        ))}
      </div>
      <button type="button" class="fd-play" onPointerEnter={warmBattle} onClick={play}>
        PLAY
      </button>
      <div class="rush-two">
        <button type="button" class="rush-way" onClick={() => setView("packs")}>
          <strong>Open packs</strong>
          <span>10 packs of 5 cards</span>
        </button>
        <button type="button" class="rush-way" disabled={none} onClick={() => setView("deck")}>
          <strong>My deck</strong>
          <span>{none ? "Open packs first" : `${kept.deck.length} of ${DECK_SIZE} cards`}</span>
        </button>
      </div>
    </div>
  );
}
