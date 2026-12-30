/**
 * The Welcome Champion Capsule's card at the top of the shop's Champions tab (Eric, Dec 21; core champion-capsule.ts): locked with your
 * level's meter until WELCOME_GIFT.openLevel, then ready. A tap opens its window, which says the champion can never be traded and holds
 * Open (greyed while it's locked).
 */
import { pageLocation } from "../fit/page.ts";
import { useState } from "preact/hooks";
import { CAPSULE_TEXT, CHAMPION_LINES, WELCOME_GIFT, isChroma, levelOf, welcomeOpens, type ChromaId } from "@chessroyale/core";
import { openCapsule } from "../account.ts";
import { BackStep } from "../back-steps.ts";
import { loadOpening } from "../champion-shop/ChampionGot.tsx";
import { isChampion, type ChampionId } from "../characters/champion-voices.ts";
import { CapsuleArt } from "../components/CapsuleArt.tsx";
import { NotTradeable, Padlock } from "../screens/Crates.tsx";
import { Go, ShopPop } from "../screens/Shop.tsx";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import { wordsOf } from "../i18n/shop-parts.tsx";
import { play } from "../sound.ts";
import { championRollAsked } from "../test-switches.ts";
import "./welcome-capsule.css";

export interface CapsuleGave {
  champion: ChampionId;
  chroma: ChromaId;
}

/** Its name on one row at every width: the pixel font follows the box (welcome-capsule.css). */
const letters = () => ({ "--letters": t("champions.capsule").length });

/**
 * `xp`: yours. `onOdds`: shows its odds, over its window. `onGave`: the server opened it, and the opening is ready to play. (Opened before
 * and not watched to its end, it's still here, and Open answers the same champion.)
 */
export function WelcomeCapsule({ xp, onOdds, onGave }: { xp: number; onOdds: () => void; onGave: (got: CapsuleGave) => void }) {
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = !welcomeOpens(xp);
  const close = () => (setAsked(false), setError(""));
  const open = async () => {
    setBusy(true);
    setError("");
    try {
      // (The opening's file first, as a buy waits for it: a connection that can't bring it leaves the capsule closed.)
      if (!(await loadOpening())) throw new Error(CAPSULE_TEXT.noOpening);
      const { champion, chroma } = await openCapsule(championRollAsked() ?? undefined);
      // (Newer than this open page, either one: nothing here can draw it.)
      if (!isChampion(champion) || !isChroma(chroma)) throw new Error(CHAMPION_LINES.reload);
      return onGave({ champion, chroma });
    } catch (e) {
      setError(wordsOf(e));
    }
    setBusy(false);
  };
  // (Newer than this page, or than the server that answered: Open is Reload.)
  const reload = error === t("champions.reload") || error === t("champions.capsuleReload");
  const art = (
    <span class="capsule-pic">
      <CapsuleArt />
      {locked && (
        <span class="welcome-lock">
          <Padlock />
        </span>
      )}
    </span>
  );
  return (
    <>
      <button type="button" class={`ff-window capsule-card${locked ? " locked" : ""}`} data-capsule={locked ? "locked" : "ready"} onClick={() => (play("menuSelect"), setAsked(true), locked || void loadOpening())}>
        {art}
        <span class="capsule-words">
          <strong style={letters()}>{t("champions.capsule")}</strong>
          <span class="capsule-free">
            {t("champions.capsuleFree")} <NotTradeable />
          </span>
          <span class="capsule-state">{locked ? <Level xp={xp} /> : <span class="ff-button small capsule-go"><Fit k="champions.open" /></span>}</span>
        </span>
      </button>
      {asked && (
        <ShopPop label={t("champions.capsule")} class="capsule-pop" onClose={close}>
          <BackStep onClose={close} />
          {art}
          <h2 class="ff-title shop-pop-title" style={letters()}>{t("champions.capsule")}</h2>
          <NotTradeable />
          <p>{t("champions.capsuleInside")}</p>
          <button type="button" class="ct-odds-open" onClick={onOdds}>
            {t("champions.showOdds")}
          </button>
          <p>{t("champions.capsuleNever")}</p>
          <div class="capsule-state">{locked ? <Level xp={xp} /> : <p role="alert">{error}</p>}</div>
          <div class="locker-dialog-actions">
            <button type="button" class="ff-button small" disabled={locked || busy} onClick={() => (reload ? pageLocation().reload() : void open())}>
              <Go />
              <Fit k={busy ? "champions.opening" : reload ? "notices.reload" : "champions.open"} />
            </button>
            <button type="button" class="ff-button small" autoFocus onClick={close}>
              <Go />
              <Fit k="common.close" />
            </button>
          </div>
        </ShopPop>
      )}
    </>
  );
}

/** Your level toward the one it opens at, as the Welcome Crate's row has it. */
function Level({ xp }: { xp: number }) {
  const goal = WELCOME_GIFT.openLevel;
  const level = Math.min(levelOf(xp), goal);
  return (
    <>
      <span class="welcome-meter" role="progressbar" aria-label={t("champions.capsuleProgress")} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={level}>
        <span class="welcome-bar">
          <span class="welcome-bar-fill" style={{ width: `${Math.round((100 * level) / goal)}%` }} />
        </span>
        <span class="welcome-meter-text">
          {t("champions.level", { level, goal })}
        </span>
      </span>
      <span class="capsule-line">{t("champions.locked", { level: goal })}</span>
    </>
  );
}
