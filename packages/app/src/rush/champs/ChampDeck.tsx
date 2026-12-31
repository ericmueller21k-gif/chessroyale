import { useState } from "preact/hooks";
import { CHAMPIONS, championDef, type ChampionId } from "@chessroyale/chess/rush";
import { useInnerStep } from "../../back-steps.ts";
import { BackButton } from "../../components/FrontDoor.tsx";
import { playOnTap } from "../../sound.ts";
import { ChampFace, champSaid } from "./ChampFace.tsx";
import { DECK_SIZE, EMPTY, fillUp, filled, inDeck, putIn, takeOut, type Places } from "./deck.ts";
import "../cards.css";
import "./champs.css";

/**
 * Where you pick your ten champions: the ten places on top (a tap takes one out), the champion you last touched, whole, and all 22 under him
 * (a tap puts one in, the same one as often as you like). Everything is on one page and nothing on it moves or scrolls.
 */
export function ChampDeck({ deck, onDeck, onBack }: { deck: Places; onDeck: (deck: Places) => void; onBack: () => void }) {
  useInnerStep(onBack);
  const [seen, setSeen] = useState<ChampionId>(deck.find((id) => id !== null) ?? CHAMPIONS[0]!.id);
  const n = filled(deck);
  const change = (to: Places) => {
    if (to === deck) return;
    playOnTap("select");
    onDeck(to);
  };
  const look = (id: ChampionId) => (e: PointerEvent) => void (e.pointerType === "mouse" && setSeen(id));
  return (
    <div class="fd-page rk-page ck">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>Your champions</h1>
        <span class="rk-count" aria-live="polite">
          {n} / {DECK_SIZE}
        </span>
      </header>
      <div class="ck-places" role="group" aria-label="Your ten champions. Tap one to take him out.">
        {deck.map((id, i) => {
          const c = id === null ? null : championDef(id);
          return c ? (
            <button type="button" key={i} class="rk-tile" aria-label={`Take out ${champSaid(c)}`} onClick={() => (setSeen(c.id), change(takeOut(deck, i)))} onPointerEnter={look(c.id)}>
              <ChampFace champ={c} shape="tile" />
            </button>
          ) : (
            <span key={i} class="rk-tile rk-empty" />
          );
        })}
      </div>
      <p class="ck-how">Tap one of these ten to take it out.</p>
      <div class="ck-look">
        <ChampFace champ={championDef(seen)} shape="whole" />
      </div>
      <div class="ck-all" role="group" aria-label="All the champions. Tap one to put him in.">
        {CHAMPIONS.map((c) => {
          const has = inDeck(deck, c.id);
          return (
            <button type="button" key={c.id} class="rk-tile" aria-disabled={n >= DECK_SIZE} aria-label={`Put in ${champSaid(c)} ${has} in your deck.`} onClick={() => (setSeen(c.id), change(putIn(deck, c.id)))} onPointerEnter={look(c.id)}>
              <ChampFace champ={c} shape="tile" />
              {has > 0 && (
                <span class={has > 1 ? "ck-has" : "ck-has one"} aria-hidden="true">
                  {has > 1 && `×${has}`}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div class="rk-two rk-foot">
        <button type="button" class="btn btn-secondary" disabled={!n} onClick={() => change(EMPTY)}>
          Empty it
        </button>
        <button type="button" class="btn btn-primary" disabled={n >= DECK_SIZE} onClick={() => change(fillUp(deck))}>
          Fill the rest
        </button>
      </div>
    </div>
  );
}
