import { useState } from "preact/hooks";
import type { CardDef, CardId } from "@chessroyale/chess/rush";
import { useInnerStep } from "../back-steps.ts";
import { BackButton } from "../components/FrontDoor.tsx";
import { playOnTap } from "../sound.ts";
import { CardFace, cardSaid } from "./CardFace.tsx";
import { buildDeck, cardDef, DECK_SIZE } from "./cards-source.ts";
import { copiesOf, mayAdd, type Kept } from "./kept.ts";

const byCost = (a: CardDef, b: CardDef) => a.tier - b.tier || a.cost - b.cost || a.name.localeCompare(b.name);
const sorted = (ids: readonly CardId[]): CardDef[] => ids.map((id) => cardDef(id)!).sort(byCost);

/**
 * My deck: its 20 places on top (a tap takes the card out), the cards you have under them (a tap adds one), and between them the card you
 * last touched, whole. The places and the boxes never move; only the cards you have scroll, in their own box.
 */
export function DeckView({ kept, onDeck, onBack }: { kept: Kept; onDeck: (deck: CardId[]) => void; onBack: () => void }) {
  useInnerStep(onBack);
  const { cards, deck } = kept;
  const have = sorted([...new Set(cards)]);
  const inDeck = sorted(deck);
  const [seen, setSeen] = useState<CardId | null>(null);
  const look = cardDef(seen ?? "") ?? inDeck[0] ?? have[0];
  const change = (id: CardId, to: CardId[] | null) => {
    setSeen(id);
    if (!to) return;
    playOnTap("select");
    onDeck(to);
  };
  const takeOut = (id: CardId) => {
    const at = deck.indexOf(id);
    change(id, deck.filter((_, i) => i !== at));
  };
  return (
    <div class="fd-page rush-page rush-deck">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>My deck</h1>
        <span class="rush-count" aria-live="polite">
          {deck.length} / {DECK_SIZE}
        </span>
      </header>
      <div class="rush-slots" role="group" aria-label="The cards in your deck. Tap one to take it out.">
        {Array.from({ length: DECK_SIZE }, (_, i) => {
          const c = inDeck[i];
          return c ? (
            <button type="button" key={i} class="rush-tile" aria-label={`Take out ${cardSaid(c)}`} onClick={() => takeOut(c.id)} onPointerEnter={(e) => e.pointerType === "mouse" && setSeen(c.id)}>
              <CardFace card={c} shape="mini" />
            </button>
          ) : (
            <span key={i} class="rush-tile rush-empty" />
          );
        })}
      </div>
      <div class="rush-look">{look && <CardFace card={look} shape="row" />}</div>
      <div class="rush-have" role="group" aria-label="Your cards. Tap one to add it to your deck.">
        {have.map((c) => {
          const [n, of] = [copiesOf(deck, c.id), copiesOf(cards, c.id)];
          const may = mayAdd(cards, deck, c.id);
          return (
            <button
              type="button"
              key={c.id}
              class={`rush-tile${may ? "" : " off"}`}
              aria-disabled={!may}
              aria-label={`Add ${cardSaid(c)} ${n} of ${of} in your deck.`}
              onClick={() => change(c.id, may ? [...deck, c.id] : null)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setSeen(c.id)}
            >
              <CardFace card={c} shape="mini" />
              <span class="rush-copies" aria-hidden="true">
                {n}/{of}
              </span>
            </button>
          );
        })}
      </div>
      <div class="rush-two rush-foot">
        <button type="button" class="btn btn-secondary" disabled={!deck.length} onClick={() => onDeck([])}>
          Empty it
        </button>
        <button type="button" class="btn btn-primary" onClick={() => onDeck(buildDeck(cards, Math.floor(Math.random() * 2 ** 31)))}>
          Build it for me
        </button>
      </div>
    </div>
  );
}
