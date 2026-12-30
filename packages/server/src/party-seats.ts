/**
 * A party's seats in a public lobby are for its members' accounts (Squads and 50 v 50, Dec 30): `accounts`, theirs as the party first asked
 * (null: a member with none), kept beside its pass. No list: a party that asked before that day's deploy, seated by its pass for
 * that one search and lobby.
 */
export type SeatAccounts = readonly (string | null)[];
export const seatIsFor = (accounts: SeatAccounts | undefined, userId: string | undefined): boolean => !accounts || accounts.includes(userId ?? null);
