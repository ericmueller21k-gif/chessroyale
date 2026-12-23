import { Coin } from "./Coin.tsx";
import { chance, type OddsGem, type OddsRow } from "./buy-odds.ts";
import "./buy-odds.css";

/** A buy's odds (buy-odds.ts): a row of gems, one a rarity, each with its chance and name, then the small rows. */
export const BuyOdds = ({ gems, rows }: { gems: readonly OddsGem[]; rows: readonly OddsRow[] }) => (
  <div class="buy-odds">
    <ul class={`bo-gems${gems.length > 6 ? " many" : ""}`} aria-label="Odds">
      {gems.map((g) => (
        <li key={g.name}>
          <i aria-hidden="true" style={{ background: g.color2 ? `linear-gradient(135deg, ${g.color} 50%, ${g.color2} 50%)` : g.color }} />
          <b>{chance(g.chance)}</b>
          <span>{g.name}</span>
        </li>
      ))}
    </ul>
    <BuyOddsRows rows={rows} />
  </div>
);

/** The small rows alone (the Forge has its own list of tiers). */
export const BuyOddsRows = ({ rows }: { rows: readonly OddsRow[] }) => (
  <dl class="bo-rows">
    {rows.map((r) => (
      <div key={r.name}>
        <dt>{r.name}</dt>
        <dd>
          {r.coins && <Coin size={13} />} {r.value}
          {r.dollars && <small>{r.dollars}</small>}
        </dd>
      </div>
    ))}
  </dl>
);
