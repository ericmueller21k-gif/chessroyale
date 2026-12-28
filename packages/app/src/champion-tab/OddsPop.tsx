import { championOdds } from "@chessroyale/core";
import { championsOwned } from "../account.ts";
import { BackStep } from "../back-steps.ts";
import { CHAMPION_VOICES, isChampion } from "../characters/champion-voices.ts";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import { chance } from "../components/buy-odds.ts";
import { colorWord } from "../i18n/shop-parts.tsx";
import { ShopPop } from "../screens/Shop.tsx";
import "./odds-pop.css";

/** The odds of a random champion from `roll`, those you have left out: the Champions tab's, the Welcome Champion Capsule's and the Welcome Chest's. */
export function OddsPop({ roll, onClose }: { roll: readonly string[]; onClose: () => void }) {
  const odds = championOdds(championsOwned(), roll);
  const list = (title: string, rows: readonly { name: string; chance: number }[]) => (
    <section>
      <h3>{title}</h3>
      <dl>
        {rows.map((r) => (
          <div key={r.name}>
            <dt>{r.name}</dt>
            <dd>{chance(r.chance)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
  return (
    <ShopPop label={t("champions.odds")} class="ct-odds" onClose={onClose}>
      <BackStep onClose={onClose} />
      <h2 class="ff-title shop-pop-title">{t("champions.odds")}</h2>
      <div class="ct-odds-lists">
        {list(t("champions.title"), odds.champions.map((c) => ({ name: isChampion(c.id) ? CHAMPION_VOICES[c.id].title : c.id, chance: c.chance })))}
        {list(t("champions.colors"), odds.chromas.map((c) => ({ name: colorWord(c.id), chance: c.chance })))}
      </div>
      <p>{t("champions.again")}</p>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" autoFocus onClick={onClose}>
          <Fit k="common.ok" />
        </button>
      </div>
    </ShopPop>
  );
}
