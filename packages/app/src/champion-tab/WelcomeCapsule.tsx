/**
 * The Welcome Champion Capsule's card at the top of the shop's Champions tab (Eric, Dec 21; core champion-capsule.ts): locked with your
 * level's meter until WELCOME_GIFT.openLevel, then ready. A tap opens its window, which says the champion can never be traded and holds
 * Open (greyed while it's locked).
 */
import { useState } from "preact/hooks";
import { CAPSULE_TEXT, WELCOME_GIFT, levelOf, welcomeOpens } from "@chessroyale/core";
import { BackStep } from "../back-steps.ts";
import { CapsuleArt } from "../components/CapsuleArt.tsx";
import { NotTradeable, Padlock } from "../screens/Crates.tsx";
import { ShopPop } from "../screens/Shop.tsx";
import { play } from "../sound.ts";
import "./welcome-capsule.css";

/** `xp`: yours. `onOpen`: opens it; a refusal or a lost connection throws the line to show. */
export function WelcomeCapsule({ xp, onOpen }: { xp: number; onOpen: () => Promise<void> }) {
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = !welcomeOpens(xp);
  const close = () => (setAsked(false), setError(""));
  const open = async () => {
    setBusy(true);
    setError("");
    try {
      await onOpen();
      setAsked(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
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
      <button type="button" class={`ff-window capsule-card${locked ? " locked" : ""}`} data-capsule={locked ? "locked" : "ready"} onClick={() => (play("menuSelect"), setAsked(true))}>
        {art}
        <span class="capsule-words">
          <strong>{CAPSULE_TEXT.name}</strong>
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
          <h2 class="ff-title shop-pop-title">{CAPSULE_TEXT.name}</h2>
          <NotTradeable />
          <p>{CAPSULE_TEXT.inside}</p>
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
