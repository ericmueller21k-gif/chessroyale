import { Component } from "preact";
import { lang, t } from "../i18n/index.ts";
import { Fit, useFitLines } from "../components/Fit.tsx";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useQueueBack } from "../back-steps.ts";
import { CROWD_PARTY, CROWD_PARTY_MAX, FRONT_DOOR, MATCHMAKING, isRankedMatch, rankedMinHumans, type ItemLook, type MatchmakingType, type Settings } from "@chessroyale/core";
import type { LobbyPlayer } from "@chessroyale/chess";
import { BackButton, DressedPawn, FdButton } from "../components/FrontDoor.tsx";
import { MuteButton } from "../components/MuteButton.tsx";
import { account } from "../account.ts";
import { play } from "../sound.ts";
import { openProfile } from "../profile-nav.ts";
import { pawnLook } from "../looks.ts";
import { reconnecting } from "../game.ts";
import { LobbyChat } from "../components/LobbyChat.tsx";
import type { MatchChat } from "../chat.ts";
import { clockShown } from "../clock-text.ts";
import { keepInQueue, rememberKeepInQueue } from "../search.ts";

/**
 * What the queue screen shows: an online queue (NetMatch: Default or Bots off) or Solo filling with its bots
 * (SoloMatch). Times are local.
 */
export interface QueueView {
  readonly settings: Settings;
  readonly myId: string | null;
  readonly players: LobbyPlayer[];
  readonly looks: ReadonlyMap<string, ItemLook>;
  /** Default: when bots fill the empty seats (Bots off, a raid: when it may begin with enough people). */
  readonly fillAt: number | null;
  /** The connection dropped and is being made again (GameView). */
  readonly reconnecting?: boolean;
  /** The seats were filled then; the match begins a moment later. */
  readonly filledAt: number | null;
  readonly queueType: MatchmakingType;
  /** A 50 v 50 whose rank this match will move (the lobby says so: another ranked player outside your party is in it). */
  readonly modeRanked?: boolean;
  /** You came with a party's pass: Back doesn't take you out of its lobby. */
  readonly partyPass?: string | null;
}

/**
 * A 50 v 50 party's seat after yours (Eric, Nov 16: "make seven of the 49 spots have a plus ... tap and it'll take you to your
 * friends list"): a friend in the party (away: not connected), a friend invited and not in yet, or room to invite one.
 */
export type PartySlot =
  | { kind: "friend"; key: string; name: string; uid?: string; look?: ItemLook; away?: boolean; lead?: boolean }
  | { kind: "invited"; key: string; name: string }
  | { kind: "open"; key: string };

/**
 * The queue screen as a 50 v 50 party's (docs/decisions/2026-11-16-crowd-party.md): idle (no search yet: your seat, the party's
 * seven others, "+" where a friend can be invited; the leader's Find match) or searching (the party's seats filled, the lobby
 * filling round them as today's queue does).
 */
export interface QueueParty {
  /** The party's other seats (CROWD_PARTY_MAX - 1), in order: friends, then invited, then open. */
  slots: PartySlot[];
  leaderName: string;
  leading: boolean;
  /** No search yet: the count is the party's, its line says what to do. */
  idle: boolean;
  /**
   * Asking for a lobby: the server's line while it waits (`line`: the servers busy, the mode resting, a member locked out by ranked's
   * leave rules) and its wait (seconds), or null while the matchmaker answers.
   */
  asking?: { busy: number | null; line?: string };
  /** Connected to the party: until then, and while its connection is down, Find match and Cancel would reach nobody. */
  live: boolean;
  /** Find match tapped, the party not heard from yet: greyed. */
  finding?: boolean;
  /** The connection dropped before the party answered Find match, and no search began: the line says so until the next tap. */
  notStarted?: boolean;
  /** Its connection dropped, or is slow to be made: the line says "Connecting…". */
  down: boolean;
  /** A "+" tapped: the friends sheet. */
  onInvite: () => void;
  onFind: () => void;
  onCancel: () => void;
  onLeave: () => void;
}

/** How far apart pops start when several pawns arrive at once (people; bots cascade faster, see below). */
const STAGGER_MS = 40;
/** At most one pop sound this often, however many pawns pop. */
const SOUND_GAP_MS = 70;

/**
 * Pops, scheduled: each pawn that appears gets a start time at least STAGGER_MS after the last one's (bots closer
 * together), and a pop sound unless one played less than SOUND_GAP_MS ago. Mute is respected by play().
 */
export function makePops() {
  /** Each seat's delay, fixed the first time it's seen (its animation-delay must never change while it runs). */
  const delays = new Map<string, number>();
  let last = 0;
  let lastSound = 0;
  const timers: ReturnType<typeof setTimeout>[] = [];
  return {
    stop: () => timers.forEach(clearTimeout),
    /** The delay (ms) before this seat's pop, decided the first time it's seen. */
    pop: (id: string, bot: boolean, gap: number): number => {
      const known = delays.get(id);
      if (known !== undefined) return known;
      const now = performance.now();
      const start = Math.max(now, last + gap);
      last = start;
      const delay = start - now;
      delays.set(id, delay);
      timers.push(
        setTimeout(() => {
          const t = performance.now();
          if (t - lastSound < SOUND_GAP_MS) return;
          lastSound = t;
          play(bot ? "popSoft" : "pop");
        }, delay + 120),
      );
      return delay;
    },
  };
}
function usePops() {
  const [pops] = useState(makePops);
  useEffect(() => pops.stop, []);
  return pops.pop;
}

/** How far apart the bots' pops start when they fill the lobby all at once, so the last is in before the match begins. */
export const fillGap = (bots: number): number => Math.max(8, Math.min(STAGGER_MS, (FRONT_DOOR.fillShowMs - 600) / Math.max(1, bots)));

/** A seat's pawn, drawn again only when its look changes (the grid re-renders whenever someone arrives). */
class SeatPawn extends Component<{ look?: ItemLook }> {
  shouldComponentUpdate(next: { look?: ItemLook }) {
    return next.look !== this.props.look;
  }
  render() {
    return <DressedPawn size="seat" look={this.props.look} />;
  }
}

/** The grid of seats: filled ones in order, then empty ones. Re-rendered only when someone arrives or leaves. */
function Seats({
  seats,
  size,
  me,
  myLook,
  looks,
  bots,
  trickle,
  party,
}: {
  seats: LobbyPlayer[];
  size: number;
  me: string | null;
  myLook?: ItemLook;
  looks: ReadonlyMap<string, ItemLook>;
  bots: number;
  trickle?: boolean;
  /** A 50 v 50 party: its members' seats (dashed gold), then its invited and open ("+") seats after the filled ones. */
  party?: { friends: ReadonlySet<string>; away: ReadonlySet<string>; slots: readonly PartySlot[]; onInvite?: () => void };
}) {
  const pop = usePops();
  // Bots wear what they wear in the match (looks.ts: seeded by their name, the same outfit on the vote board), worked
  // out once each so their pawns aren't redrawn.
  const botLooks = useRef(new Map<string, { look?: ItemLook }>());
  const botLook = (p: LobbyPlayer) => {
    let l = botLooks.current.get(p.id);
    if (!l) botLooks.current.set(p.id, (l = pawnLook({ id: p.id, name: p.name, isYou: false, isBot: true, look: undefined })));
    return l;
  };
  // Bots cascade into their seats within the moment before the match begins (all at once, from the server). Solo's
  // arrive a few at a time already, so each pops as it comes and the count never runs ahead of the grid.
  const botGap = trickle ? 8 : fillGap(bots);
  return (
    <div class={`fd-seats${size <= 50 ? " half" : ""}${party ? " party" : ""}`} role="img" aria-label={t("queue.seatsFilled", { n: seats.length, size })}>
      {Array.from({ length: size }, (_, i) => {
        const p = seats[i];
        const slot = !p ? party?.slots[i - seats.length] : undefined;
        if (slot?.kind === "open")
          return (
            <button type="button" key={slot.key} class="fd-seat party-open" disabled={!party?.onInvite} aria-label={t("queue.inviteFriend")} title={t("queue.inviteFriend")} onClick={party?.onInvite}>
              <PlusMark />
            </button>
          );
        if (slot?.kind === "invited")
          return (
            <span key={slot.key} class="fd-seat party-invited" role="img" aria-label={t("queue.slotInvited", { name: slot.name })} title={t("queue.slotInvited", { name: slot.name })}>
              <WaitMark />
            </span>
          );
        if (!p) return <span key={`empty-${i}`} class="fd-seat empty" />;
        // Your seat is always the first, under one key whatever your id (none yet, or a new lobby's after a switch), so
        // it never pops twice or blinks out.
        const you = i === 0 && (p.id === me || p.id === SELF);
        const key = you ? SELF : p.id;
        const delay = pop(key, p.isBot, p.isBot ? botGap : STAGGER_MS);
        const dress = you ? { look: myLook } : p.isBot ? botLook(p) : { look: looks.get(p.id) };
        const pawn = <SeatPawn look={dress.look} />;
        const cls = `fd-seat pop${you ? " you" : ""}${p.isBot ? " bot" : ""}${party?.friends.has(p.id) ? " friend" : ""}${party?.away.has(p.id) ? " away" : ""}`;
        const style = { "--pop-delay": `${Math.round(delay)}ms` };
        // A person's pawn opens their profile; bots are just bots.
        return p.isBot ? (
          <span key={key} class={cls} style={style}>
            {pawn}
          </span>
        ) : (
          <button type="button" key={key} class={cls} style={style} title={you ? t("common.you") : p.name} aria-label={you ? t("queue.yourProfile") : t("queue.theirProfile", { name: p.name })} onClick={() => openProfile({ uid: p.uid, name: p.name, you })}>
            {pawn}
          </button>
        );
      })}
    </div>
  );
}

/** A party's open seat: a "+" (drawn, so it scales with the seat). */
const PlusMark = () => (
  <svg class="fd-seat-mark" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 6v12M6 12h12" />
  </svg>
);
/** A party's invited seat: three dots (waiting for their answer). */
const WaitMark = () => (
  <svg class="fd-seat-mark" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="6.5" cy="12" r="1.6" />
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="17.5" cy="12" r="1.6" />
  </svg>
);

/** Now, every quarter second (for the seconds left; the grid doesn't need frames). */
function useNow(ms = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Your own seat, drawn from the tap on PLAY (before the server has said who you are). */
const SELF = "\u0000you";

/**
 * The queue (docs/mockups/front-door/Queue.dc.html): "38 / 100", a bar, the seconds left, and a seat for everyone.
 * Each person's dressed pawn pops into the next seat as they join, yours first and ringed in gold. When time's up,
 * bots pop into the empty seats (quieter pops) and the match begins. The same screen for each way of being matched:
 * Default (bots after a minute), Bots off (people only, until it's full; one tap lets bots fill instead) and Solo
 * (your bots pop in at once). It says when a match won't count for ranking.
 */
export function QueueScreen({
  match,
  onCancel,
  onLetBotsFill,
  onAway,
  chat = true,
  party,
}: {
  match: QueueView & { readonly chat?: MatchChat };
  onCancel: () => void;
  onLetBotsFill?: () => void;
  /** 50 v 50's public queue: Exit with "Keep me in the queue" (checked) steps out to browse, still queued (search.ts). */
  onAway?: () => void;
  /** The lobby's chat here, under Cancel (a phone). A computer shows it beside the lobby instead (HomeScreen's `chat`). */
  chat?: boolean;
  /** A 50 v 50 party's queue (idle, or searching together). */
  party?: QueueParty;
}) {
  const now = useNow();
  const since = useRef(Date.now());
  const raid = !!match.settings.raid;
  const type = match.queueType;
  const size = match.settings.lobbySize;
  const me = match.myId;
  const players = match.players;
  // Your seat first (even before the server has said so: you're in from the tap), then everyone else in the order they
  // joined, then the bots.
  // A party: its friends right after you, under keys that hold from idle to searching (so nobody pops twice), and the lobby's
  // copy of each left out; idle, their invited and open ("+") seats follow. Searching, an away friend isn't coming: not drawn.
  const partySeats = useMemo(() => {
    if (!party) return null;
    const friends = party.slots.filter((x): x is Extract<PartySlot, { kind: "friend" }> => x.kind === "friend" && (party.idle || !x.away));
    const seatsOf = friends.map((f) => ({ id: `f:${f.uid ?? f.key}`, name: f.name, isBot: false, connected: !f.away, ...(f.uid ? { uid: f.uid } : {}), ...(f.look ? { look: f.look } : {}) }) as LobbyPlayer);
    const uids = new Set(friends.map((f) => f.uid).filter(Boolean));
    return {
      players: seatsOf,
      uids,
      ids: new Set(seatsOf.map((p) => p.id)),
      away: new Set(seatsOf.filter((p) => !p.connected).map((p) => p.id)),
      looks: new Map(seatsOf.flatMap((p) => (p.look ? [[p.id, p.look] as const] : []))),
      slots: party.idle ? party.slots.filter((x) => x.kind !== "friend") : [],
    };
  }, [party]);
  const seats = useMemo(() => {
    const people = players.filter((p) => !p.isBot && !(p.uid && partySeats?.uids.has(p.uid)));
    const mine = people.find((p) => p.id === me) ?? ({ id: SELF, name: t("common.you"), isBot: false, connected: true } as LobbyPlayer);
    return [mine, ...(partySeats?.players ?? []), ...people.filter((p) => p !== mine), ...players.filter((p) => p.isBot)].slice(0, size);
  }, [players, me, size, partySeats]);
  const bots = seats.filter((p) => p.isBot).length;
  const left = match.fillAt ? Math.max(0, Math.ceil((match.fillAt - now) / 1000)) : null;
  const filled = !!match.filledAt;
  const myLook = account().profile?.locker?.look;
  const looks = useMemo(() => (partySeats?.looks.size ? new Map([...match.looks, ...partySeats.looks]) : match.looks), [match.looks, partySeats]);
  const grid = useMemo(
    () => (
      <Seats
        seats={seats}
        size={size}
        me={me}
        myLook={myLook}
        looks={looks}
        bots={bots}
        trickle={type === "solo"}
        {...(partySeats ? { party: { friends: partySeats.ids, away: partySeats.away, slots: partySeats.slots, ...(party?.idle ? { onInvite: party.onInvite } : {}) } } : {})}
      />
    ),
    [seats, size, me, myLook, bots, looks, partySeats, party?.idle],
  );
  const idle = !!party?.idle;
  const members = 1 + (partySeats?.players.length ?? 0);
  const line = party?.down
    ? t("notices.connecting")
    : party?.asking
    ? party.asking.busy !== null
      ? (party.asking.line ?? t("queue.busy", { n: party.asking.busy }))
      : t("queue.findingLobby")
    : idle
      ? party!.leading
        ? t(party!.notStarted ? "queue.notStarted" : party!.slots.some((x) => x.kind === "open") ? "queue.tapToInvite" : party!.slots.every((x) => x.kind === "friend") ? "queue.partyFull" : "queue.waitOrFind")
        : t("queue.leaderStarts", { name: party!.leaderName })
      : filled
    ? raid
      ? t("queue.bossBegins")
      : bots
        ? t(type === "solo" ? "queue.fullGo" : "queue.botsFillGo")
        : t("queue.fullGo")
    : type === "solo"
      ? t("queue.soloSeats")
      : type === "botsoff"
        ? raid
          ? t("queue.noBotsRaid", { time: clockShown(now - since.current), min: MATCHMAKING.raidBotsOffMinPlayers })
          : t("queue.noBotsAll", { time: clockShown(now - since.current), size })
        : t("queue.finding", { s: left ?? "…" });
  // Whether it will count, in words: Solo never does; online, once the seats are full. A 50 v 50 by its rank's own rule, which the lobby
  // knows (Dec 30); a raid (and Classic) by the older rating's, enough real players.
  const fifty = match.settings.mode === "crowd" && !raid;
  const counts = fifty ? !!match.modeRanked : isRankedMatch(seats.length - bots, size);
  const unranked = type === "solo" ? "queue.unrankedSolo" : (filled || bots > 0) && !counts ? (fifty ? "queue.unrankedMatch" : "queue.unrankedFew") : null;
  const modeName = raid ? t("queue.bossBattle") : match.settings.mode === "classic" ? t("queue.classic", { size }) : t("queue.crowd");
  const exit = useQueueExit(onCancel, onAway, filled, !!party || !!match.partyPass);
  // A party's row, in Cancel's place: Leave, and the leader's Find match (Cancel once searching; greyed once the lobby has
  // filled) or a member's greyed "Waiting for <leader>" (never hidden). Under it, greyed, that party matches aren't ranked
  // (CROWD_PARTY.ranked: the fix round of #747, M3), on every one of its screens, so nothing moves.
  // (A long name in smaller text, never cut: "Waiting for Gwendolyn Moo…", Dec 24.)
  const partyButtons = useRef<HTMLDivElement>(null);
  useFitLines(partyButtons, `${lang()} ${party?.leaderName} ${party?.leading}`);
  const partyRow = party && (
    <div class="fd-party-actions">
      <div class="fd-party-row" ref={partyButtons}>
        <FdButton class="fd-party-leave" onClick={party.onLeave}>
          <Fit k="queue.leave" />
        </FdButton>
        {!party.leading ? (
          <FdButton class="fd-party-go" disabled>
            <span class="fd-party-wait" data-fit>{t("queue.waitingFor", { name: party.leaderName })}</span>
          </FdButton>
        ) : idle ? (
          <FdButton primary class="fd-party-go" disabled={!party.live || party.finding} onClick={party.onFind}>
            {t("queue.findMatch")}
          </FdButton>
        ) : (
          <FdButton class="fd-party-go" disabled={filled || !party.live} onClick={party.onCancel}>
            <Fit k="queue.cancel" />
          </FdButton>
        )}
      </div>
      {!CROWD_PARTY.ranked && <div class="fd-party-note">{t("queue.partyNotRanked")}</div>}
    </div>
  );
  return (
    <div class={`fd-page fd-queue${raid ? " raid" : ""}${party ? " party" : ""}`}>
      <header class="fd-page-head">
        <BackButton onClick={party ? party.onLeave : exit.go} label={party ? t("queue.leaveParty") : exit.label} />
        <h1 class="fd-queue-mode">
          {modeName}
          {party ? t("queue.party") : type === "solo" ? t("queue.solo") : type === "botsoff" ? t("queue.botsOff") : ""}
        </h1>
        <span class="fd-queue-mute">
          <MuteButton />
        </span>
      </header>
      <div class="fd-queue-info">
        <div class="fd-queue-count" aria-live="polite">
          {/* (The count's room is the total's digits, so "/ 100" never slides as the seats fill: nothing shifts, Dec 11.) */}
          <span class="fd-count-n" style={{ minWidth: `${String(idle || party?.asking ? CROWD_PARTY_MAX : size).length}ch` }}>
            {idle || party?.asking ? members : seats.length}
          </span>{" "}
          <span class="fd-count-of">/ {idle || party?.asking ? CROWD_PARTY_MAX : size}</span>
        </div>
        <div class={`fd-queue-line${match.reconnecting || party?.down ? " link-down" : ""}`}>{match.reconnecting ? reconnecting() : line}</div>
        {/* (Its room is kept from the start, so nothing under it moves as the bots fill in: Dec 21, 28 px on a phone. With Bots off
            none come, so no room.) */}
        {(unranked || type !== "botsoff") && (
          <div class="fd-queue-rank" style={unranked ? undefined : { visibility: "hidden" }}>
            <Fit k={unranked ?? "queue.unrankedFew"} vars={{ n: rankedMinHumans(size) }} />
          </div>
        )}
        {/* Bots off: one tap to Default, right under the wait (in view on any phone). */}
        {type === "botsoff" && !filled && onLetBotsFill && (
          <button type="button" class="fd-btn fd-letbots" onClick={onLetBotsFill}>
            {t("queue.switchDefault")}
            <span>{t("queue.switchDefaultSub")}</span>
          </button>
        )}
      </div>
      <div class="fd-bar" aria-hidden="true">
        <i style={{ width: `${idle || party?.asking ? (100 * members) / CROWD_PARTY_MAX : (100 * seats.length) / size}%` }} />
      </div>
      <div class="fd-queue-panel">
        {grid}
        <div class={`fd-queue-you${party ? " party" : ""}`}>
          <DressedPawn size="card" look={myLook} own />
          <div>
            <div class="fd-you-title">{party ? partyTitle(party) : t("queue.youreIn")}</div>
            {party && <div class="fd-you-sub">{partySub(party)}</div>}
            {party && <div class="fd-you-line">{partyLine(party)}</div>}
          </div>
        </div>
      </div>
      {partyRow ??
        exit.row ?? (
          <button type="button" class="fd-btn fd-cancel" onClick={onCancel}>
            <Fit k="queue.cancel" />
          </button>
        )}
      {/* (A phone: the lobby's chat under Cancel, so the count, the grid and Cancel are all in view; it fills the rest.) */}
      {chat && (
        <div class="fd-queue-chat">
          <LobbyChat match={match} />
        </div>
      )}
    </div>
  );
}

/** Who's in the party and who's invited, by name. */
function partyNames(p: QueueParty): { friends: string[]; invited: string[] } {
  // (The leader is named on their own: "Sam leads", "Sam's party".)
  const names = (k: "friend" | "invited") => p.slots.flatMap((x) => (x.kind === k && !(x.kind === "friend" && x.lead) ? [x.name] : []));
  // (Searching, an invite still out isn't coming along: only the idle party names it.)
  return { friends: names("friend"), invited: p.idle ? names("invited") : [] };
}
/** A computer's card: whose party, how many are in. */
function partyTitle(p: QueueParty): string {
  const n = 1 + p.slots.filter((x) => x.kind === "friend").length;
  return t("queue.partyCount", { party: p.leading ? t("queue.yourParty") : t("queue.theirParty", { name: p.leaderName }), n, max: CROWD_PARTY_MAX });
}
/** A computer's card sub line: who's in with you, who's invited. */
export function partySub(p: QueueParty): string {
  const { friends, invited } = partyNames(p);
  // (A member's names the leader first: in a party of two it said "Just you", Dec 24.)
  const others = [...(p.leading ? [] : p.slots.flatMap((x) => (x.kind === "friend" && x.lead ? [x.name] : []))), ...friends];
  if (!others.length && !invited.length) return t("queue.justYou");
  return [others.length ? t("queue.with", { names: others.join(", ") }) : "", invited.length ? t("queue.invited", { names: invited.join(", ") }) : ""].filter(Boolean).join(" · ");
}
/**
 * A phone's one line under the grid: who's in and who's invited (leading, Find match says the rest); a member's starts with who
 * leads. Long names run out of room: each seat's pawn opens its player's profile.
 */
function partyLine(p: QueueParty): string {
  const { friends, invited } = partyNames(p);
  const parts = [p.leading ? "" : t("queue.leads", { name: p.leaderName }), friends.length ? friends.join(", ") : "", invited.length ? t("queue.namesInvited", { names: invited.join(", ") }) : ""].filter(Boolean);
  if (parts.length) return parts.join(" · ");
  return t("queue.yourParty");
}

/**
 * A lobby's way out (Eric, Nov 10: "an exit ... but stay in the queue"): where Cancel was, in the same box, "Keep me in the
 * queue" (checked unless this device unchecked it) and Exit. Checked, Exit steps out to browse with the search going (home's
 * rows, the bar on other pages: search.ts); unchecked, it leaves the queue, as Cancel did. The header's back does the same.
 * Once the lobby has filled (the match is about to begin) a checked Exit greys: there's nothing left to wait for.
 * Without `onAway` (Solo filling, a raid's or a party's queue): Cancel, as before.
 */
export function useQueueExit(onCancel: () => void, onAway: (() => void) | undefined, filled: boolean, party = false) {
  const [keep, setKeep] = useState(keepInQueue);
  // (Its words whole beside Exit on the narrowest phone, 320 px, in any language: smaller ones there. Dec 24.)
  const exitRow = useRef<HTMLDivElement>(null);
  useFitLines(exitRow, `${!!onAway} ${t("queue.keepMe")}`);
  const stays = !!onAway && keep && filled;
  // (The back gesture too, Dec 30. Not in a party, whose header's Back leaves the party, nor once the lobby has filled: Exit is the way out.)
  useQueueBack(party || filled ? null : onAway && keep ? onAway : onCancel);
  if (!onAway) return { go: onCancel, label: t("queue.leaveQueue"), row: null };
  const go = () => (keep ? !stays && onAway() : onCancel());
  const row = (
    <div class="fd-exit-row" ref={exitRow}>
      <label class="fd-keep">
        <input
          type="checkbox"
          checked={keep}
          onChange={(e) => {
            const v = (e.target as HTMLInputElement).checked;
            setKeep(v);
            rememberKeepInQueue(v);
          }}
        />
        <span data-fit>{t("queue.keepMe")}</span>
      </label>
      <button type="button" class="fd-btn fd-cancel fd-exit" disabled={stays} onClick={go}>
        <Fit k="queue.exit" />
      </button>
    </div>
  );
  return { go, label: keep ? t("queue.exitKeep") : t("queue.exitLeave"), row };
}

/**
 * Servers busy (the matchmaker's overload line): no seat yet, so no grid of people. The same header and Cancel as the
 * queue, with "Servers are busy, you're in line: about N s" (the server's estimate, refreshed every few seconds).
 */
export function QueueLine({ raid, waitSeconds, onCancel, title, seats }: { raid: boolean; waitSeconds: number; onCancel: () => void; title?: string; seats?: number }) {
  useQueueBack(onCancel);
  const size = seats ?? (raid ? 50 : 100);
  return (
    <div class={`fd-page fd-queue${raid ? " raid" : ""}`}>
      <header class="fd-page-head">
        <BackButton onClick={onCancel} label={t("queue.leaveQueue")} />
        <h1 class="fd-queue-mode">{title ?? (raid ? t("queue.bossBattle") : t("queue.crowd"))}</h1>
        <span class="fd-queue-mute">
          <MuteButton />
        </span>
      </header>
      <div class="fd-queue-info">
        <div class="fd-queue-line fd-queue-busy" role="status" aria-live="polite">
          {t("queue.busy", { n: waitSeconds })}
        </div>
      </div>
      <div class="fd-bar" aria-hidden="true">
        <i style={{ width: "0%" }} />
      </div>
      <div class="fd-queue-panel">
        <Seats seats={[]} size={size} me={null} looks={new Map()} bots={0} />
        <div class="fd-queue-you">
          <DressedPawn size="card" look={account().profile?.locker?.look} own />
          <div>
            <div class="fd-you-title">{t("queue.inLine")}</div>
            <div class="fd-you-sub">{t("queue.seatSoon")}</div>
          </div>
        </div>
      </div>
      <button type="button" class="fd-btn fd-cancel" onClick={onCancel}>
        {t("common.cancel")}
      </button>
    </div>
  );
}
