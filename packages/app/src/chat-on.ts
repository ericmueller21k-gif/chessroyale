import { sayWhy } from "./said.ts";
import { t } from "./i18n/index.ts";
import { account, accountUnknown, onAccountChange, updateChatOn } from "./account.ts";

/**
 * Chat's opt-in (Eric, Nov 7: "Chat is OFF by default… Stored per account"): players' typed chat (the global chat in the computer's
 * right column) shows only once you've turned it on, after a one-time notice (components/ChatOptIn.tsx). A signed-in account keeps
 * it on the server (users.chat_on, PATCH /api/me {chatOn}); a guest's is kept on this device. The server refuses a post from an
 * account with it off. docs/decisions/2026-11-07-typed-chat-column.md.
 */

/** What the field says when this player can't type (MatchChat.typeLock): a guest reads, and chat's opt-in off is a tap away. */
export const TYPE_LOCK_TEXT = {
  get guest() {
    return t("chat.signIn");
  },
  // (A device answered too young: never an invitation to sign in or to change the age, Dec 3.)
  get young() {
    return t("chat.readOnly");
  },
  get off() {
    return t("chat.turnOnType");
  },
  get guestOff() {
    return t("chat.turnOnRead");
  },
};

const GUEST_KEY = "brc.chatOn";
/** This device has seen the notice and turned chat on once: later it turns on without asking again. */
const SEEN_KEY = "brc.chatNoticeSeen";

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Not important: it's asked again.
  }
}

/**
 * Whether chat is on: the account's (signed in), or this device's (a guest). Off by default. Null while your account is on its way, past
 * the splash's give-up too: not known yet, so nothing says "Chat is off" to a player who has it on (Dec 24).
 */
export function chatOn(): boolean | null {
  if (accountUnknown()) return null;
  const p = account().profile;
  if (p?.user.signedIn) return !!p.chatOn;
  return read(GUEST_KEY) === "1";
}

/** Whether turning chat on asks first (the notice shows once: not seen on this device, nor ever on for this account). */
export const chatNoticeDue = () => read(SEEN_KEY) !== "1" && !chatOn();

/**
 * The account's latest chat switch on its way to the server (it shows at once; the save follows). A message waits for it
 * (global-chat.ts): the server refuses a post from an account whose chat_on isn't saved yet ("Turn on chat first."), so a line sent
 * the moment chat was turned on was refused while the field showed it could go (Nov 18). Never rejects.
 */
let saving: Promise<void> = Promise.resolve();
export const chatOnSaved = (): Promise<void> => saving;

/** Turns chat on or off (the account's, or this device's for a guest). Turning it on marks the notice seen. */
export async function setChatOn(on: boolean): Promise<void> {
  if (on) write(SEEN_KEY, "1");
  if (account().profile?.user.signedIn) {
    // (Waited on from before the switch shows: showing it tells the account's listeners at once, and a match's chat waiting on this
    // then waits for this save, not the one before. Nov 25: it told the server before chat_on was saved, so typing stayed refused.)
    let done!: () => void;
    saving = new Promise<void>((r) => (done = r));
    try {
      await updateChatOn(on);
    } catch (e) {
      // (Not saved: the switch is back as it was, and says why.)
      sayWhy(e);
    } finally {
      done();
    }
  } else write(GUEST_KEY, on ? "1" : null);
  emit();
}

/** Hears chat turned on or off (here, or the account's answer changing it). */
export function onChatOn(fn: () => void): () => void {
  listeners.add(fn);
  const off = onAccountChange(fn);
  return () => {
    listeners.delete(fn);
    off();
  };
}
