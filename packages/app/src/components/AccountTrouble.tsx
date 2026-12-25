import { t, type Key } from "../i18n/index.ts";
import { useState } from "preact/hooks";
import { FdButton } from "./FrontDoor.tsx";
import { retryAccount, type AccountFailure } from "../account.ts";
import { signInToSite } from "../site-gate.ts";

/** Why your account didn't load, in plain words (account.ts's `failed`). */
export const ACCOUNT_TROUBLE: Record<AccountFailure, Key> = {
  gate: "notices.signedOutSite",
  offline: "notices.offline",
  server: "notices.accountFailed",
};
/** The friends page's (Dec 21): the same lines, but for what the server couldn't load. */
export const FRIENDS_TROUBLE: Record<AccountFailure, Key> = { ...ACCOUNT_TROUBLE, server: "notices.friendsFailed" };
/** Any other page's (Dec 24): the Events pages, a player's profile. */
export const PAGE_TROUBLE: Record<AccountFailure, Key> = { ...ACCOUNT_TROUBLE, server: "notices.pageFailed" };

/**
 * Your account didn't load (Profile, and Settings' ACCOUNT): why, and Try again; signed out of the site's gate, "Sign in again" first
 * (Nov 20: Profile sat on "Loading…" for good and nothing said why). `onRetry`: what Try again loads (the account's load by default);
 * `lines`: what it says (the account's by default).
 */
export function AccountTrouble({ failed, onRetry = retryAccount, lines = ACCOUNT_TROUBLE }: { failed: AccountFailure; onRetry?: () => Promise<unknown>; lines?: Record<AccountFailure, Key> }) {
  const [trying, setTrying] = useState(false);
  const retry = () => {
    setTrying(true);
    void onRetry().finally(() => setTrying(false));
  };
  return (
    <div class="fd-account-trouble" role="alert">
      <p class="fd-sub">{t(lines[failed])}</p>
      <div class="fd-card-actions">
        {failed === "gate" && (
          <FdButton primary class="small" onClick={signInToSite}>
            {t("notices.signInAgain")}
          </FdButton>
        )}
        <FdButton primary={failed !== "gate"} class="small" disabled={trying} onClick={retry}>
          {t(trying ? "notices.trying" : "common.tryAgainButton")}
        </FdButton>
      </div>
    </div>
  );
}
