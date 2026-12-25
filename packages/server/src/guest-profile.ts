import { profile, type Profile, type Sql, type User } from "./accounts.ts";

/**
 * A guest's profile where sign-in is set up (Eric, Dec 14: "You don't need to worry about keeping guest shit on the books for anything";
 * docs/decisions/2026-12-14-guests-bosses-only.md): an empty account, answered by GET and POST /api/me and by signing out, with no
 * users row, no session and no database read. It's the profile every new account starts with, made by the same code (`profile`) over a
 * store that holds nothing and keeps nothing (NO_STORE), so its shape always matches what the app reads.
 */
export const GUEST_ID = "guest";

/** A store with nothing in it that keeps nothing: every read is empty, every write goes nowhere. */
const NO_STORE: Sql = {
  run: async () => undefined,
  first: async () => null,
  all: async () => [],
  batch: async () => undefined,
};

const GUEST_USER: User = { id: GUEST_ID, name: "Guest", icon: "♟", email: null, google_sub: null, pass_at: null, created_at: 0 };

/** The guest's profile (`leaves: false`: a guest has no ranked leave rules to show). */
export const guestProfile = (): Promise<Profile> => profile(NO_STORE, GUEST_USER, () => false, { leaves: false });
