import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { tradesWaiting } from "../trades.ts";
import { ACTIVITY_LINES, CROWD_PARTY_MAX, FRIENDS, inviteWhat, type FriendEntry, type InviteEntry } from "@chessroyale/core";
import {
  addFriend,
  answerFriend,
  blockPlayer,
  cancelFriendRequest,
  dismissInvite,
  friendsBadge,
  hideToast,
  inviteMode,
  invitePlayer,
  friendToast,
  joinInvite,
  noticeKey,
  relationTo,
  removeFriend,
  saveFriendSettings,
  toastOnScreen,
  unblockPlayer,
  useFriends,
} from "../friends.ts";
import { FdButton } from "./FrontDoor.tsx";
import { useMedia } from "./QuickChat.tsx";
import { PlayerName } from "./PlayerName.tsx";
import { ago } from "../public-profile.ts";

/**
 * Friends' pieces (docs/decisions/2026-10-15-friends-and-invites.md): a friend's row, the phone home's line and the computer's live
 * panel section (friends who are online), the new invite's toast, the "Invite friends" sheet of a lobby or party, the
 * settings, and the friend buttons on a profile. Classes start with `fr-`.
 */

/**
 * What they're doing while online ("In Chess Town", "In a 50 v 50": core's ACTIVITY_LINES, Eric, Nov 11), else "In a match" or
 * "Online" (an app that doesn't say yet); "Last online 2h ago" (or "Offline" when the server didn't say when), or "Online status
 * hidden" for a friend who hides it. The "ago" words are the public profile's (public-profile.ts).
 */
export function friendStatus(f: FriendEntry, now = Date.now()): string {
  if (f.hidden) return "Online status hidden";
  if (f.online && f.doing) return ACTIVITY_LINES[f.doing];
  if (f.busy) return "In a match";
  if (f.online) return "Online";
  if (!f.lastSeen) return "Offline";
  const when = ago(f.lastSeen, now);
  return `Last online ${when === "Yesterday" ? "yesterday" : when}`;
}

export function Dot({ f }: { f: FriendEntry }) {
  return <span class={`fr-dot${f.hidden ? " hidden" : f.busy ? " busy" : f.online ? "" : " off"}`} aria-hidden="true" />;
}

/**
 * "Invite": to your game (or a new one at the front door); "Invited" for a moment after. What happened goes to `onNote`.
 * With nothing to invite to (in a match) it's gone, or with `greyed` (the public profile's Challenge: nothing hidden) it
 * stays, greyed and not tappable; `disabled` greys it for another reason (your own page, someone you blocked).
 */
export function InviteButton({
  uid,
  onNote,
  label = "Invite",
  small = true,
  primary,
  icon,
  greyed,
  disabled,
  title,
}: {
  uid: string;
  onNote: (text: string, error?: boolean) => void;
  label?: string;
  small?: boolean;
  primary?: boolean;
  /** Drawn before the label. */
  icon?: ComponentChildren;
  greyed?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const mode = inviteMode();
  if (!mode && !greyed) return null;
  return (
    <FdButton
      class={`${small ? "small " : ""}fr-invite`}
      primary={primary}
      title={title}
      disabled={!mode || !!disabled || busy || done}
      onClick={() => {
        setBusy(true);
        invitePlayer(uid)
          .then((t) => {
            if (!t) return;
            setDone(true);
            onNote(`Invited. The invite lasts ${FRIENDS.inviteMinutes} minutes.`);
            timer.current = setTimeout(() => setDone(false), FRIENDS.reinviteMs);
          })
          .catch((e: Error) => onNote(e.message, true))
          .finally(() => setBusy(false));
      }}
    >
      {icon}
      {done ? "Invited" : label}
    </FdButton>
  );
}

/** A friend: their dot, name (it opens their profile), whether they're online, and the buttons given. */
export function FriendRow({ f, children }: { f: FriendEntry; children?: ComponentChildren }) {
  // (A trade of theirs waiting for you (trades.ts, Dec 16): its count by their name, as on Friends; their profile's Trade opens it.)
  const waiting = tradesWaiting(f.id);
  return (
    <div class="fr-row">
      <Dot f={f} />
      <span class="fr-row-text">
        <span class="fr-name-line">
          <PlayerName name={f.name} uid={f.id} class="fr-name" />
          <FriendsBadge n={waiting} />
        </span>
        <span class="fr-status">{friendStatus(f)}</span>
      </span>
      {children && <span class="fr-row-actions">{children}</span>}
    </div>
  );
}

/** "3 new": requests and invites waiting for you. */
export function FriendsBadge({ n }: { n: number }) {
  return n > 0 ? (
    <span class="fr-badge" aria-label={`${n} new`}>
      {n} new
    </span>
  ) : null;
}

/** The computer's live panel: friends who are online (with Invite), above the players online. */
export function FriendsPanel({ onOpen }: { onOpen: () => void }) {
  // (The live panel is a computer's: a phone never draws or refreshes it.)
  const computer = useMedia("(min-width: 1024px)");
  const { state, status } = useFriends(computer);
  const [note, setNote] = useState<string | null>(null);
  if (!computer || status === "off" || status === "signIn") return null;
  const online = state?.friends.filter((f) => f.online) ?? [];
  return (
    <section class="fd-section fr-panel" aria-labelledby="fr-panel-label">
      <div class="fr-panel-head">
        <h2 class="fd-label" id="fr-panel-label">
          FRIENDS
        </h2>
        <FriendsBadge n={friendsBadge()} />
        <button type="button" class="fd-link fr-all" onClick={onOpen}>
          All friends ›
        </button>
      </div>
      {state && !state.friends.length && <p class="fd-note">Tap a player's name anywhere, then Add friend.</p>}
      {state && !!state.friends.length && !online.length && <p class="fd-note">No friends online right now.</p>}
      {online.slice(0, FRIENDS.panelMax).map((f) => (
        <FriendRow key={f.id} f={f}>
          <InviteButton uid={f.id} onNote={setNote} />
        </FriendRow>
      ))}
      {online.length > FRIENDS.panelMax && <p class="fd-note">and {online.length - FRIENDS.panelMax} more online</p>}
      {note && <p class="fd-note">{note}</p>}
    </section>
  );
}

/** "9 min left". */
const minutesLeft = (inv: InviteEntry, now = Date.now()) => `${Math.max(1, Math.ceil((inv.expiresAt - now) / 60_000))} min left`;

/**
 * A new invite or friend request, for a moment in a small box at the top right of a front-door page (never over a match; Eric, Nov 16;
 * both kinds alike, Dec 17): the name and what they want on the first line, what it is on the second, then Decline and Accept. An
 * invite's Accept joins it, its Decline takes it off your list (a 50 v 50 party's seat for you is a "+" again); a request's make you
 * friends or turn it down. Your request accepted (Dec 18) shows in the same box with the same two buttons' row: Close, and Invite to
 * your game (greyed where there's nothing to invite to, as on a profile).
 */
export function FriendToast() {
  useFriends();
  const toast = friendToast();
  const n = toast && (toast.kind !== "invite" || toast.inv.expiresAt > Date.now()) ? toast : null;
  // (On screen now: it counts as shown, and goes after FRIENDS.toastMs. Waiting for this page, it hadn't.)
  const key = n ? noticeKey(n) : null;
  useEffect(() => {
    if (n) toastOnScreen(n);
  }, [key]);
  if (!n) return null;
  if (n.kind === "accepted") return <AcceptedToast friend={n.friend} />;
  const invite = n.kind === "invite";
  const who = invite ? { name: n.inv.name, uid: n.inv.from } : { name: n.req.name, uid: n.req.id };
  const line = invite ? "invited you" : "wants to be friends";
  const decline = () => (invite ? dismissInvite(n.inv) : answerFriend(n.req.id, false)).catch(hideToast);
  const accept = () => (invite ? joinInvite(n.inv) : void answerFriend(n.req.id, true).catch(hideToast));
  return (
    <div class="fr-toast" role="status" aria-label={`${who.name} ${line}`}>
      <div class="fr-toast-text">
        <strong>
          <PlayerName name={who.name} uid={who.uid} /> {line}
        </strong>{" "}
        <span>{invite ? `to ${inviteWhat(n.inv.kind)}` : "Friend request"}</span>
      </div>
      <div class="fr-toast-actions">
        <FdButton class="small" onClick={() => void decline()}>
          Decline
        </FdButton>
        <FdButton primary class="small" onClick={accept}>
          Accept
        </FdButton>
      </div>
    </div>
  );
}

/**
 * Your friend request accepted: "Bo accepted" over "your friend request" (the invite's "Bo invited you" over "to their 50 v 50 party":
 * the name keeps the first line's room), then Close and Invite. What Invite did (or why it couldn't) takes the second line's place, so
 * the box keeps its size.
 */
export function AcceptedToast({ friend }: { friend: { id: string; name: string } }) {
  const [note, setNote] = useState<string | null>(null);
  return (
    <div class="fr-toast" role="status" aria-label={`${friend.name} accepted your friend request`}>
      <div class="fr-toast-text">
        <strong>
          <PlayerName name={friend.name} uid={friend.id} /> accepted
        </strong>{" "}
        <span class="fr-toast-one" title={note ?? undefined}>
          {note ?? "your friend request"}
        </span>
      </div>
      <div class="fr-toast-actions">
        <FdButton class="small" onClick={hideToast}>
          Close
        </FdButton>
        <InviteButton uid={friend.id} onNote={setNote} primary greyed />
      </div>
    </div>
  );
}

/** An invite to you in a list: who, to what, how long it lasts; Join or Dismiss. */
export function InviteRow({ inv, onNote }: { inv: InviteEntry; onNote: (t: string) => void }) {
  return (
    <div class="fr-row">
      <span class="fr-dot" aria-hidden="true" />
      <span class="fr-row-text">
        <span>
          <PlayerName name={inv.name} uid={inv.from} class="fr-name" /> invited you to {inviteWhat(inv.kind)}
        </span>
        <span class="fr-status">{minutesLeft(inv)}</span>
      </span>
      <span class="fr-row-actions">
        <FdButton primary class="small" onClick={() => joinInvite(inv)}>
          Join
        </FdButton>
        <button type="button" class="fd-icon-btn" aria-label={`Dismiss ${inv.name}'s invite`} onClick={() => void dismissInvite(inv).catch((e: Error) => onNote(e.message))}>
          ✕
        </button>
      </span>
    </div>
  );
}

/** A lobby's or party's "Invite friends": a sheet of your friends (online first), each with Invite. */
export function InviteFriends() {
  const [open, setOpen] = useState(false);
  const { status } = useFriends();
  if (status !== "on") return null;
  return (
    <>
      <FdButton class="fr-invite-friends" onClick={() => setOpen(true)}>
        Invite friends
      </FdButton>
      {open && <InviteSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * The friends sheet (online first), each with Invite. A 50 v 50 party's (a "+" tapped, Nov 16) or a Battle Tower party's (the clerk's
 * Invite friends, Nov 20: its own `line`) says so, and shows a friend already in the party or invited greyed with what they are,
 * Invite greyed for everyone once the party has no room (never hidden). Auto chess's (Dec 23) picks one friend to play (`pick`); one who
 * is offline is greyed, as on the friends page.
 */
export function InviteSheet({ onClose, party }: { onClose: () => void; party?: { inParty: ReadonlySet<string>; invited: ReadonlySet<string>; full: boolean; line?: string; pick?: (f: FriendEntry) => void } }) {
  const { state } = useFriends(true);
  const [note, setNote] = useState<string | null>(null);
  // (A layout effect, as every pop-up's: an effect waits for a paint, and an Escape pressed as it opened was lost. LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="fd-sheet" role="dialog" aria-modal="true" aria-labelledby="fr-invite-title">
        <div class="fd-sheet-head">
          <h2 id="fr-invite-title">Invite friends</h2>
          <button type="button" class="fd-icon-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        {party && <p class="fd-sub">{party.line ?? `Up to ${CROWD_PARTY_MAX - 1} friends queue with you, all on your team.`}</p>}
        {state && !state.friends.length && <p class="fd-sub">{party ? "No friends yet. Tap a player's name, then Add friend." : "No friends yet. Tap a player's name, then Add friend. Or share the link."}</p>}
        <div class="fr-list">
          {state?.friends.map((f) => (
            <FriendRow key={f.id} f={f}>
              {party?.inParty.has(f.id) ? (
                <FdButton class="small" disabled>
                  In party
                </FdButton>
              ) : party?.invited.has(f.id) ? (
                <FdButton class="small" disabled>
                  Invited
                </FdButton>
              ) : party?.pick ? (
                <FdButton class="small fr-invite" disabled={!f.online && !f.hidden} onClick={() => party.pick!(f)}>
                  Invite
                </FdButton>
              ) : (
                <InviteButton uid={f.id} onNote={setNote} {...(party?.full ? { disabled: true, title: "Your party is full" } : {})} />
              )}
            </FriendRow>
          ))}
        </div>
        {note && <p class="fd-note">{note}</p>}
      </div>
    </div>
  );
}

/** Settings → Friends: Do Not Disturb (Eric, Nov 16; Streamer mode and first since Dec 3), who may invite you, and whether others see when you're online. */
export function FriendSettings() {
  const { state, status } = useFriends();
  const [note, setNote] = useState<string | null>(null);
  if (status === "signIn") {
    return (
      <section class="fd-section">
        <h2 class="fd-label">FRIENDS</h2>
        <p class="fd-note">Sign in to add friends and choose who can invite you.</p>
      </section>
    );
  }
  if (status !== "on" || !state) return null;
  const save = (patch: Parameters<typeof saveFriendSettings>[0]) => {
    setNote(null);
    saveFriendSettings(patch).catch((e: Error) => setNote(e.message));
  };
  const s = state.settings;
  return (
    <section class="fd-section">
      <h2 class="fd-label">FRIENDS</h2>
      <label class="fd-toggle">
        <span class="fd-toggle-text">
          <strong>Do Not Disturb (Streamer mode)</strong>
          <span>Invites and friend requests don't reach you, and the code of a lobby or party you're in shows as dots until you tap it.</span>
        </span>
        <input type="checkbox" role="switch" checked={!!s.dnd} onChange={(e) => save({ dnd: e.currentTarget.checked })} />
      </label>
      <div class="fd-toggle-text fr-setting-head">
        <strong>Invites from</strong>
        <span>Who can invite you to their lobby or party. Blocked players never can.</span>
      </div>
      <div class="fd-seg three" role="radiogroup" aria-label="Invites from">
        {(
          [
            ["everyone", "Everyone"],
            ["friends", "Friends"],
            ["none", "No one"],
          ] as const
        ).map(([id, label]) => (
          <button type="button" role="radio" key={id} aria-checked={s.invites === id} class={s.invites === id ? "on" : ""} onClick={() => save({ invites: id })}>
            {label}
          </button>
        ))}
      </div>
      <label class="fd-toggle">
        <span class="fd-toggle-text">
          <strong>Show when I'm online</strong>
          <span>Your profile and your friends' lists show when you're online or in a match. Off: nobody sees it.</span>
        </span>
        <input type="checkbox" role="switch" checked={s.showOnline} onChange={(e) => save({ showOnline: e.currentTarget.checked })} />
      </label>
      {note && <p class="fd-error">{note}</p>}
    </section>
  );
}

/**
 * What you can do about another player from their profile, and where you stand with them: add them as a friend (or accept
 * theirs, cancel yours, remove them), block or unblock, the note that says what happened ("Request sent."), and whether
 * the buttons are on. A button that ends something (remove, block) asks for a second tap, within 3 s. Used by the public
 * profile (screens/PublicProfile.tsx); the invite is `InviteButton`'s own.
 */
export function useProfileActions(uid: string, name: string) {
  const { status } = useFriends();
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<null | "remove" | "block">(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => setNote(null), [uid]);
  const rel = relationTo(uid);
  const run = (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    setNote(null);
    setConfirm(null);
    fn()
      .then(() => done && setNote(done))
      .catch((e: Error) => setNote(e.message))
      .finally(() => setBusy(false));
  };
  const twice = (what: "remove" | "block", fn: () => void) => {
    if (confirm === what) return fn();
    setConfirm(what);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setConfirm(null), 3000);
  };
  return {
    status,
    rel,
    busy,
    note,
    setNote,
    confirm,
    /** The friend buttons work: the list is here (not switched off, not a guest who must sign in) and nothing is in flight. */
    on: status === "on" && !busy,
    add: () => run(() => addFriend(uid), "Request sent."),
    accept: () => run(() => answerFriend(uid, true), `You and ${name} are friends.`),
    cancel: () => run(() => cancelFriendRequest(uid)),
    remove: () => twice("remove", () => run(() => removeFriend(uid), `You and ${name} are no longer friends.`)),
    block: () => twice("block", () => run(() => blockPlayer(uid), `${name} is blocked: no requests, invites or chat from them.`)),
    unblock: () => run(() => unblockPlayer(uid), `${name} is unblocked.`),
  };
}
