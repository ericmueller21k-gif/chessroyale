import { BOSS_ROSTER } from "@chessroyale/core";
import { BossPortrait } from "../../components/BossPortrait.tsx";
import type { Champ } from "./roster.ts";
import "./champs.css";

/**
 * A champion's card. `tile`: his face, his cost and his name, in the battle's row and the deck's places. `whole`: his passive and his ult too,
 * in a sentence each: what a longer look shows (over the board on a phone, in the side box on a computer).
 */
export const champSaid = (c: Champ): string => `${c.name}, costs ${c.cost}. ${c.passive.name}: ${c.passive.text} ${c.ult.name}: ${c.ult.text}`;

export function ChampFace({ champ: c, shape }: { champ: Champ; shape: "tile" | "whole" }) {
  return (
    <span class={`cf cf-${shape}`} data-champ={c.id} role="img" aria-label={champSaid(c)}>
      <span class="cf-in" aria-hidden="true">
        <span class="cf-pic">
          <BossPortrait key={c.id} boss={BOSS_ROSTER.find((b) => b.id === c.id)!} label="" />
        </span>
        <span class="cf-cost">{c.cost}</span>
        {shape === "tile" ? (
          <span class="cf-name">{c.tile ?? c.name}</span>
        ) : (
          <span class="cf-words">
            <strong>{c.name}</strong>
            {[c.passive, c.ult].map((p, i) => (
              <span key={p.name} class={i ? "cf-ult" : "cf-passive"}>
                <b>{p.name}</b>
                {p.text}
              </span>
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
