import { restLine } from "../rest-words.ts";
import { useFitLines } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import { useEffect, useRef, useState } from "preact/hooks";
import { PageLoading } from "../components/PageLoading.tsx";
import { AccountTrouble, FRIENDS_TROUBLE } from "../components/AccountTrouble.tsx";
import { FRIENDS, type FriendEntry, type FriendRequestEntry, type PlayerSearchEntry } from "@chessroyale/core";
import { FdButton, BackButton } from "../components/FrontDoor.tsx";
import { FriendRow, InviteButton, VisitButton, InviteRow, friendStatus } from "../components/Friends.tsx";
import { PlayerName } from "../components/PlayerName.tsx";
import { UserIcon } from "../components/PixelIcon.tsx";
import { answerFriend, cancelFriendRequest, findPlayers, friendsTrouble, inviteMode, loadFriends, keepSearch, keptSearch, noticesSeen, openInvites, unblockPlayer, useFriends } from "../friends.ts";
import { openProfile } from "../profile-nav.ts";
import { watchLive } from "../live.ts";
import { useInnerStep } from "../back-steps.ts";
import { useAccount } from "./Profile.tsx";
import { useAskAgain } from "../ask-again.ts";

/**
 * Friends (/friends; Eric, Nov 11: "We just need this friends page", docs/decisions/2026-11-11-friends-page.md): a page, with Back,
 * in place of the pop-up home's Friends opened. From the top: a search box (players by name, as you type: tap one for their profile,
 * where Add friend is), Private lobby (make one or join with a code), invites and friend requests to you when there are any, your
 * friends online (with what they're doing) and offline (with when they were last online), then "Requests sent and blocked ›"
 * (requests you sent, who you've blocked) and the settings' link. Nothing moves as things load: the search's results open in a
 * box of their own over the page, a fixed size, and the lists stand on greyed rows until they come. Classes start with `fp-`.
 */
export function FriendsScreen({
  onBack,
  onSettings,
  onPrivateLobby,
  onSignIn,
}: {
  onBack: () => void;
  onSettings: () => void;
  /** Play with friends' sheet: a private lobby, made or joined by its code. */
  onPrivateLobby: () => void;
  onSignIn: () => void;
}) {
  const { state, status } = useFriends(true);
  const trouble = friendsTrouble();
  const { failed: accountFailed } = useAccount();
  useAskAgain(!!trouble && !accountFailed, loadFriends);
  const [more, setMore] = useState(false);
  // (The page's own address, back from a profile opened here too: a reload or a shared link lands on it. Its query and hash
  // stay: test switches and links, Nov 11.)
  // (The live line asks every few seconds while the page is open, as home's does: its inbox count is how a new request or invite
  // reaches this list, and its ?doing= keeps you "On the home screen" for your friends. Fix round, Nov 11.)
  useEffect(() => watchLive(), []);
  // (Its invites and requests are in the list here, so none shows as a toast on this page, and each counts as seen. Dec 17.)
  useEffect(() => noticesSeen(), [state]);
  useEffect(() => {
    if (location.pathname !== "/friends") history.replaceState(history.state, "", `/friends${location.search}${location.hash}`);
  }, []);
  const [note, setNoteState] = useState<{ text: string; error: boolean } | null>(null);
  const setNote = (text: string, error = true) => setNoteState({ text, error });
  const run = (p: Promise<unknown>) => {
    setNoteState(null);
    p.catch((e: Error) => setNote(e.message));
  };
  const on = status === "on" && !!state;
  // (The requests already waiting as the list is first drawn here go on top, with it: under eight friends they were off the screen, Dec 24.)
  const waiting = useRef<ReadonlySet<string> | null>(null);
  if (on) waiting.current ??= new Set(state.requests.map((r) => r.id));
  if (more && on) return <SentAndBlocked onBack={() => setMore(false)} run={run} note={note} />;
  const invites = on ? openInvites() : [];
  const { online, offline } = friendGroups(state?.friends ?? []);
  const mode = inviteMode();
  return (
    <div class="fd-page fr-page fp-page">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>{t("friends.friends")}</h1>
        <span class="fd-head-spacer" />
      </header>
      <PlayerSearch on={on} signIn={status === "signIn"} />
      {/* (The private lobby: Play with friends' sheet, signed out too, as the pop-up's was.) */}
      <button type="button" class="fp-private" aria-label={t("friends.privateLobbyLabel")} onClick={onPrivateLobby}>
        <span class="fr-row-text">
          <strong class="fp-name">{t("friends.privateLobby")}</strong>
          <span class="fr-status">{t("friends.privateLobbyAbout")}</span>
        </span>
        <span class="fp-chev" aria-hidden="true">
          ›
        </span>
      </button>
      {note && (
        <p class={note.error ? "fd-error" : "fd-note fr-note"} role={note.error ? "alert" : "status"}>
          {note.text}
        </p>
      )}
      {status === "signIn" && (
        <div class="fp-empty">
          <p class="fd-note">{t("friends.signInAbout")}</p>
          <FdButton primary class="small" onClick={onSignIn}>
            {t("common.signIn")}
          </FdButton>
        </div>
      )}
      {status === "off" && <p class="fd-note fp-empty">{restLine("friends")}</p>}
      {/* (Your account or the list didn't load: why, with Try again, never "Loading…" for good. Dec 21.) */}
      {status === "unknown" && (accountFailed || trouble ? (
        <div class="fp-trouble">{accountFailed ? <AccountTrouble failed={accountFailed} /> : <AccountTrouble failed={trouble!} onRetry={loadFriends} lines={FRIENDS_TROUBLE} />}</div>
      ) : (
        <PageLoading />
      ))}
      {on && (
        <>
          <Requests id="fr-requests" list={state.requests.filter((r) => waiting.current!.has(r.id))} run={run} />
          <section class="fd-section" aria-labelledby="fp-online">
            <h2 class="fd-label" id="fp-online">
              {t("friends.onlineHead", { n: online.length })}
            </h2>
            {on && !state.friends.length && <p class="fd-note fp-empty">{t("friends.noneYetSearch")}</p>}
            {on && !!state.friends.length && !online.length && <p class="fd-note fp-empty">{t("friends.noneOfYours")}</p>}
            <div class="fr-list">
              {online.map((f) => (
                <FriendRow key={f.id} f={f}>
                  <VisitButton f={f} onNote={setNote} />
                  <InviteButton uid={f.id} onNote={setNote} greyed />
                </FriendRow>
              ))}
            </div>
          </section>
          <section class="fd-section" aria-labelledby="fp-offline">
            <h2 class="fd-label" id="fp-offline">
              {t("friends.offlineHead", { n: offline.length })}
            </h2>
            <div class="fr-list fp-offline">
              {offline.map((f) => (
                <FriendRow key={f.id} f={f}>
                  <InviteButton uid={f.id} onNote={setNote} greyed disabled={!f.hidden} title={mode && !f.hidden ? t("friends.inviteLater", { status: friendStatus(f) }) : undefined} />
                </FriendRow>
              ))}
            </div>
          </section>
        </>
      )}
      {/* (Invites, and requests that come in while the page is open, under the lists, Nov 11: nothing above them moves as they arrive.) */}
      {!!invites.length && (
        <section class="fd-section" aria-labelledby="fr-invites">
          <h2 class="fd-label" id="fr-invites">
            {t("friends.invitesHead")}
          </h2>
          <div class="fr-list">
            {invites.map((inv) => (
              <InviteRow key={`${inv.from}:${inv.at}`} inv={inv} onNote={setNote} />
            ))}
          </div>
        </section>
      )}
      {on && <Requests id="fr-requests-new" list={state.requests.filter((r) => !waiting.current!.has(r.id))} run={run} />}
      <div class="fp-foot">
        <button type="button" class="fd-row-link" disabled={!on} onClick={() => setMore(true)}>
          {t("friends.sentAndBlockedLink")}
        </button>
        <button type="button" class="fd-row-link" onClick={onSettings}>
          {t("friends.settingsLink")}
        </button>
      </div>
    </div>
  );
}

/** Friend requests to you, each with Accept and Decline (none: nothing). */
function Requests({ id, list, run }: { id: string; list: readonly FriendRequestEntry[]; run: (p: Promise<unknown>) => void }) {
  // (A long name in smaller text, beside Accept and Decline on a small phone.)
  const rows = useRef<HTMLElement>(null);
  useFitLines(rows, list.map((r) => r.name).join("\n"));
  if (!list.length) return null;
  return (
    <section class="fd-section" ref={rows} aria-labelledby={id}>
      <h2 class="fd-label" id={id}>
        {t("friends.requestsHead")}
      </h2>
      <div class="fr-list">
        {list.map((r) => (
          <div key={r.id} class="fr-row">
            <span class="fr-row-text">
              <PlayerName name={r.name} uid={r.id} class="fr-name" fit />
            </span>
            <span class="fr-row-actions">
              <FdButton primary class="small" onClick={() => run(answerFriend(r.id, true))}>
                {t("common.accept")}
              </FdButton>
              <FdButton class="small" onClick={() => run(answerFriend(r.id, false))}>
                {t("common.decline")}
              </FdButton>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * The search box and its results (GET /api/friends/search): it asks FRIENDS.searchDebounceMs after you stop typing, once there
 * are FRIENDS.searchMinChars characters. The results open in a box under it, over the page, always the same size (FRIENDS.searchMax
 * rows), so nothing on the page moves: greyed rows while the first answer comes, the last answer dimmed while the next one does.
 * A tap on a player opens their profile (Add Friend is there); ✕ or Escape clears it, a tap elsewhere closes the box. Greyed for a
 * guest who must sign in first, and while friends are off.
 */
function PlayerSearch({ on, signIn }: { on: boolean; signIn: boolean }) {
  const [q, setQ] = useState(keptSearch);
  const [open, setOpen] = useState(true);
  const [found, setFound] = useState<{ q: string; players: PlayerSearchEntry[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const term = q.trim();
  const ready = [...term].length >= FRIENDS.searchMinChars;
  useEffect(() => {
    keepSearch(q);
  }, [q]);
  useEffect(() => {
    if (!on || !ready) {
      setFound(null);
      setError(null);
      return;
    }
    const ask = new AbortController();
    const t = setTimeout(() => {
      findPlayers(term, ask.signal)
        .then((players) => {
          setFound({ q: term, players });
          setError(null);
        })
        .catch((e: Error) => {
          if (ask.signal.aborted) return;
          setFound({ q: term, players: [] });
          setError(e.message);
        });
    }, FRIENDS.searchDebounceMs);
    return () => {
      clearTimeout(t);
      ask.abort();
    };
  }, [term, on]);
  // (A tap anywhere else closes the box; the text stays, and a tap in the box opens it again.)
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);
  const clear = () => {
    setQ("");
    setOpen(true);
    input.current?.focus();
  };
  const waiting = ready && found?.q !== term;
  const label = t(signIn ? "friends.searchSignIn" : "friends.search");
  return (
    <div class="fp-search" ref={box}>
      <label class={`fp-box${on ? "" : " off"}`}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="M15 15l5 5" />
        </svg>
        <input
          ref={input}
          type="search"
          class="fp-input"
          placeholder={label}
          aria-label={t("friends.search")}
          autocomplete="off"
          spellcheck={false}
          enterKeyHint="search"
          maxLength={32}
          value={q}
          disabled={!on}
          onInput={(e) => {
            setQ(e.currentTarget.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              if (q) clear();
              else e.currentTarget.blur();
            }
          }}
        />
        <button type="button" class="fd-icon-btn fp-clear" aria-label={t("friends.clearSearch")} disabled={!q || !on} onClick={clear}>
          ✕
        </button>
      </label>
      {on && open && ready && (
        <div class="fp-results" role="region" aria-label={t("friends.found")} aria-busy={waiting}>
          {error ? (
            <p class="fd-error fp-results-note">{error}</p>
          ) : !found ? (
            Array.from({ length: 3 }, (_, i) => (
              <div key={i} class="fp-player fp-skel" aria-hidden="true">
                <span class="fp-skel-icon" />
                <span class="fp-skel-bar" />
              </div>
            ))
          ) : !found.players.length ? (
            <p class={`fd-note fp-results-note${waiting ? " stale" : ""}`}>{t("friends.noneFound", { q: found.q })}</p>
          ) : (
            found.players.map((p) => <PlayerResult key={p.id} p={p} stale={waiting} />)
          )}
        </div>
      )}
    </div>
  );
}

/** A player found: their icon, name and level; the whole row opens their profile. */
function PlayerResult({ p, stale }: { p: PlayerSearchEntry; stale: boolean }) {
  return (
    <button type="button" class={`fp-player${stale ? " stale" : ""}`} aria-label={t("friends.resultLabel", { name: p.name, n: p.level })} onClick={() => openProfile({ uid: p.id, name: p.name })}>
      <span class="fp-icon">
        <UserIcon icon={p.icon} />
      </span>
      <span class="fr-row-text">
        <span class="fp-name">{p.name}</span>
        <span class="fr-status">{t("common.level", { n: p.level })}</span>
      </span>
      <span class="fp-chev" aria-hidden="true">
        ›
      </span>
    </button>
  );
}

/** "Requests sent and blocked ›": the requests you sent (Cancel) and who you've blocked (Unblock), with Back to the friends page. */
function SentAndBlocked({ onBack, run, note }: { onBack: () => void; run: (p: Promise<unknown>) => void; note: { text: string; error: boolean } | null }) {
  // (A screen of its own: Back and the back gesture close it to Friends. Dec 21.)
  useInnerStep(onBack);
  const { state } = useFriends();
  if (!state) return null;
  return (
    <div class="fd-page fr-page fp-page">
      <header class="fd-page-head">
        <BackButton onClick={onBack} label={t("friends.backToFriends")} />
        <h1>{t("friends.sentAndBlocked")}</h1>
        <span class="fd-head-spacer" />
      </header>
      {note && (
        <p class={note.error ? "fd-error" : "fd-note fr-note"} role={note.error ? "alert" : "status"}>
          {note.text}
        </p>
      )}
      <section class="fd-section" aria-labelledby="fr-sent">
        <h2 class="fd-label" id="fr-sent">
          {t("friends.sentHead", { n: state.sent.length })}
        </h2>
        <div class="fr-list">
          {state.sent.map((r) => (
            <div key={r.id} class="fr-row">
              <span class="fr-row-text">
                <PlayerName name={r.name} uid={r.id} class="fr-name" />
              </span>
              <span class="fr-row-actions">
                <FdButton class="small" onClick={() => run(cancelFriendRequest(r.id))}>
                  {t("common.cancel")}
                </FdButton>
              </span>
            </div>
          ))}
        </div>
      </section>
      <section class="fd-section" aria-labelledby="fr-blocked">
        <h2 class="fd-label" id="fr-blocked">
          {t("friends.blockedHead", { n: state.blocked.length })}
        </h2>
        <div class="fr-list">
          {state.blocked.map((b) => (
            <div key={b.id} class="fr-row">
              <span class="fr-row-text">
                <PlayerName name={b.name} uid={b.id} class="fr-name" />
              </span>
              <span class="fr-row-actions">
                <FdButton class="small" onClick={() => run(unblockPlayer(b.id))}>
                  {t("friends.unblock")}
                </FdButton>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Online: shown as online and not hiding it. Everyone else, hiding it included, is in Offline. */
export const friendGroups = (friends: FriendEntry[]) => ({ online: friends.filter((f) => f.online && !f.hidden), offline: friends.filter((f) => !f.online || f.hidden) });
