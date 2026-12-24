import { t } from "../i18n/index.ts";
import { Coin } from "./Coin.tsx";
import { FitWords } from "./Fit.tsx";
import { chance, type OddsGem, type OddsRow } from "./buy-odds.ts";
import "./buy-odds.css";

/** A buy's odds (buy-odds.ts): a row of gems, one a rarity, each with its chance and name, then the small rows. `label`: whose odds they are. */
export const BuyOdds = ({ label, gems, rows }: { label?: string; gems: readonly OddsGem[]; rows: readonly OddsRow[] }) => (
  <div class="buy-odds">
    {label && <span class="bo-label">{label}</span>}
    <ul class={`bo-gems${gems.length > 6 ? " many" : gems.length > 5 ? " six" : ""}`} aria-label={label ?? t("crates.oddsLabel")}>
      {gems.map((g) => (
        <li key={g.name} data-en={g.en}>
          <i aria-hidden="true" style={{ background: g.color2 ? `linear-gradient(135deg, ${g.color} 50%, ${g.color2} 50%)` : g.color }} />
          <b>{chance(g.chance)}</b>
          {/* (Of a champion's twelve colors, one of two words takes two lines, "Stained Glass"; where that's one word, "Vitrail", it has the same room.) */}
          {gems.length > 6 && /\s/.test(g.name) ? <span class="two"><span>{g.name}</span></span> : <span class={gems.length > 6 && /\s/.test(g.en) ? "one" : undefined} data-en={g.en}><FitWords words={g.name} en={g.en} /></span>}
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
        </dd>
      </div>
    ))}
  </dl>
);
