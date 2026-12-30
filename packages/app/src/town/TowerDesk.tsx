import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { BATTLE_TOWER, TOWER_PARTY } from "@chessroyale/core";
import { Confirm } from "../components/MatchMenu.tsx";
import { InviteSheet } from "../components/Friends.tsx";
import { PARTY_COLORS } from "../board/logic.ts";
import { useRedrawOn } from "../hooks.ts";
import { TOWER_WORDS, livesLeftWords, livesOf, loadKept, settle, squadHeadsUp, towerApi, type RunKind, type TowerState } from "../tower.ts";
import { account } from "../account.ts";
import { adminTools } from "../admin-tools.ts";
import { maiaEarly } from "../boss-brain.ts";
import { TowerHearts } from "../components/TowerHearts.tsx";
import { addTowerBot, joinTowerPartyAnswer, leaderAway, leaveTowerParty, makeTowerParty, onTowerParty, openTowerParties, openTowerParty, planWaiting, planWords, towerParty, type OpenParty } from "../tower-party.ts";
import { chatTestRoom } from "./chat-net.ts";
import { Fit, useFitLines } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import "../tower.css";

/** What the tutorial's desk shows in place of the server's answers (TowerDesk `standIn`). */
export interface DeskStandIn {
  state: TowerState;
  parties: readonly OpenParty[];
}

/** The clerk's card's lives line, capitalized ("2 lives left", "No lives left", Eric, Nov 21). */
const capitalLine = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The Battle Tower's clerk's card (PR 11b, Eric, Nov 19: "you walk into the battle tower, you talk to the clerk, you start a match"): the
 * only way into the climb. Its three ways to climb, always shown (Eric, Nov 20: "there should be a solo mode, and then there have an
 * invite friends, or another option, which is like basically like open party"; docs/decisions/2026-11-20-tower-party.md):
 * - **Solo** (today's): Start, or "Continue: floor N", and a small "End run" that asks first and ends it, starting none (Eric, Dec 11; it was
 *   "Start over", which started a new run and sent you up); beside it, "Alone: floor N", your party
 *   climb played on by yourself (from then on solo: Eric, "you can continue on your own, but it's just solo from that point forward").
 * - **Invite friends**: a party (made the first time) and your friends list to invite from.
 * - **Open your own party**: a party, and its line in the town's chat ("Ann is looking for 3 more to climb the Battle Tower", with "Go to the
 *   tower", which brings a player here, by the clerk).
 * Under them, the parties open to newcomers now (Eric, Nov 20: "you should be able to click on the clerk and see the parties and like which
 * ones you could join"): each one's leader, how many are in it ("2/4") and Join; a box of one size whatever it holds (it scrolls inside),
 * "No open parties right now." when there are none.
 * The panel under them holds the same things, in the same places, whatever you're doing (Eric's "nothing hidden": the review of #835,
 * finding 11): the party's four seats (each other member's Kick: the leader's, greyed during a floor), the line saying what START does
 * (`plan`) or how your climb stands, READY or START and Leave party, then your solo climb (its lives and floors lost: Nov 20; Continue or
 * Start, End run, Alone). What doesn't apply now shows greyed: the party's half until you're in one, the solo half while you are.
 * `onOpen`: the card has just opened (what the clerk is saying ends: Dec 24). `onGo`: a floor of yours is ready, you walk into the elevator (Town.tsx).
 * `standIn`: the tutorial's desk (tutorial/tower/): its climb and open parties given, nothing asked of the server, kept or changed, and no
 * party of yours in it.
 */
export function TowerDesk({ onGo, onBest, onOpen, standIn }: { onGo: (kind: RunKind) => void; onBest: (best: number) => void; onOpen?: () => void; standIn?: DeskStandIn }) {
  const [st, setSt] = useState<TowerState | null>(null);
  const [busy, setBusy] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ kind: "over"; floor: number; extra: boolean } | { kind: "ready" | "start"; heading: string; note: string; headsUp?: true } | { kind: "kick"; id: string; name: string } | null>(null);
  const [inviting, setInviting] = useState(false);
  /** The squad heads-up (Dec 4: squadHeadsUp), with what its go button does, and its "Don't show this again" box. */
  const [heads, setHeads] = useState<{ go: string; then: () => void } | null>(null);
  const [never, setNever] = useState(false);
  /**
   * The parties open to newcomers (null: not read yet), read as the card opens and every TOWER_PARTY.listPollMs while it shows; `message`,
   * why you can't join one (a guest where signing in is set up), shown in the list's box, and then it isn't read again while the card shows.
   */
  const [opens, setOpens] = useState<{ parties: OpenParty[]; message: string | null } | null>(null);
  useEffect(maiaEarly, []);
  useLayoutEffect(() => onOpen?.(), []);
  useEffect(() => {
    if (standIn) return setOpens({ parties: [...standIn.parties], message: null });
    let live = true;
    const read = () =>
      void openTowerParties(chatTestRoom() ?? undefined).then((l) => {
        if (!live || !l) return;
        setOpens(l);
        if (l.message) clearInterval(poll);
      });
    const poll = setInterval(read, TOWER_PARTY.listPollMs);
    read();
    return () => {
      live = false;
      clearInterval(poll);
    };
  }, []);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  useRedrawOn(onTowerParty);
  const load = async () => {
    if (standIn) return (setBusy(false), setSt(standIn.state));
    setBusy(true);
    const kept = loadKept();
    if (kept?.done) {
      const end = await settle(kept);
      if (end.error && alive.current) setNote(end.error);
    }
    const s = await towerApi.state();
    if (!alive.current) return;
    setBusy(false);
    if (!s.ok) return setNote(s.body.message ?? TOWER_WORDS.offline);
    setSt(s.body);
    onBest(s.body.best.solo);
  };
  useEffect(() => void load(), []);
  /** A new run, then up the elevator. One open already (begun on another device): its words, and the card read again (Continue, End run). */
  const start = async () => {
    if (standIn) return onGo("solo");
    setBusy(true);
    setNote(null);
    const a = await towerApi.newRun(false);
    if (!alive.current) return;
    setBusy(false);
    if (a.ok) return onGo("solo");
    setNote(a.body.message ?? TOWER_WORDS.offline);
    if (a.status === 409 && a.body.run) void load();
  };
  /** End run (Dec 11): the run ends and nothing starts; you stay by the clerk, the card read again (Start). Ended already: read again too. */
  const endRun = async () => {
    if (standIn) return;
    setBusy(true);
    setNote(null);
    const a = await towerApi.endRun();
    if (!alive.current) return;
    if (!a.ok && a.status !== 404) {
      setBusy(false);
      return setNote(a.body.message ?? TOWER_WORDS.offline);
    }
    await load();
  };
  /** Into a party (made the first time). False: it couldn't be (its words shown). */
  const party = async (): Promise<boolean> => {
    if (standIn) return false;
    if (towerParty()) return true;
    setBusy(true);
    setNote(null);
    const err = await makeTowerParty();
    if (!alive.current) return false;
    setBusy(false);
    if (err !== null) setNote(err || null);
    return err === null;
  };
  /** A press of yours: the party's last refusal (its words on the plan line) is answered. */
  const fresh = () => {
    const live = towerParty();
    if (live) live.error = null;
  };
  /**
   * Others into your climb (Invite friends, Open your own party, Add a bot): first the squad heads-up when it's due (your solo climb past
   * floor 10, still solo, and the party would be yours to lead: Dec 4).
   */
  const headsUpFirst = (go: string, then: () => void) => {
    if ((!towerParty() || towerParty()!.isLeader) && squadHeadsUp.due(st?.runs.solo)) {
      setNever(false);
      return setHeads({ go, then });
    }
    then();
  };
  const invite = () =>
    headsUpFirst(t("tower.inviteAnyway"), async () => {
      fresh();
      if (await party()) setInviting(true);
    });
  const open = () =>
    headsUpFirst(t("tower.inviteAnyway"), async () => {
      fresh();
      if (await party()) openTowerParty(chatTestRoom() ?? undefined);
    });
  /** An admin's bot in the next free seat (Dec 4, for playtests): the party made first if there isn't one. */
  const addBot = () =>
    headsUpFirst(t("tower.inviteAnyway"), async () => {
      fresh();
      if (await party()) addTowerBot();
    });
  /** Join from the list: seated once the party welcomes you; turned away, its words on the line. */
  const joinOpen = async (code: string) => {
    if (standIn) return;
    setBusy(true);
    setNote(null);
    const words = await joinTowerPartyAnswer(code);
    if (!alive.current) return;
    setBusy(false);
    setNote(words);
    void openTowerParties(chatTestRoom() ?? undefined).then((l) => alive.current && l && setOpens(l));
  };
  const run = st?.runs.solo ?? null;
  const copy = st?.runs.party ?? null;
  const p = standIn ? null : towerParty();
  const view = p?.party ?? null;
  const me = p?.me ?? null;
  const leading = !!p?.isLeader;
  const full = (view?.members.length ?? 0) >= TOWER_PARTY.max;
  const plan = planWords(view?.tower?.plan, p?.memberId ?? null, undefined, leaderAway(view));
  const waiting = view ? view.members.filter((m) => m.id !== view.leaderId && m.connected && !m.ready) : [];
  // (Your party copy under way with your party: its floor is the room's; played alone: the clerk's Continue picks it up.)
  const copyBusy = !!copy?.fight?.lobby;
  const seats = Array.from({ length: TOWER_PARTY.max }, (_, seat) => view?.members.find((m) => m.seat === seat) ?? null);
  // (A floor of the party's under way: no Kick until it ends (the director's call on the review of #835, finding 6).)
  const floorOn = !!view?.tower?.floor;
  // (Admins' bots, Dec 4: TOWER_PARTY.botsForAll opens them to everyone; the server checks it again.)
  const botsHere = TOWER_PARTY.botsForAll || adminTools();
  const firstFree = seats.findIndex((m) => !m);
  // (A long name whole in its seat: the seat's gaps, then smaller letters, 11 px at the least, then a second row, broken between words. Dec 24.)
  const seatList = useRef<HTMLUListElement>(null);
  useFitLines(seatList, JSON.stringify([t("tower.openSeat"), p?.memberId, view?.leaderId, seats.map((m) => m && [m.name, m.id, m.ready])]), 11, true);
  const readyOrStart = (confirmed = false) => {
    if (!p) return;
    fresh();
    if (leading) {
      // (The squad heads-up only while it's due for your climb: Dec 4, squadHeadsUp.)
      const asks = plan.ask && (!plan.ask.headsUp || (st ? squadHeadsUp.due(st.runs.solo) : squadHeadsUp.on()));
      if (asks && !confirmed) {
        setNever(false);
        return setAsk({ kind: "start", ...plan.ask! });
      }
      return p.start(confirmed);
    }
    if (!me?.ready && plan.ask && !confirmed) return setAsk({ kind: "ready", ...plan.ask });
    p.ready(!me?.ready);
  };
  const soloNote = st
    ? copy && copyBusy
      ? t("tower.partyOnFloor", { floor: copy.floor })
      : run
        ? t("tower.runSaved")
        : copy
          ? t("tower.partyClimbOn", { floor: copy.floor })
          : TOWER_WORDS.climb()
    : t("tower.readingClimb");
  const status = p ? (p.error ?? note ?? (plan.ok && leading && waiting.length ? planWaiting(plan.line, waiting.length) : plan.line || t("tower.joining"))) : (note ?? soloNote);
  return (
    <div class="tw-desk">
      <div class="tw-desk-ways" data-tut="tower-ways" role="group" aria-label={t("tower.howToClimb")}>
        <button type="button" class={`tw-way${p ? "" : " on"}`} aria-pressed={!p} disabled={!!p} title={p ? t("tower.leaveForSolo") : undefined}>
          {t("tower.solo")}
        </button>
        <button type="button" class="tw-way" disabled={busy || (!!p && full)} onClick={() => void invite()}>
          {t("tower.inviteFriends")}
        </button>
        <button type="button" class={`tw-way${view?.tower?.open ? " on" : ""}`} aria-pressed={!!view?.tower?.open} disabled={busy || (!!p && (!leading || full || !!view?.tower?.open || !!view?.tower?.closed || floorOn))} onClick={() => void open()}>
          {t("tower.openOwnParty")}
        </button>
      </div>
      {/* (The parties open to newcomers: one box whatever it holds, scrolling inside; your own shows "Joined", the others' Join greyed while you're in a party.) */}
      <div class="tw-open" data-tut="tower-open" role="group" aria-label={t("tower.openParties")}>
        <p class="tw-open-head">{t("tower.openParties")}</p>
        <ul class="tw-open-list">
          {opens === null ? (
            <li class="tw-open-none">{t("tower.readingParties")}</li>
          ) : !opens.parties.length ? (
            <li class="tw-open-none">{opens.message ?? t("tower.noParties")}</li>
          ) : (
            opens.parties.map((o) => (
              <li key={o.code} class="tw-open-row">
                <span class="tw-open-name">{o.leader}</span>
                <span class="tw-open-n">
                  {o.members}/{o.max}
                </span>
                <button type="button" class="tw-open-join" aria-label={t(p?.code === o.code ? "tower.joinedNamed" : "tower.joinNamed", { name: o.leader })} disabled={busy || !!p || o.members >= o.max} onClick={() => void joinOpen(o.code)}>
                  <span class="tw-open-size" aria-hidden="true">
                    <Fit k="tower.joined" />
                  </span>
                  <span>
                    <Fit k={p?.code === o.code ? "tower.joined" : "tower.join"} />
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
      <div class={`tw-desk-panel${p ? " in-party" : " solo"}`}>
        <ul class="tw-seats" ref={seatList} aria-label={t("tower.yourParty")}>
          {seats.map((m, seat) => (
            <li key={seat} class={`tw-seat${m ? "" : " free"}${m && !m.connected ? " away" : ""}${!m && botsHere && seat === firstFree ? " botable" : ""}`} style={{ "--pt-c": PARTY_COLORS[seat] ?? PARTY_COLORS[0] }}>
              <span class="tw-seat-dot" aria-hidden="true" />
              {/* (An admin's first free seat is their Add a bot: Dec 4. Everyone else's reads "Open seat".) */}
              {!m && botsHere && seat === firstFree ? (
                <button type="button" class="tw-seat-bot" disabled={busy || (!!p && !leading) || floorOn} onClick={() => addBot()}>
                  <Fit k="tower.addBot" />
                </button>
              ) : (
                <span class="tw-seat-name" data-fit="two">{!m ? t("tower.openSeat") : m.id === p?.memberId ? t("tower.nameYou", { name: m.name }) : m.name}</span>
              )}
              {m && (m.id === view?.leaderId ? <span class="tw-seat-mark" aria-label={t("tower.leader")}>★</span> : m.ready ? <span class="tw-seat-mark" aria-label={t("tower.isReady")}>✓</span> : null)}
              {/* (Kick: on each other member's seat, the leader's to press, greyed during a floor; asked first: they never come back in.) */}
              {m && p && m.id !== p.memberId && m.id !== view?.leaderId && (
                <button type="button" class="tw-kick" aria-label={t("tower.kickNamed", { name: m.name })} disabled={!leading || floorOn} onClick={() => setAsk({ kind: "kick", id: m.id, name: m.name })}>
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
        <p class="town-card-text tw-desk-note tw-plan" role="status">
          {status}
        </p>
        {/* (Its words apart from your own climb's Start under it, Dec 24: a new player read a gray START over a gold Start as two of one button.) */}
        <div class="tw-desk-row tw-party-go">
          <button type="button" class="town-btn primary" disabled={!p || !view || !plan.ok || (leading && waiting.length > 0)} aria-pressed={p && !leading ? !!me?.ready : undefined} onClick={() => readyOrStart()}>
            <Fit k={p && !leading ? (me?.ready ? "tower.readyDone" : "tower.ready") : "tower.startTogether"} />
          </button>
          <button type="button" class="town-btn tw-over" disabled={!p} onClick={() => (leaveTowerParty(), void load())}>
            <Fit k="tower.leaveParty" />
          </button>
        </div>
        {/* (Your solo climb, greyed while you're in a party: Leave party first. Its lives and floors lost always on their line (Nov 20).) */}
        <p class="tw-desk-lives" data-tut="tower-lives" data-tower-lives={run ? livesOf(run.lives) : BATTLE_TOWER.lives}>
          <TowerHearts lives={run ? livesOf(run.lives) : BATTLE_TOWER.lives} />
          <span>{!run ? TOWER_WORDS.livesAClimb() : capitalLine(livesLeftWords(livesOf(run.lives)))}</span>
        </p>
        {run ? (
          <button type="button" class="town-btn primary tw-solo-go" data-tut="tower-go" disabled={busy || !!p} onClick={() => onGo("solo")}>
            <Fit k="tower.continueFloor" vars={{ floor: run.floor }} />
          </button>
        ) : (
          <button type="button" class="town-btn primary tw-solo-go" data-tut="tower-go" disabled={busy || !st || !!p} onClick={() => void start()}>
            <Fit k="tower.start" />
          </button>
        )}
        <div class="tw-desk-row">
          <button type="button" class="town-btn tw-over" disabled={busy || !run || !!p} onClick={() => run && setAsk({ kind: "over", floor: run.floor, extra: !!run.extra })}>
            <Fit k="tower.endRun" />
          </button>
          <button type="button" class="town-btn tw-over" disabled={busy || !copy || copyBusy || !!p} title={copy ? undefined : t("tower.noPartyClimb")} onClick={() => onGo("party")}>
            {copy ? <Fit k="tower.aloneFloor" vars={{ floor: copy.floor }} /> : <Fit k="tower.alone" />}
          </button>
        </div>
      </div>
      {/* (Over the whole page, not inside the card: the card is placed by a transform.) */}
      {ask &&
        createPortal(
          // (A tap outside the squad heads-up is its Cancel, keeping a ticked "Don't show this again" as the invite's does: the review of
          // #1242, finding 9.)
          <div
            class="mm-scrim"
            onClick={() => {
              if ("headsUp" in ask && ask.headsUp) squadHeadsUp.no(never);
              setAsk(null);
            }}
          >
            {ask.kind === "over" ? (
              <Confirm heading={TOWER_WORDS.endAsk(ask.floor)} note={TOWER_WORDS.end(ask.extra)} go={t("tower.endRun")} onCancel={() => setAsk(null)} onGo={() => (setAsk(null), void endRun())} />
            ) : ask.kind === "kick" ? (
              <Confirm heading={t("tower.kickAsk", { name: ask.name })} note={t("tower.kickNote")} go={t("tower.kick")} onCancel={() => setAsk(null)} onGo={() => (setAsk(null), fresh(), p?.kick(ask.id))} />
            ) : ask.headsUp ? (
              <Confirm
                heading={ask.heading}
                note={ask.note}
                go={t("tower.startAnyway")}
                never={{ on: never, set: setNever }}
                onCancel={() => (squadHeadsUp.no(never), setAsk(null))}
                onGo={() => (squadHeadsUp.yes(st?.runs.solo, never), setAsk(null), readyOrStart(true))}
              />
            ) : (
              <Confirm heading={ask.heading} note={ask.note} go={t(ask.kind === "start" ? "tower.start" : "tower.readyGo")} onCancel={() => setAsk(null)} onGo={() => (setAsk(null), readyOrStart(true))} />
            )}
          </div>,
          document.body,
        )}
      {heads &&
        createPortal(
          <div class="mm-scrim" onClick={() => (squadHeadsUp.no(never), setHeads(null))}>
            <Confirm
              heading={TOWER_WORDS.squadHeading}
              note={TOWER_WORDS.squadNote}
              go={heads.go}
              never={{ on: never, set: setNever }}
              onCancel={() => (squadHeadsUp.no(never), setHeads(null))}
              onGo={() => {
                squadHeadsUp.yes(st?.runs.solo, never);
                setHeads(null);
                heads.then();
              }}
            />
          </div>,
          document.body,
        )}
      {inviting &&
        p &&
        createPortal(
          <InviteSheet
            onClose={() => setInviting(false)}
            party={{ inParty: new Set(view?.members.flatMap((m) => (m.uid ? [m.uid] : [])) ?? []), invited: new Set(), full, line: t("tower.inviteLine", { n: TOWER_PARTY.max - 1 }) }}
          />,
          document.body,
        )}
    </div>
  );
}

/**
 * Your party's way up from the floor room (Nov 20): back from a floor it won, the elevator's card is the party's START (the leader's, once
 * everyone's READY) or your READY, with what START does (`plan`: on to its floor, or a new climb when the party changed; asked first when
 * it ends your climb or takes it back floors). The leader's button says where START goes, from the plan (the review of #835, finding 10).
 */
export function TowerPartyUp() {
  const [ask, setAsk] = useState<{ kind: "ready" | "start"; heading: string; note: string; headsUp?: true } | null>(null);
  const [never, setNever] = useState(false);
  useRedrawOn(onTowerParty);
  const p = towerParty();
  const view = p?.party ?? null;
  const leading = !!p?.isLeader;
  const me = p?.me ?? null;
  const plan = planWords(view?.tower?.plan, p?.memberId ?? null, undefined, leaderAway(view));
  const waiting = view ? view.members.filter((m) => m.id !== view.leaderId && m.connected && !m.ready) : [];
  const go = (confirmed = false) => {
    if (!p) return;
    p.error = null;
    // (The squad heads-up while it shows for this account: Dec 4. Your climb won here with others is still solo, or it wouldn't ask.)
    if (plan.ask && !confirmed && (leading || !me?.ready) && (!plan.ask.headsUp || squadHeadsUp.on())) {
      setNever(false);
      return setAsk({ kind: leading ? "start" : "ready", ...plan.ask });
    }
    if (leading) p.start(confirmed);
    else p.ready(!me?.ready);
  };
  const word = leading ? plan.up : t(me?.ready ? "tower.readyDone" : "tower.ready");
  return (
    <>
      <button type="button" class="town-btn primary" disabled={!view || !plan.ok || (leading && waiting.length > 0)} aria-pressed={leading ? undefined : !!me?.ready} onClick={() => go()}>
        {word}
      </button>
      <p class="town-card-text" role="status">
        {p?.error ?? (leading && plan.ok && waiting.length ? t("tower.waitingFor", { names: waiting.map((w) => w.name).join(", ") }) : plan.line || t("tower.joiningParty"))}
      </p>
      {ask &&
        createPortal(
          // (A tap outside the squad heads-up is its Cancel, as above.)
          <div
            class="mm-scrim"
            onClick={() => {
              if (ask.headsUp) squadHeadsUp.no(never);
              setAsk(null);
            }}
          >
            {ask.headsUp ? (
              <Confirm
                heading={ask.heading}
                note={ask.note}
                go={t("tower.startAnyway")}
                never={{ on: never, set: setNever }}
                onCancel={() => (squadHeadsUp.no(never), setAsk(null))}
                onGo={() => (squadHeadsUp.yes(null, never), setAsk(null), go(true))}
              />
            ) : (
              <Confirm heading={ask.heading} note={ask.note} go={t(ask.kind === "start" ? "tower.start" : "tower.readyGo")} onCancel={() => setAsk(null)} onGo={() => (setAsk(null), go(true))} />
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
