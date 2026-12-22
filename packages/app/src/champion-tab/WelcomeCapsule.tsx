/**
 * The Welcome Champion Capsule's card at the top of the shop's Champions tab (Eric, Dec 21; core champion-capsule.ts): locked with your
 * level's meter until WELCOME_GIFT.openLevel, then ready. A tap opens its window, which says the champion can never be traded and holds
 * Open (greyed while it's locked).
 */
import { useState } from "preact/hooks";
import { CAPSULE_TEXT, CHAMPION_LINES, WELCOME_GIFT, isChroma, levelOf, welcomeOpens, type ChromaId } from "@chessroyale/core";
import { openCapsule } from "../account.ts";
import { BackStep } from "../back-steps.ts";
import { loadOpening } from "../champion-shop/ChampionGot.tsx";
import { isChampion, type ChampionId } from "../characters/champion-voices.ts";
import { CapsuleArt } from "../components/CapsuleArt.tsx";
import { NotTradeable, Padlock } from "../screens/Crates.tsx";
import { ShopPop } from "../screens/Shop.tsx";
import { play } from "../sound.ts";
import { championRollAsked } from "../test-switches.ts";
import "./welcome-capsule.css";

export interface CapsuleGave {
  champion: ChampionId;
  chroma: ChromaId;
}

/** Its name on one row at every width: the pixel font follows the box (welcome-capsule.css). */
const LETTERS = { "--letters": CAPSULE_TEXT.name.length };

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
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
    setBusy(false);
  };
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
          <strong style={LETTERS}>{CAPSULE_TEXT.name}</strong>
          <span class="capsule-free">
            {CAPSULE_TEXT.free} <NotTradeable />
          </span>
          <span class="capsule-state">{locked ? <Level xp={xp} /> : <span class="ff-button small capsule-go">Open</span>}</span>
        </span>
      </button>
      {asked && (
        <ShopPop label={CAPSULE_TEXT.name} class="capsule-pop" onClose={close}>
          <BackStep onClose={close} />
          {art}
          <h2 class="ff-title shop-pop-title" style={LETTERS}>{CAPSULE_TEXT.name}</h2>
          <NotTradeable />
          <p>{CAPSULE_TEXT.inside}</p>
          <button type="button" class="ct-odds-open" onClick={onOdds}>
            Show odds
          </button>
          <p>{CAPSULE_TEXT.never}</p>
          <div class="capsule-state">{locked ? <Level xp={xp} /> : <p role="alert">{error}</p>}</div>
          <div class="locker-dialog-actions">
            <button type="button" class="ff-button small" disabled={locked || busy} onClick={() => void open()}>
              {busy ? "Opening…" : "Open"}
            </button>
            <button type="button" class="ff-button small" autoFocus onClick={close}>
              Close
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
      <span class="welcome-meter" role="progressbar" aria-label="Welcome Champion Capsule progress" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={level}>
        <span class="welcome-bar">
          <span class="welcome-bar-fill" style={{ width: `${Math.round((100 * level) / goal)}%` }} />
        </span>
        <span class="welcome-meter-text">
          Level {level}/{goal}
        </span>
      </span>
      <span class="capsule-line">{CAPSULE_TEXT.locked}</span>
    </>
  );
}
