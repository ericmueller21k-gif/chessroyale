import { TRIAL_ENDED } from "@chessroyale/core";
import { FdButton, Logo } from "./FrontDoor.tsx";

/**
 * The trial-ended screen (Eric, Dec 14; trial.ts): the whole screen, over whatever was there (a boss battle too), with the sign-up and
 * sign-in buttons, each opening the landing's box at its view.
 */
export function TrialEnded({ onSignUp, onSignIn }: { onSignUp: () => void; onSignIn: () => void }) {
  return (
    <main class="trial-ended">
      <div class="trial-card">
        <Logo />
        <h1 class="trial-title">{TRIAL_ENDED.title}</h1>
        {TRIAL_ENDED.body.map((line) => (
          <p key={line} class="fd-sub">
            {line}
          </p>
        ))}
        <FdButton primary onClick={onSignUp}>
          Sign up
        </FdButton>
        <FdButton onClick={onSignIn}>Sign in</FdButton>
      </div>
    </main>
  );
}
