import { t } from "../i18n/index.ts";
import { useLayoutEffect } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { FdButton } from "./FrontDoor.tsx";
import { closeSignUp, goSignUp, useSignUpPrompt } from "../signup-prompt.ts";

/**
 * The sign-up prompt (Eric, Dec 2; signup-prompt.ts): a card in the middle of the screen, over whatever is there. "Sign up" opens the
 * sign-in box at Sign up, "Have an account? Sign in" at Sign in; "Not now", ✕, Escape or a tap outside close it.
 */
export function SignUpPrompt() {
  const open = useSignUpPrompt();
  // (Escape as the card is drawn: a layout effect, never a paint later. LESSONS, "Escapes lost as a pop-up opened".)
  useLayoutEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && closeSignUp();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [open]);
  if (!open) return null;
  return (
    <div class="fd-sheet-scrim su-scrim" onClick={(e) => e.target === e.currentTarget && closeSignUp()}>
      {/* (Over any screen and not part of one: the back gesture closes it, and the page under it stays.) */}
      <BackStep onClose={closeSignUp} />
      <div class="fd-sheet su-card" role="dialog" aria-modal="true" aria-labelledby="su-title" aria-describedby="su-body">
        <button type="button" class="fd-icon-btn su-close" aria-label={t("common.close")} onClick={closeSignUp}>
          ✕
        </button>
        <h2 id="su-title" class="su-title">
          {t("signin.promptTitle")}
        </h2>
        <p id="su-body" class="fd-sub su-body">
          {t("signin.promptBody")}
        </p>
        <FdButton
          primary
          onClick={() => {
            closeSignUp();
            goSignUp();
          }}
        >
          {t("common.signUp")}
        </FdButton>
        <FdButton onClick={closeSignUp}>{t("common.notNow")}</FdButton>
        <p class="fd-sub su-have">
          {t("signin.haveAccount")}{" "}
          <button
            type="button"
            class="fd-link"
            onClick={() => {
              closeSignUp();
              goSignUp(false);
            }}
          >
            {t("common.signIn")}
          </button>
        </p>
      </div>
    </div>
  );
}
