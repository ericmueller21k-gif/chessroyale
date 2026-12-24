import { t } from "../i18n/index.ts";
import { FdButton, Logo } from "./FrontDoor.tsx";

/**
 * The trial-ended screen (Eric, Dec 14; trial.ts): the whole screen, over whatever was there (a boss battle too), with the sign-up and
 * sign-in buttons, each opening the landing's box at its view. A device the age gate marked too young can't sign up: the title and one
 * line, no buttons.
 */
export function TrialEnded({ young, onSignUp, onSignIn }: { young: boolean; onSignUp: () => void; onSignIn: () => void }) {
  return (
    <main class="trial-ended">
      <div class="trial-card">
        <Logo />
        <h1 class="trial-title">{t("signin.trialTitle")}</h1>
        {young ? (
          <p class="fd-sub">{t("signin.trialYoung")}</p>
        ) : (
          <>
            <p class="fd-sub">{t("signin.trialBody1")}</p>
            <p class="fd-sub">{t("signin.trialBody2")}</p>
            <FdButton primary onClick={onSignUp}>
              {t("common.signUp")}
            </FdButton>
            <FdButton onClick={onSignIn}>{t("common.signIn")}</FdButton>
          </>
        )}
      </div>
    </main>
  );
}
