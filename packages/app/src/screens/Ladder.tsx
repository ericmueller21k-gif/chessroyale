import { rankShown } from "../rank-words.ts";
import { t, num } from "../i18n/index.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { PageLoading } from "../components/PageLoading.tsx";
import { LADDER, PLAYER_COUNTS, type LadderAnswer, type LadderMode, type LadderRow, type RankView } from "@chessroyale/core";
import { account, playerName } from "../account.ts";
import { BackButton, DressedPawn } from "../components/FrontDoor.tsx";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { NO_ROWS, cameBack, firstLadderMode, keptLadder, ladderModeOf, loadLadder, openFromLadder, placeText, placementLine, recordLine, showLadderMode, totalLine, winPct } from "../ladder.ts";
import { MODES, chosenHomeMode } from "./Home.tsx";
import { worded } from "../lazy.tsx";
import { useAskAgain } from "../ask-again.ts";
import "../ladder.css";

/**
 * The season ladder (/ladder; Eric, Nov 25: "a ladder board for all rank modes for the current season"; on the mockup: "Looks
 * great mockup should be scrollable to the top 200"; docs/decisions/2026-11-25-ladder.md). From the top, fixed: Back and "Ladder",
 * the season and how many are ranked, a tab per ranked mode in home's RANKED row's order (50 v 50 · 1 v 1 · Squads; R2, Dec 5: each
 * its own ladder, the one picked from `?mode=`, else home's pick, else 1 v 1; a tap picks another, as `?mode=` on /ladder), the columns'
 * names (50 v 50 and Squads: 1st places in W – L's place, a 1st-place share in the streak's). Then the
 * list, the only part that scrolls: the top LADDER.size, one scroll, place (the top three a medal), their head, name and rank (the
 * tier's color), the emblem, W – L and win %; on a computer also games and streak. At the foot, always: your own row (your exact
 * place, wherever it is), or how many placement games are left, or Sign in. A row's tap opens that player's profile (yours too, as
 * others see it), whose Back comes to the same list at the same place (ladder.ts cameBack). While it loads: the loading view in the
 * list's box (PageLoading), which keeps its size. Classes start with `ld-`.
 */

function LadderPage({ onBack, onSignIn }: { onBack: () => void; onSignIn: () => void }) {
  // (Back from a profile a row opened: how far down the list was, and the answer it showed if that's under a minute old, else asked again.)
  const [back] = useState(cameBack);
  const [mode, setMode] = useState<LadderMode>(() => firstLadderMode(chosenHomeMode(), back !== null));
  const [answer, setAnswer] = useState<LadderAnswer | null>(() => (back === null ? null : keptLadder(mode)));
  const [failed, setFailed] = useState(false);
  const [asks, setAsks] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  // (No address of its own here: the side menu and home's LADDER set /ladder (App's nav.ladder); over the town it stays /town.)
  useEffect(() => {
    if (answer && answer.mode === mode) return;
    let live = true;
    loadLadder(mode)
      .then((a) => live && setAnswer(a))
      .catch((e: unknown) => {
        if (!live) return;
        setFailed(true);
        // (Asked again by itself: said once.)
        if (failed) return;
        // (A mode's ladder while its rank rests answers 404 with its reason.)
        if (e instanceof Error && e.message && e.message !== NO_ROWS) setNote(e.message);
      });
    return () => {
      live = false;
    };
  }, [asks, mode]);
  useAskAgain(failed, () => setAsks((n) => n + 1));
  const pick = (m: LadderMode) => {
    if (m === mode) return;
    showLadderMode(m);
    if (list.current) list.current.scrollTop = 0;
    // (Another mode's kept answer at once, else its greyed rows while it loads: the page keeps its shape.)
    setAnswer(keptLadder(m));
    // (A note from the mode left behind (a resting mode's reason) isn't this one's: #1258's review, N5.)
    setNote(null);
    setFailed(false);
    setMode(m);
  };
  const modeName = t(MODES.find((m) => ladderModeOf(m.id) === mode)!.label);
  const places = mode !== "1v1";
  // (Back from a profile: the list where it was, on the rows' first frame, whether they were kept or asked again.)
  const scrollTo = useRef(back);
  useLayoutEffect(() => {
    if (answer && scrollTo.current !== null && list.current) {
      list.current.scrollTop = scrollTo.current;
      scrollTo.current = null;
    }
  }, [answer]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(t);
  }, [note]);
  const you = answer?.you ?? null;
  const mine = you && !("placement" in you) ? you.uid : null;
  // (Your own row is already in the list, fresh, wherever you are in it: the server's ladderFor.)
  const rows = answer?.rows ?? null;
  // (Yours as others see it, like anyone's: its Back comes here, not to your own profile page.)
  const open = (r: LadderRow) => openFromLadder({ uid: r.uid, name: r.name }, list.current?.scrollTop ?? 0);
  return (
    <div class="fd-page ld">
      <header class="fd-page-head ld-head">
        <BackButton onClick={onBack} />
        <h1>{t("ladder.title")}</h1>
        <span class="fd-head-spacer" />
      </header>
      <div class="ld-season">
        <strong>{t("common.season", { n: answer?.season ?? LADDER.season })}</strong>
        {/* (How many are ranked: hidden while PLAYER_COUNTS.show is off, Eric, Nov 29; the line is just "SEASON 1".) */}
        {PLAYER_COUNTS.show && <span class="ld-total">{answer ? totalLine(answer.total) : t("common.loading")}</span>}
      </div>
      <div class="ld-tabs" role="tablist" aria-label={t("ladder.mode")}>
        {MODES.map((m) => {
          const id = ladderModeOf(m.id);
          return (
            <button key={m.id} type="button" role="tab" data-mode={m.id} aria-selected={id === mode} class={id === mode ? "on" : ""} onClick={() => pick(id)}>
              {t(m.label)}
              <span>{t("common.ranked")}</span>
            </button>
          );
        })}
      </div>
      <div class="ld-cols" aria-hidden="true">
        <span class="ld-c-place">#</span>
        <span class="ld-c-player">{t("common.player")}</span>
        <span class="ld-c-wide">{t(places ? "ladder.matches" : "ladder.games")}</span>
        <span class="ld-c-wide">{t(places ? "ladder.firstShare" : "ladder.streak")}</span>
        <span class="ld-c-rec">{t(places ? "ladder.firsts" : "ladder.record")}</span>
      </div>
      <div
        ref={list}
        class={`ld-list${rows ? "" : " ld-loading"}`}
        role="list"
        aria-label={t("ladder.list", { n: answer?.season ?? LADDER.season, mode: modeName })}
        aria-busy={rows ? undefined : true}
      >
        {rows ? (
          rows.length ? (
            rows.map((r) => (
              <div key={r.uid} class="ld-item" role="listitem">
                <Row r={r} you={r.uid === mine} places={places} onOpen={open} />
              </div>
            ))
          ) : (
            <p class="ld-empty">{t(places ? "ladder.emptyMatches" : "ladder.emptyGames", { mode: modeName })}</p>
          )
        ) : failed ? (
          <div class="ld-empty">
            <p>{t("ladder.failed")}</p>
            <button type="button" class="fd-btn" onClick={() => (setFailed(false), setAsks((n) => n + 1))}>
              {t("common.retry")}
            </button>
          </div>
        ) : (
          <PageLoading />
        )}
      </div>
      <div class="ld-mine" aria-label={t("ladder.yourPlace")}>
        {!answer ? (
          <div class="ld-row ld-pin ld-ghost" aria-hidden="true" />
        ) : you === null ? (
          <div class="ld-row ld-pin ld-placing ld-guest">
            <span class="ld-place">–</span>
            <span class="ld-who">
              <strong class="ld-name">{t("ladder.yourPlace")}</strong>
              <span class="ld-sub">{t("ladder.signIn")}</span>
            </span>
            <button type="button" class="fd-btn primary ld-signin" onClick={onSignIn}>
              {t("common.signIn")}
            </button>
          </div>
        ) : "placement" in you ? (
          <div class="ld-row ld-pin ld-placing">
            <span class="ld-place">–</span>
            <Head look={account().profile?.locker?.look} />
            <span class="ld-who">
              <strong class="ld-name">
                <span class="ld-name-text">{playerName()}</span>
                <span class="ld-tag">{t("common.you")}</span>
              </strong>
              <span class="ld-sub">{placementLine(you.placement, places)}</span>
            </span>
            <span class="ld-badge" aria-hidden="true">
              {you.placement.played}/{you.placement.of}
            </span>
          </div>
        ) : (
          <Row r={you} you pin places={places} onOpen={open} />
        )}
      </div>
      {note && (
        <p key={note} class="ld-note" role="status">
          {note}
        </p>
      )}
    </div>
  );
}

export const LadderScreen = worded(LadderPage, ["ladder"], <PageLoading />);

function Head({ look }: { look?: LadderRow["look"] }) {
  return (
    <span class="ld-face">
      <DressedPawn size="seat" look={look} />
    </span>
  );
}

function Place({ n }: { n: number }) {
  if (n <= 3)
    return (
      <span class={`ld-place ld-medal m${n}`} aria-label={t("ladder.place", { n })}>
        {n}
      </span>
    );
  return <span class={`ld-place${n >= 1000 ? " long" : ""}`}>{num(n)}</span>;
}

/**
 * A player's row: a button (it opens their profile), in the list inside its `listitem`, pinned on its own. `places`: a 50 v 50 or Squads
 * ladder's, its record 1st places of its matches.
 */
function Row({ r, you = false, pin = false, places = false, onOpen }: { r: LadderRow; you?: boolean; pin?: boolean; places?: boolean; onOpen: (r: LadderRow) => void }) {
  const games = places ? r.games : r.wins + r.losses + r.draws;
  const record = places ? String(r.wins) : recordLine(r);
  const share = places ? (r.games > 0 ? `${Math.round((100 * r.wins) / r.games)}%` : "–") : winPct(r);
  return (
    <button
      type="button"
      class={`ld-row${r.place <= 3 ? ` top t${r.place}` : ""}${you ? " you" : ""}${pin ? " ld-pin" : ""}`}
      data-uid={r.uid}
      aria-label={t(you ? "ladder.rowYou" : "ladder.row", { place: placeText(r.place), name: r.name, rank: rankShown(r.rank), record: places ? t("ladder.firstsIn", { wins: r.wins, n: r.games }) : recordLine(r) })}
      onClick={() => onOpen(r)}
    >
      <Place n={r.place} />
      <Head look={r.look} />
      <span class="ld-who">
        <strong class="ld-name">
          <span class="ld-name-text">{r.name}</span>
          {you && <span class="ld-tag">{t("common.you")}</span>}
        </strong>
        <RankWords rank={r.rank} />
      </span>
      <RankEmblem rank={r.rank} class="ld-emblem" />
      <span class="ld-wide">{games}</span>
      <span class="ld-wide">{places ? share : r.streak > 0 ? t("ladder.streakOf", { n: r.streak }) : "–"}</span>
      <span class="ld-rec">
        <strong class={record.length > 9 ? "longest" : record.length > 8 ? "long" : undefined}>{record}</strong>
        <span>{places ? t("ladder.of", { n: r.games }) : share}</span>
      </span>
    </button>
  );
}

function RankWords({ rank }: { rank: RankView }) {
  return (
    <span class="ld-rank" style={{ "--tier": rank.color }}>
      {rankShown(rank)}
    </span>
  );
}
