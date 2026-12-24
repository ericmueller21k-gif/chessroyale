import { useEffect, useState } from "preact/hooks";
import { ACCOUNT_DATA_URL, account, deleteMyAccount, limitedGuest } from "../account.ts";
import { guestTap } from "../signup-prompt.ts";
import { count, loadPurchases } from "../payments.ts";
import { PurchasesSheet } from "../screens/Coins.tsx";

/**
 * Settings → ACCOUNT: download everything the game keeps about your account, or delete the account after a
 * confirmation that says what goes and what stays (the server's account-data.ts; the privacy policy says the same).
 */
export function AccountData() {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // (Payments PR 9, the design's section 2: deleting first offers the refundable coins back. Read as Settings opens, so the confirmation
  // has it from its first frame and nothing moves in it.)
  const [refundable, setRefundable] = useState(0);
  const [purchases, setPurchases] = useState(false);
  const signedIn = !!account().profile?.user.signedIn;
  useEffect(() => {
    if (!signedIn || purchases) return;
    let live = true;
    loadPurchases().then(
      (d) => live && setRefundable(d.refundable),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [signedIn, purchases]);
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteMyAccount();
    } catch {
      setError("Couldn't delete your account. Try again.");
      setBusy(false);
    }
  };
  // (A guest where sign-in is set up has no account and nothing kept, Dec 14: both rows greyed in place, each tap the sign-up prompt.)
  const guest = limitedGuest();
  return (
    <>
      <a
        class={`fd-row-link${guest ? " guest-locked" : ""}`}
        href={ACCOUNT_DATA_URL}
        download
        onClick={(e) => {
          if (guest) {
            e.preventDefault();
            guestTap();
          }
        }}
      >
        Download my data: everything we keep about your account&nbsp;›
      </a>
      {!confirming ? (
        <button type="button" class={`fd-row-link fd-row-danger${guest ? " guest-locked" : ""}`} onClick={() => guestTap() || setConfirming(true)}>
          Delete account ›
        </button>
      ) : (
        <div class="fd-panel fd-delete" role="group" aria-labelledby="fd-delete-title">
          <strong id="fd-delete-title">Delete your account?</strong>
          <p>
            Everything about you goes: your profile, name and icon, sign-in, items, coins, friends, reports and chat lines. You're
            signed out on every device within a minute, though a game already under way on another device plays to its end. This device's
            settings reset.
          </p>
          <p>
            Your match results stay, without your name, so the game's numbers stay right. If fair play has banned your account or
            is looking into it, its records stay, so a new account with the same email or Google account can't get around it.
          </p>
          {refundable > 0 && (
            <p class="fd-delete-refund">
              You can still refund {count(refundable)} coins you bought. Refund them before you delete your account, or they go with it.{" "}
              <button type="button" class="fd-link" onClick={() => setPurchases(true)}>
                Open Purchases
              </button>
            </p>
          )}
          <p>
            <strong>This can't be undone.</strong>
          </p>
          {error && (
            <p class="fd-delete-error" role="alert">
              {error}
            </p>
          )}
          <div class="fd-delete-actions">
            <button type="button" class="fd-btn danger" disabled={busy} onClick={() => void remove()}>
              Delete my account
            </button>
            <button type="button" class="fd-btn" disabled={busy} onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
        </div>
      )}
      {purchases && <PurchasesSheet onClose={() => setPurchases(false)} />}
    </>
  );
}
