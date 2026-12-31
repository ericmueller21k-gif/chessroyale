import { UNIT, type CardDef, type CardType } from "@chessroyale/chess/rush";
import { tierInfo } from "@chessroyale/core";
import { CardPicture } from "./CardPicture.tsx";
import "./cards.css";

/**
 * A card's face, at any width: it fills the box it's put in, and everything on it is sized from its own width. `tall` (a playing card: the
 * packs on a computer), `row` (a wide one with its sentence readable on a phone: the packs there, and the card looked at in My deck) and
 * `mini` (the picture, the cost, the level and the name: the deck's tiles, a hand). Its edge is its rarity, in the crates' colors.
 */
export type CardShape = "tall" | "row" | "mini";
export const KIND: Record<CardType, string> = { action: "Action", passive: "Upgrade", hero: "Hero" };
/** What a card takes from the bar, 1 to 9 of its 10. */
export const costShown = (c: CardDef): number => Math.round(c.cost / UNIT);
/** A card in words, for a screen reader. */
export const cardSaid = (c: CardDef): string => `${c.name}. ${tierInfo(c.rarity).name} ${KIND[c.type].toLowerCase()}, costs ${costShown(c)}, level ${c.tier}. ${c.text}`;

export function CardFace({ card, shape }: { card: CardDef; shape: CardShape }) {
  const level = (
    <span class="rc-level" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <i key={n} class={n <= card.tier ? "on" : ""} />
      ))}
    </span>
  );
  return (
    <span class={`rc rc-${shape}`} data-card={card.id} data-rarity={card.rarity} style={{ "--rar": tierInfo(card.rarity).color, "--long": Math.max(6, ...card.name.split(" ").map((w) => w.length)) }} role="img" aria-label={cardSaid(card)}>
      <span class="rc-in" aria-hidden="true">
        <span class="rc-pic"><CardPicture key={card.id} card={card} /></span>
        <span class="rc-cost">{costShown(card)}</span>
        {shape !== "row" && level}
        <span class="rc-words">
          <strong class="rc-name">{card.name}</strong>
          {shape !== "mini" && (
            <>
              <span class="rc-text">{card.text}</span>
              <span class="rc-kind">
                {tierInfo(card.rarity).name} · {KIND[card.type]}
                {shape === "row" && ` · Level ${card.tier}`}
              </span>
            </>
          )}
        </span>
      </span>
    </span>
  );
}
