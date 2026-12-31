import { useEffect, useState } from "preact/hooks";
import { buildDeck, DECK, deckFor } from "@chessroyale/chess/rush";
import { BackButton } from "../components/FrontDoor.tsx";
import { BattlePlace, readyNext, restNext, seedNow } from "./battle-place.tsx";
import { fillDeck } from "./cards.ts";
import { DeckView } from "./Deck.tsx";
import { Pic } from "../home-art/Pic.tsx";
import { RUSH_CARD } from "./figures/home-card.ts";
import { rushOpened } from "./HomeCard.tsx";
import { keep, loadKept, SKILLS, type Kept } from "./kept.ts";
import { PacksView } from "./Packs.tsx";
import { PiecesView } from "./Pieces.tsx";
import { CARDS, CHAMPS, TO_WIN } from "./rules.ts";
import { ChampDeck } from "./champs/ChampDeck.tsx";
import { DECK_SIZE, filled, keepDeck, loadDeck, type Places } from "./champs/deck.ts";
import "./cards.css";

/**
 * Rush's way in (/rush; docs/areas/rush.md): its start page, and the views it opens over itself, each a step of its own so Back is one
 * screen back. A prototype, in English only, for admins and the test switches (App.tsx).
 */
export type RushView = "start" | "pieces" | "champs" | "packs" | "deck" | "battle";

export function RushScreen({ onBack, view: first = "start", kept: given }: { onBack: () => void; /** The scenes': the view and the cards to show, with nothing kept. */ view?: RushView; kept?: Kept }) {
  const [view, setView] = useState<RushView>(first);
  const [kept, setKept] = useState<Kept>(() => given ?? loadKept());
  const [ten, setTen] = useState<Places>(loadDeck);
  const change = (k: Partial<Kept>) => {
    const next = { ...kept, ...k };
    setKept(next);
    if (!given) keep(next);
  };
  const start = () => setView("start");
  // (A deck with gaps is filled from your own cards; with no packs opened, it's a ready-made one.)
  const deck = () => (kept.cards.length ? fillDeck(seedNow(), kept.cards, kept.deck) : deckFor(seedNow()));
  useEffect(() => {
    if (!given && view !== "battle") readyNext(deck);
  }, [view, kept]);
  useEffect(() => {
    if (!given) rushOpened();
    return restNext;
  }, []);
  if (view === "battle") return <BattlePlace deck={deck} skill={kept.skill} onExit={start} />;
  if (view === "pieces") return <PiecesView onBack={start} />;
  if (view === "packs") return <PacksView onBack={start} onOpened={(cards) => change({ cards, deck: buildDeck(seedNow(), cards) })} onDeck={() => setView("deck")} />;
  if (view === "deck") return <DeckView kept={kept} onDeck={(d) => change({ deck: d })} onBack={start} />;
  if (view === "champs") return <ChampDeck deck={ten} onDeck={(d) => (setTen(d), keepDeck(d))} onBack={start} />;
  const none = !kept.cards.length;
  return (
    <div class="fd-page rk-page rk-start">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>Rush</h1>
        <span class="fd-head-spacer" />
      </header>
      <div class="rk-hero">
        <Pic ch={RUSH_CARD} scale={4} />
        <p>Tap your wind-up pieces to send them across the board. The first side to {TO_WIN} points wins.</p>
      </div>
      <div class="fd-modes" role="radiogroup" aria-label="The computer's level">
        {SKILLS.map((s) => (
          <button type="button" key={s} role="radio" aria-checked={kept.skill === s} class={kept.skill === s ? "on" : ""} onClick={() => change({ skill: s })}>
            {{ easy: "Easy", normal: "Normal", hard: "Hard" }[s]}
          </button>
        ))}
      </div>
      <button type="button" class="fd-play" onClick={() => setView("battle")}>
        PLAY
      </button>
      <button type="button" class="rk-way" onClick={() => setView("pieces")}>
        <strong>Pieces</strong>
        <span>What each one does, and what stops it</span>
      </button>
      {CHAMPS && (
        <button type="button" class="rk-way" onClick={() => setView("champs")}>
          <strong>Your champions</strong>
          <span>
            {filled(ten)} of {DECK_SIZE} picked
          </span>
        </button>
      )}
      {CARDS && <div class="rk-two">
        <button type="button" class="rk-way" onClick={() => setView("packs")}>
          <strong>Open packs</strong>
          <span>10 packs of 5 cards</span>
        </button>
        <button type="button" class="rk-way" disabled={none} onClick={() => setView("deck")}>
          <strong>My deck</strong>
          <span>{none ? "Open packs first" : `${kept.deck.length} of ${DECK.size} cards`}</span>
        </button>
      </div>}
    </div>
  );
}
