/**
 * What a buy or the Welcome Champion Capsule gave, shown (docs/areas/shop.md, "Champions for coins"): the opening (champion-open/, its own chunk), with Use and Done. Buy
 * waits for that chunk before anything is paid (`loadOpening`). If the opening then fails as it draws, a plain window says which champion
 * you got.
 */
import { useErrorBoundary, useState } from "preact/hooks";
import { chanceOfColor, type ChromaId } from "@chessroyale/core";
import { championsOwned } from "../account.ts";
import { BackStep } from "../back-steps.ts";
import type { ChampionId } from "../characters/champion-voices.ts";
import { lazyGroup } from "../lazy.tsx";
import { captureError } from "../problems.ts";
import { ShopPop } from "../screens/Shop.tsx";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import { colorWord } from "../i18n/shop-parts.tsx";
import { named, wear } from "./wear.ts";

const opening = lazyGroup(() => import("../champion-open/ChampionOpen.tsx"), ["champions", "locker"]);
const ChampionOpen = opening.screen("ChampionOpen", null);
/**
 * Asks for the opening's chunk: whether it's here with its styles. (Its code loads without them when their file fails, and they aren't
 * asked for again until the page is loaded again: champion-open.css sets `--champion-open` once it's in.)
 */
export const loadOpening = async (): Promise<boolean> => !!(await opening.preload()) && getComputedStyle(document.documentElement).getPropertyValue("--champion-open") !== "";
/** Draws a champion ahead of his opening; answers either way (one that can't be drawn: his opening says who he is in a plain window). */
export const drawAhead = (champion: ChampionId, chroma: ChromaId): Promise<unknown> => opening.preload().then((m) => m?.drawChampion(champion, chroma)).catch(() => undefined);

/** `roll`: what it was drawn from, for his color's odds. `noTrade`: a free one (the Welcome Champion Capsule's), which says it can never be traded. `won`: a boss you beat, now your champion. */
export function ChampionGot({ champion, chroma, roll, noTrade, won, onDone }: { champion: ChampionId; chroma: ChromaId; roll: readonly string[]; noTrade?: true; won?: true; onDone: () => void }) {
  const [broken] = useErrorBoundary((error) => captureError("render", error));
  // (Worked out once, as it opens: the odds you had just before it.)
  const [odds] = useState(() => chanceOfColor({ champion, chroma }, championsOwned(), roll));
  const use = () => void wear({ champion, chroma, colors: "primary" }).catch(() => undefined);
  if (!broken && opening.loaded()) return <ChampionOpen champion={champion} chroma={chroma} odds={odds} noTrade={noTrade} won={won} onUse={use} onDone={onDone} />;
  return (
    <ShopPop label={t("champions.newOne")} onClose={onDone}>
      <BackStep onClose={onDone} />
      <h2 class="ff-title shop-pop-title">{t("champions.newOne")}</h2>
      <p class="shop-pop-say" role="status">
        {t("champions.got", { name: named(champion), color: colorWord(chroma) })}
        {noTrade && ` ${t("champions.capsuleNever")}`}
      </p>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" autoFocus onClick={() => (use(), onDone())}>
          <Fit k="champions.use" />
        </button>
        <button type="button" class="ff-button small" onClick={onDone}>
          <Fit k="common.done" />
        </button>
      </div>
    </ShopPop>
  );
}
