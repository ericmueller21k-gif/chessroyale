import { useState } from "preact/hooks";
import { SIGN_UP_LINES as L } from "@chessroyale/core";
import { account, pickName, signOut } from "../account.ts";
import { Logo } from "../components/FrontDoor.tsx";

/**
 * "Pick your username" (Eric, Dec 24): the one step a new account made with Google or an emailed code has before it goes in, and one whose
 * name a moderator reset, or that sets its first password and shares its name (the password's card is there again after). One field and Play. It isn't the account's one name change (server names.ts).
 */
export function PickName() {
  const [name, setName] = useState("");
  const [bad, setBad] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    if (!name.trim()) return setBad(L.noName);
    setBusy(true);
    setBad(null);
    try {
      await pickName(name.trim());
      try {
        localStorage.setItem("brc.name", name.trim());
      } catch {
        // Not important.
      }
    } catch (e) {
      setBad((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main class="trial-ended">
      <form
        class="trial-card pick-name"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Logo />
        <h1 class="trial-title">{L.pickTitle}</h1>
        <input
          class="signin-field"
          type="text"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellcheck={false}
          maxLength={16}
          placeholder={L.username}
          aria-label={L.username}
          aria-describedby="pick-line"
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
        {/* (What went wrong takes the line's place: nothing moves.) */}
        <p id="pick-line" class={`signin-line${bad ? " bad" : ""}`} role="status">
          {bad ?? (account().passwording ? L.pickFirst : L.pickNote)}
        </p>
        <button type="submit" class="btn btn-primary" disabled={busy}>
          Play
        </button>
        <button type="button" class="link-btn signin-other" disabled={busy} onClick={() => void signOut()}>
          Sign out
        </button>
      </form>
    </main>
  );
}
