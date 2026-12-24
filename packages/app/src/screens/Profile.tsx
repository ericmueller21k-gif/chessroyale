import { account, onAccountChange } from "../account.ts";
import { useRedrawOn } from "../hooks.ts";

/** The account state, kept in sync. (Profiles themselves: PlayerProfile.tsx.) */
export function useAccount() {
  useRedrawOn(onAccountChange);
  return account();
}
