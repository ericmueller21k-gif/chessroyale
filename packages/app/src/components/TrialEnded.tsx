import { TRIAL_ENDED } from "@chessroyale/core";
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
        <h1 class="trial-title">{TRIAL_ENDED.title}</h1>
        {young ? (
          <p class="fd-sub">{TRIAL_ENDED.young}</p>
        ) : (
          <>
            {TRIAL_ENDED.body.map((line) => (
              <p key={line} class="fd-sub">
                {line}
              </p>
            ))}
            <FdButton primary onClick={onSignUp}>
              Sign up
            </FdButton>
            <FdButton onClick={onSignIn}>Sign in</FdButton>
          </>
        )}
      </div>
    </main>
  );
}
