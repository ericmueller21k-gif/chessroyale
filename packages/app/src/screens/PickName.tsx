import { useRef, useState } from "preact/hooks";
import { t, told } from "../i18n/index.ts";
import { useKeyboardRoom } from "../keyboard-room.ts";
import { account, pickName, signOut } from "../account.ts";
import { Logo } from "../components/FrontDoor.tsx";
import { Fit } from "../components/Fit.tsx";
import { sayWhy } from "../said.ts";

/**
 * "Pick your username" (Eric, Dec 24): the one step a new account made with Google or an emailed code has before it goes in, and one whose
 * name a moderator reset, or that sets its first password and shares its name (the password's card is there again after). One field and Play. It isn't the account's one name change (server names.ts).
 */
export function PickName() {
  const [name, setName] = useState("");
  const [bad, setBad] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  useKeyboardRoom(box);
  const save = async () => {
    if (busy) return;
    if (!name.trim()) return setBad(t("signin.up.noName"));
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
      setBad(told("signin", (e as Error).message));
    } finally {
      setBusy(false);
    }
  };
  return (
    <main class="trial-ended">
      <form
        ref={box}
        class="trial-card pick-name"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Logo />
        <h1 class="trial-title">
          <Fit k="signin.up.pickTitle" />
        </h1>
        <input
          class="signin-field"
          type="text"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellcheck={false}
          maxLength={16}
          placeholder={t("signin.up.username")}
          aria-label={t("signin.up.username")}
          aria-describedby="pick-line"
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
        {/* (What went wrong takes the line's place: nothing moves.) */}
        <p id="pick-line" class={`signin-line${bad ? " bad" : ""}`} role="status">
          {bad ?? (account().passwording ? t("signin.up.pickFirst") : t("signin.up.pickNote"))}
        </p>
        <button type="submit" class="btn btn-primary" disabled={busy}>
          <Fit k="signin.up.play" />
        </button>
        <button type="button" class="link-btn signin-other" disabled={busy} onClick={() => (setBusy(true), void signOut().catch(sayWhy).finally(() => setBusy(false)))}>
          <Fit k="signin.signOut" />
        </button>
      </form>
    </main>
  );
}
