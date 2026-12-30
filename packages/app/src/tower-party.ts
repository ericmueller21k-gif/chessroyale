import { PartyClient, createParty, currentParty, forgetParty, partyStatus } from "./squads.ts";
import type { TowerState, TowerStripInfo } from "./tower.ts";
import type { NetTowerFloorAt } from "@chessroyale/chess/squads";
import { showBanNotice } from "./components/FairPlay.tsx";
import { t } from "./i18n/index.ts";
import { fromServer } from "./i18n/server-line.ts";

/**
 * The Battle Tower's party on this device (Nov 20; docs/decisions/2026-11-20-tower-party.md): the clerk's Invite friends and Open party
 * make one (POST /api/tower/party), a friend's invite or the town's Join comes into one by its code, and its START begins a floor on
 * every member's copy of the climb (the server's: tower.ts). One at a time. Placed (the floor's match room made): the town walks
 * everyone in (town/Town.tsx, `onPartyFloor`), and the party's socket closes until the floor's over (`rejoin`, back in the tower).
 */

/** The floor its START began: its match room, your pass and seat into it. */
export interface PartyFloor {
  code: string;
  lobby: string;
  pass: string;
  seat: number;
}

let client: PartyClient | null = null;
let unsub: (() => void) | null = null;
const listeners = new Set<() => void>();
let floorHandler: ((f: PartyFloor) => void) | null = null;
/** A floor placed before anything was listening (the town still loading): handed over once something is. */
let floorWaiting: PartyFloor | null = null;

/** An Open party asked for before the party's welcome came (its room; null: the town's own): sent once it's in. */
let openWanted: string | null | undefined;
/** An admin's Add a bot pressed before the party's welcome came (Dec 4): how many, sent once it's in. */
let botsWanted = 0;
/** The clerk's list says a refusal on its own line (joinTowerPartyAnswer). */
let answering = false;
let overHandler: ((why: string) => void) | null = null;
/** Told once when the party is over for you and you didn't leave it (kicked, turned away, closed), as its card goes with it. */
export function onTowerPartyOver(fn: (why: string) => void): () => void {
  overHandler = fn;
  return () => {
    if (overHandler === fn) overHandler = null;
  };
}
const emit = () => {
  const p = towerParty();
  if (client?.over && !answering) {
    const why = client.over;
    client.over = null;
    overHandler?.(why);
  }
  if (openWanted !== undefined && p?.memberId && p.party) {
    p.open(openWanted ?? undefined);
    openWanted = undefined;
  }
  for (; botsWanted > 0 && p?.memberId && p.party; botsWanted--) p.bot(true);
  listeners.forEach((l) => l());
};

/** An admin's Add a bot (Dec 4), sent as soon as this device is in the party. */
export function addTowerBot() {
  const p = towerParty();
  if (!p) return;
  if (p.memberId && p.party) p.bot(true);
  else botsWanted++;
}

/** The leader's Open party (its line in the town's chat `room`), sent as soon as this device is in the party. */
export function openTowerParty(room?: string) {
  const p = towerParty();
  if (!p) return;
  if (p.memberId && p.party) p.open(room);
  else openWanted = room ?? null;
}

/** The party this page is in now (null: none, or it's closed). */
export function towerParty(): PartyClient | null {
  return client && !client.done ? client : null;
}

/** Any change: a party joined or left, or its state. */
export function onTowerParty(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Where a floor its START began goes (the town registers it). */
export function onPartyFloor(fn: (f: PartyFloor) => void): () => void {
  floorHandler = fn;
  if (floorWaiting) {
    const f = floorWaiting;
    floorWaiting = null;
    fn(f);
  }
  return () => {
    if (floorHandler === fn) floorHandler = null;
  };
}

function use(p: PartyClient | null) {
  unsub?.();
  openWanted = undefined;
  botsWanted = 0;
  if (client && client !== p && !client.done) client.close();
  client = p;
  unsub = p ? p.subscribe(emit) : null;
  emit();
}

/** Into the party `code` (a friend's invite, the town's Join, back after a floor). False: it has closed. `back`: never over one joined meanwhile. */
export async function joinTowerParty(code: string, back = false): Promise<boolean> {
  const up = code.toUpperCase();
  if (towerParty()?.code === up) return true;
  const open = await partyStatus(up, "tower");
  if (back && towerParty()) return true;
  if (open === false) {
    forgetParty(up, "tower");
    return false;
  }
  const p: PartyClient = new PartyClient(
    up,
    (lobby, pass, seat) => {
      // (A floor begun before you were in the party: no pass of yours, not your floor.)
      if (!pass) return;
      const f = { code: up, lobby, pass, seat };
      // (The party as its START placed it: its others walk in with you, and stand there after (its socket closes until the floor's over).)
      floorMates = matesOf(p);
      // (And the floor as the party began it, for a friend's climb: Dec 4, partyFloorInfo.)
      floorAt = p.party?.tower?.at ?? null;
      if (floorHandler) floorHandler(f);
      else floorWaiting = f;
      emit();
    },
    "tower",
  );
  use(p);
  p.connect();
  return true;
}

/**
 * The town line's Join (the review of #835, finding 11): into the party `code`, answered once the party has said: null once it welcomed
 * you, else its words (it turned you away, it has closed, or it didn't answer within `waitMs`).
 */
export async function joinTowerPartyAnswer(code: string, waitMs = 20_000): Promise<string | null> {
  answering = true;
  const words = await answered(code, waitMs);
  if (client && words) client.over = null;
  answering = false;
  return words;
}
async function answered(code: string, waitMs: number): Promise<string | null> {
  if (!(await joinTowerParty(code))) return t("tower.partyClosed");
  const c = client;
  if (!c || c.code !== code.toUpperCase()) return t("tower.partyNoJoin");
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let off: (() => void) | null = null;
    const end = (words: string | null) => {
      if (timer) clearTimeout(timer);
      off?.();
      timer = null;
      off = null;
      resolve(words);
    };
    const check = () => {
      if (c.memberId) return end(null);
      if (c.error) return end(c.error);
      if (c.done) end(t("tower.partyNoJoin"));
    };
    off = c.subscribe(check);
    timer = setTimeout(() => {
      // (No answer: out again, so the line's Join and the clerk agree.)
      // (Answered first: leaving tells `check`, whose words are for one that turned you away.)
      end(t("tower.partyNoReach"));
      if (!c.memberId && client === c) leaveTowerParty();
    }, waitMs);
    check();
  });
}

/** A party open to newcomers, as the clerk's list shows it (Eric, Nov 20): its code, its leader's name, how many are in it, of how many. */
export interface OpenParty {
  code: string;
  leader: string;
  members: number;
  max: number;
}

/**
 * The Battle Tower parties a newcomer can join now (GET /api/tower/parties: those open to the town, each able to take someone new),
 * newest first, in the town chat's `room` (a test's own); `message`, why you can't join any (a guest where signing in is set up: the delta
 * review of #835, finding 1), else null; null: the server couldn't be asked.
 */
export async function openTowerParties(room?: string): Promise<{ parties: OpenParty[]; message: string | null } | null> {
  try {
    const res = await fetch(`/api/tower/parties${room ? `?townroom=${encodeURIComponent(room)}` : ""}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { parties?: unknown; message?: unknown };
    if (!Array.isArray(body.parties)) return null;
    return {
      parties: body.parties.filter(
        (p): p is OpenParty => !!p && typeof p.code === "string" && /^[A-Z2-9]{5}$/.test(p.code) && typeof p.leader === "string" && typeof p.members === "number" && typeof p.max === "number",
      ),
      message: typeof body.message === "string" ? fromServer(body.message) : null,
    };
  } catch {
    return null;
  }
}

/** A new party (the clerk's Invite friends or Open party), you its leader. Its error's words, or null once you're in. */
export async function makeTowerParty(): Promise<string | null> {
  if (towerParty()) return null;
  const r = await createParty("tower");
  if ("banned" in r) {
    showBanNotice();
    return "";
  }
  if ("error" in r) return r.error;
  return (await joinTowerParty(r.code)) ? null : t("tower.partyNoMake");
}

let rejoining: Promise<boolean> | null = null;
/**
 * Back into the party this device is in: after its floor (its socket closed while the floor was played), and as you come into the tower
 * (Dec 30: after a reload the clerk's card showed four open seats, your party waited for you, and nothing brought you back). Once at a time.
 */
export function rejoinTowerParty(): Promise<boolean> {
  if (towerParty()) return Promise.resolve(true);
  const code = currentParty("tower");
  if (!code) return Promise.resolve(false);
  return (rejoining ??= joinTowerParty(code, true).finally(() => (rejoining = null)));
}

/** Leave the party for good (this device forgets it). */
export function leaveTowerParty() {
  client?.leave();
  use(null);
}

// (The plan's words: a pure module of their own, which the e2e measures in the clerk's card.)
export { leaderAway, planWaiting, planWords, type PlanAsk } from "./tower-plan.ts";

/** A party floor to go into: its room, your pass and seat, the floor, its bosses, the floors beaten and the lives going in (the run's strip). */
export interface PartyFloorEntry extends PartyFloor {
  floor: number;
  bosses: string[];
  beaten: string[][];
  lives?: number;
  mine?: TowerStripInfo["mine"];
  host?: string;
}

/**
 * A party floor under way in its match room `lobby`, as this device shows it (Dec 4): your own climb that's on it (your party copy, or your
 * solo climb as its host), else the party's word on the floor its START began (a friend's solo climb: nothing of yours is on it); null:
 * neither knows it.
 */
export function partyFloorInfo(state: TowerState | null, lobby: string): Omit<PartyFloorEntry, keyof PartyFloor> | null {
  for (const kind of ["party", "solo"] as const) {
    const r = state?.runs[kind];
    if (r?.fight?.lobby === lobby) return { floor: r.floor, bosses: r.bosses, beaten: r.beaten, lives: r.lives, mine: kind };
  }
  const at = towerParty()?.party?.tower?.at ?? floorAt;
  return at && at.lobby === lobby ? { floor: at.floor, bosses: at.bosses, beaten: at.beaten, lives: at.lives, mine: "none", ...(at.host ? { host: at.host } : {}) } : null;
}

let enterHandler: ((e: PartyFloorEntry) => void) | null = null;
/** The app's way into a party floor's match (App.tsx registers it). */
export function onEnterPartyFloor(fn: (e: PartyFloorEntry) => void): () => void {
  enterHandler = fn;
  return () => {
    if (enterHandler === fn) enterHandler = null;
  };
}
/** Into a party floor's match: the floor room's walk-in done (town/Town.tsx), or straight in from outside the tower. */
export function enterPartyFloor(e: PartyFloorEntry): void {
  enterHandler?.(e);
}

/** One of the others in a party: their seat (their color in the floor room), their name, and whether they're a bot. */
export interface PartyMate {
  seat: number;
  name: string;
  bot: boolean;
}
/** The others in a party (an admin's bots too, Dec 4: they take seats), in seat order. */
const matesOf = (p: PartyClient | null): PartyMate[] =>
  (p?.party?.members ?? [])
    .filter((m) => m.id !== p?.memberId)
    .map((m) => ({ seat: m.seat ?? 0, name: m.name, bot: !!m.bot }))
    .sort((a, b) => a.seat - b.seat);
/** The others as the party's last floor began (its socket closed while it's played, and is opened again after). */
let floorMates: PartyMate[] = [];
/** The party's last floor as its START began it (Dec 4: NetTowerFloorAt), kept as the mates are. */
let floorAt: NetTowerFloorAt | null = null;

/** The others in your party, in seat order: as the party is now, or as its floor began while you're away from it (on the floor). */
export function partyMates(): PartyMate[] {
  const live = towerParty();
  return live?.party ? matesOf(live) : floorMates;
}
