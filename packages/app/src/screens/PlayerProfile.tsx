import { Fit } from "../components/Fit.tsx";
import { t, locale, type Key } from "../i18n/index.ts";
import { useEffect, useRef, useState } from "preact/hooks";
import { useKeyboardRoom } from "../keyboard-room.ts";
import { PageLoading } from "../components/PageLoading.tsx";
import { BOSS_TIERS, pawnColorOf, rankView, sideOfPawn } from "@chessroyale/core";
import { guestTap } from "../signup-prompt.ts";
import { BackStep } from "../back-steps.ts";
import { useEscape, useRedrawOn } from "../hooks.ts";
import { BackButton, DressedPawn, FdButton, GearIcon, RatingPill } from "../components/FrontDoor.tsx";
import { DuelRankPill, RankTap } from "../components/DuelRankPill.tsx";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { yourRankShown } from "../ranked.ts";
import { IconEditor, UserIcon } from "../components/PixelIcon.tsx";
import { SignIn } from "../components/SignIn.tsx";
import { QuickChatPicks } from "../components/ChatPicks.tsx";
import { FriendsBadge } from "../components/Friends.tsx";
import { Recent, TowerBests, Wearing } from "../components/ProfileParts.tsx";
import { friendsBadge, useFriends } from "../friends.ts";
import { account, failureOf, fetchProfile, limitedGuest, onAccountChange, updateProfile, type AccountFailure, type Profile, type PublicProfile } from "../account.ts";
import { AccountTrouble } from "../components/AccountTrouble.tsx";
import { openProfile, type ProfileTarget } from "../profile-nav.ts";
import { nth } from "../public-profile.ts";
import { PublicProfileScreen } from "./PublicProfile.tsx";
import { worded } from "../lazy.tsx";
import { ProfileCoinLine } from "./Coins.tsx";

/** "Online now", or when they were last seen. */
function seenLine(p: PublicProfile, now = Date.now()): string {
  if (p.hidden) return t("profile.hidden");
  if (p.online) return t("profile.onlineNow");
  if (!p.lastSeen) return t("profile.offline");
  const min = Math.round((now - p.lastSeen) / 60_000);
  if (min < 60) return t("profile.seenMinutes", { n: Math.max(1, min) });
  const h = Math.round(min / 60);
  if (h < 24) return t("profile.seenHours", { n: h });
  const d = Math.round(h / 24);
  return d === 1 ? t("profile.seenYesterday") : d < 7 ? t("profile.seenDays", { n: d }) : t("profile.seenOn", { date: new Date(p.lastSeen).toLocaleDateString(locale(), { month: "short", day: "numeric" }) });
}

/** The rating after each of the last 30 rated matches, as a line. */
function RatingChart({ points, own }: { points: number[]; own: boolean }) {
  if (points.length < 2) {
    return (
      <div class="fd-chart">
        <div class="fd-chart-title">{t("profile.chart", { n: 30 })}</div>
        <p class="fd-note">{t(own ? "profile.chartYours" : "profile.chartTheirs")}</p>
      </div>
    );
  }
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const span = Math.max(1, hi - lo);
  const xy = points.map((r, i) => `${Math.round((i * 330) / (points.length - 1))},${Math.round(72 - ((r - lo) / span) * 64)}`).join(" ");
  return (
    <div class="fd-chart">
      <div class="fd-chart-title">
        {t("profile.chart", { n: points.length })}
        <span>
          {lo}–{hi}
        </span>
      </div>
      <svg viewBox="0 0 330 80" width="100%" height="80" preserveAspectRatio="none" role="img" aria-label={t("profile.chartLabel", { from: points[0]!, to: points[points.length - 1]! })}>
        <polyline points={xy} fill="none" stroke="var(--fd-gold)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

const dash = (v: number | null) => (v === null ? "—" : String(v));
const pct = (v: number | null) => (v === null ? "—" : `${v}%`);

/**
 * Ranked 1 v 1: their rank (or placements) and their record, once they've played a ranked game. Nothing for a banned
 * player (as the rating), nor for one who never played.
 */
function Ranked1v1({ p, own }: { p: PublicProfile; own: boolean }) {
  const r = p.ranked1v1;
  const real = r?.rank ?? rankView(null);
  // (Your own: an admin's `?rank=` in its place, shown even before a game, so every emblem can be seen.)
  const rank = own ? yourRankShown(real) : real;
  if (!r || (r.games === 0 && rank === real)) return null;
  return (
    <section class="fd-section dv-profile" aria-label={t("profile.duelRank")}>
      <h2 class="fd-label">{t("profile.duelHead")}</h2>
      <div class="fd-panel dv-profile-row">
        <RankEmblem rank={rank} scale={2} class="dv-profile-emblem" />
        <span class="dv-profile-words">
          {own ? <RankTap rank={rank} class="fp-rank-tap"><DuelRankPill rank={rank} class="dv-rank-big" /></RankTap> : <DuelRankPill rank={rank} class="dv-rank-big" />}
          <span class="dv-record">
            {t("profile.record", { wins: r.wins, losses: r.losses, draws: r.draws })}
          </span>
        </span>
      </div>
    </section>
  );
}

/** The profile card's rank pill: their 1 v 1 rank once they've played a ranked game (your own: an admin's `?rank=`), else nothing. */
function HeaderRank({ p, own }: { p: PublicProfile; own: boolean }) {
  const r = p.ranked1v1;
  const real = r?.rank ?? rankView(null);
  const rank = own ? yourRankShown(real) : real;
  if (!r || (r.games === 0 && rank === real)) return null;
  const pill = <DuelRankPill rank={rank} class="fd-card-rank" />;
  return own ? <RankTap rank={rank} class="fp-rank-tap">{pill}</RankTap> : pill;
}

function Stats({ p, own }: { p: PublicProfile; own: boolean }) {
  const [tab, setTab] = useState<"crowd" | "boss">("crowd");
  const tiles: [string, Key][] =
    tab === "crowd"
      ? [
          [String(p.crowd.games), "profile.stat.games"],
          [String(p.crowd.wins), "profile.stat.wins"],
          [p.crowd.avgPlace === null ? "—" : nth(Math.round(p.crowd.avgPlace)), "profile.stat.avgPlace"],
          [p.crowd.best === null ? "—" : nth(p.crowd.best), "profile.stat.best"],
          [pct(p.crowd.cutsSurvivedPct), "profile.stat.cuts"],
          [dash(p.crowd.brilliant), "profile.stat.brilliant"],
        ]
      : [
          [String(p.boss.raids), "profile.stat.battles"],
          [String(p.boss.bossesBeaten), "profile.stat.tiers"],
          [dash(p.boss.strikesSurvived), "profile.stat.strikes"],
          [dash(p.boss.lastStands), "profile.stat.lastStands"],
          [pct(p.boss.survivedPct), "profile.stat.survived"],
          [dash(p.boss.brilliant), "profile.stat.brilliant"],
        ];
  return (
    <section class="fd-section">
      <div class="fd-tabs" role="tablist" aria-label={t("profile.mode")}>
        {(
          [
            ["crowd", "profile.crowd"],
            ["boss", "profile.bossBattle"],
          ] as const
        ).map(([id, label]) => (
          <button type="button" role="tab" key={id} aria-selected={tab === id} class={tab === id ? "on" : ""} onClick={() => setTab(id)}>
            {t(label)}
          </button>
        ))}
      </div>
      <div class="fd-stats" role="tabpanel">
        {tiles.map(([v, k]) => (
          <div key={k} class="fd-stat">
            <strong>{v}</strong>
            <span>{t(k)}</span>
          </div>
        ))}
      </div>
      <RatingChart points={p.ratingHistory} own={own} />
    </section>
  );
}

function Bosses({ beaten }: { beaten: number[] }) {
  return (
    <section class="fd-section">
      <h2 class="fd-label">
        {t("profile.tiersHead", { n: beaten.length, of: BOSS_TIERS.length })}
      </h2>
      <div class="fd-bosses">
        {BOSS_TIERS.map((elo) => {
          const won = beaten.includes(elo);
          return (
            <div key={elo} class={`fd-boss${won ? " won" : ""}`} title={t("profile.tier", { n: elo })} aria-label={t(won ? "profile.tierBeaten" : "profile.tierNotYet", { n: elo })}>
              <strong>{elo}</strong>
              <span>{won ? t("profile.beaten") : "—"}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Your name and icon: the name you play under, and the pixel icon you draw. A name and icon a moderator reset are held (Dec 3): the
 * field and both buttons show greyed, with why. An account changes its name once (Eric, Dec 24): the line under the field says so before,
 * and why the field is greyed after; the icon stays free to change.
 */
export function EditSheet({ onClose, drawFirst = false, user }: { onClose: () => void; drawFirst?: boolean; /** The scenes': whose sheet. */ user?: Profile["user"] }) {
  const u = user ?? account().profile?.user;
  const held = !!u?.nameHeld;
  const used = !!u?.nameUsed;
  const [name, setName] = useState(u?.name ?? "");
  // (Home's icon opens the sheet already drawing: straight to the picker.)
  const [drawing, setDrawing] = useState(drawFirst && !u?.nameHeld);
  // (Escape does nothing over a name or a drawing you haven't saved. The ✕ and a tap outside close it.)
  const strokes = useRef<Uint32Array[]>([]);
  useEscape(() => name === (u?.name ?? "") && !strokes.current.length && onClose());
  const endDrawing = () => {
    setDrawing(false);
    strokes.current = [];
  };
  const [msg, setMsg] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useKeyboardRoom(box);
  if (!u) return null;
  const save = async () => {
    setBusy(true);
    setBad(null);
    try {
      await updateProfile({ name: name.trim() });
      try {
        localStorage.setItem("brc.name", name.trim());
      } catch {
        // Not important.
      }
      onClose();
    } catch (e) {
      setBad((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <BackStep onClose={onClose} />
      <div ref={box} class="fd-sheet" role="dialog" aria-modal="true" aria-labelledby="edit-title">
        <div class="fd-sheet-head">
          <h2 id="edit-title">{t("profile.edit")}</h2>
          <button type="button" class="fd-icon-btn" aria-label={t("common.close")} onClick={onClose}>
            ✕
          </button>
        </div>
        <label class="fd-field">
          <span>{t("profile.yourName")}</span>
          <input value={name} maxLength={16} disabled={held || used} aria-describedby="edit-name-line" onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        {/* (Its line is always there, two lines tall on a phone, so nothing under it moves: a refusal takes its place.) */}
        <p id="edit-name-line" class={`edit-name-line${bad ? " bad" : ""}`} role="status">
          {bad ?? (held ? t("profile.nameHeld") : !u.signedIn ? "" : used ? t("profile.nameUsed") : t("profile.nameOnce"))}
        </p>
        <FdButton primary disabled={held || used || busy || !name.trim() || name.trim() === u.name} onClick={() => void save()}>
          {t("profile.saveName")}
        </FdButton>
        <div class="fd-icon-row">
          <span class="profile-icon fd-icon-now">
            <UserIcon icon={u.icon} />
          </span>
          <span class="fd-sub">{t("profile.iconAbout")}</span>
          <FdButton class="small" disabled={held} onClick={() => setDrawing(true)} label={t("profile.editIcon")}>
            <Fit k="profile.drawIcon" hold="least" />
          </FdButton>
        </div>
        {drawing && (
          <IconEditor
            initial={u.icon}
            strokes={strokes}
            onCancel={endDrawing}
            onSave={async (png) => {
              await updateProfile({ icon: png });
              endDrawing();
              setMsg(t("profile.iconSaved"));
            }}
          />
        )}
        {msg && <p class="fd-note">{msg}</p>}
      </div>
    </div>
  );
}

/**
 * A profile screen (docs/decisions/2026-10-28-public-profile.md). Another player's name or face opens the public profile
 * (PublicProfile.tsx: the same page for everyone, Eric, Oct 28). Your own pawn opens this one, today's, which has your
 * Edit name & icon, the locker, Friends, Quick chat and Settings, and "View public profile" at its top (that page,
 * as others see yours). A bot, or someone with no account, gets a card saying so.
 */
function PlayerProfilePage({
  target,
  onBack,
  onLocker,
  onSettings,
  onShop,
  onFriends,
  onTurn = openProfile,
  match,
}: {
  target: ProfileTarget;
  /** From your own page to your public one, or back (a page's: front-steps.ts `turnProfile`, a step back when it's the one just before). */
  onTurn?: (to: ProfileTarget) => void;
  /** Opened during an online match: its lobby's code (a report made on the public profile is about this match). */
  match?: string;
  onBack: () => void;
  onLocker?: () => void;
  onSettings?: () => void;
  /** The shop's chat packs (a locked line in Quick chat and emoji). */
  onShop?: () => void;
  /** Your friends list (a phone's way there: Eric, Oct 18, off home). */
  onFriends?: () => void;
}) {
  // (Yours from your own pawn, a name of yours, a bot or someone with no account: this screen. Everyone else's, and yours as
  // others see it: the public profile.)
  const mine = !!target.you && !target.public;
  if (!target.bot && !mine && (target.uid || target.you)) {
    return (
      <PublicProfileScreen
        target={target}
        match={match}
        // (Back is a real back step for everyone's page, yours included: from "View public profile" it lands on your profile, from your
        // name on home it lands on home. Opening your profile here instead looped: Dec 6.)
        onBack={onBack}
        onPrivate={() => onTurn({ you: true, name: target.name })}
      />
    );
  }
  return <OwnProfileScreen target={target} onBack={onBack} onTurn={onTurn} onLocker={onLocker} onSettings={onSettings} onShop={onShop} onFriends={onFriends} />;
}

function OwnProfileScreen({
  target,
  onBack,
  onLocker,
  onSettings,
  onShop,
  onFriends,
  onTurn,
}: {
  target: ProfileTarget;
  onBack: () => void;
  onTurn: (to: ProfileTarget) => void;
  onLocker?: () => void;
  onSettings?: () => void;
  onShop?: () => void;
  onFriends?: () => void;
}) {
  useRedrawOn(onAccountChange);
  const { config, profile: me, failed } = account();
  const own = !!target.you || (!!me && target.uid === me.user.id);
  const friends = useFriends();
  const uid = own ? me?.user.id : target.uid;
  const [p, setP] = useState<PublicProfile | null>(null);
  // (Why your profile's page didn't load, with Try again: `tries` asks again.)
  const [error, setError] = useState<AccountFailure | null>(null);
  const [tries, setTries] = useState(0);
  // (Home's icon opens your own profile's Edit sheet on the icon picker.)
  const [sheet, setSheet] = useState<null | "edit">(() => (own && target.section === "icon" && !limitedGuest() ? "edit" : null));
  // Your own reloads when your account changes (a new name, something new to wear).
  const version = own ? `${me?.user.name}|${JSON.stringify(me?.locker?.look ?? {})}` : "";
  useEffect(() => {
    if (!uid) return;
    let live = true;
    setError(null);
    fetchProfile(uid)
      .then((x) => live && setP(x))
      .catch((e: unknown) => live && setError(failureOf(e)));
    return () => {
      live = false;
    };
  }, [uid, version, tries]);

  const head = (
    <header class="fd-page-head">
      <BackButton onClick={onBack} />
      {own && onSettings ? (
        <button type="button" class="fd-icon-btn" aria-label={t("profile.settings")} onClick={onSettings}>
          <GearIcon />
        </button>
      ) : (
        <span class="fd-head-spacer" />
      )}
    </header>
  );

  // (Your own page for others: the one line at the top that's new, Oct 28. It's the public profile, as it shows you to others.)
  const viewPublic =
    own && uid ? (
      <button type="button" class="fd-row-link fd-view-public" onClick={() => onTurn({ uid, name: me?.user.name ?? target.name, you: true, public: true })}>
        {t("profile.viewPublic")}
      </button>
    ) : null;

  // A bot: no profile, just who it is.
  if (target.bot || (!uid && !own)) {
    return (
      <div class="fd-page fd-profile">
        {head}
        <div class="fd-card">
          <DressedPawn size="profile" shadow />
          <div class="fd-card-name">{target.name}</div>
          <div class="fd-pills">
            <span class="fd-pill">{t(target.bot ? "profile.bot" : "profile.guest")}</span>
          </div>
          <p class="fd-sub fd-center-text">
            {t(target.bot ? "profile.botAbout" : "profile.noProfile")}
          </p>
        </div>
      </div>
    );
  }

  if (!p) {
    // Your account didn't load (Nov 20: "Loading…" for good): why, with Try again; or your profile's page didn't. A server with no
    // accounts at all (local dev) says so.
    const trouble = own && !me ? failed : error;
    const noAccounts = own && !me && !failed && config && !config.accounts;
    if (!trouble && !noAccounts)
      return (
        <div class="fd-page fd-profile">
          {head}
          {viewPublic}
          <PageLoading />
        </div>
      );
    return (
      <div class="fd-page fd-profile">
        {head}
        {viewPublic}
        <div class="fd-card">
          <DressedPawn size="profile" shadow ride look={own ? me?.locker?.look : undefined} own={own} />
          <div class="fd-card-name">{own ? (me?.user.name ?? target.name) : target.name}</div>
          {trouble ? (
            <AccountTrouble
              failed={trouble}
              onRetry={
                own && !me
                  ? undefined
                  : async () => {
                      setError(null);
                      setTries((n) => n + 1);
                    }
              }
            />
          ) : (
            <p class="fd-sub">{t("profile.notHere")}</p>
          )}
        </div>
      </div>
    );
  }

  const joined = new Date(p.joinedAt).toLocaleDateString(locale(), { month: "short", year: "numeric" });
  return (
    <div class="fd-page fd-profile">
      {head}
      {viewPublic}
      {/* Two columns on a computer: who they are and what they wear; then their numbers. One column on a phone. */}
      <div class="fd-profile-col">
      <div class="fd-card">
        <DressedPawn size="profile" shadow ride look={p.look} side={sideOfPawn(pawnColorOf(p.pawn))} own={own} />
        <h1 class="fd-card-name">{p.name}</h1>
        <div class="fd-seen">
          <span class={`fd-dot small${p.online ? "" : " off"}`} />
          {t("profile.seenLine", { seen: seenLine(p), date: joined })}
        </div>
        <div class="fd-pills">
          {/* (The rank shown is 1 v 1's since Oct 28, once they've played one; the crowd rating's number beside it, no rank name.) */}
          {/* (Their level, Nov 9: from their XP; missing from an older server.) */}
          {typeof p.level === "number" && <span class="fd-pill fp-level"><Fit k="common.level" vars={{ n: p.level }} /></span>}
          {p.banned ? <span class="fd-pill fp-banned">{t("profile.banned")}</span> : <HeaderRank p={p} own={own} />}
          {!p.banned && <RatingPill rating={p.rating} />}
          {p.topPercent !== null && <span class="fd-pill">{t("profile.top", { n: p.topPercent })}</span>}
          {/* (No coins pill since Nov 17, Eric: "a random coin thing in the profile… just remove that"; the shop shows them.) */}
        </div>
        {/* (Their best Battle Tower floors, solo and squad: Dec 4.) */}
        <TowerBests bests={p.towerBests} class="fd-tower" />
        {/* (Your own coins, and how many are refundable: Eric, Nov 17; payments PR 7. A tap opens Purchases.) */}
        {own && <ProfileCoinLine />}
        {own && (
          <div class="fd-card-actions">
            {/* (A guest where sign-in is set up, Dec 14: greyed, its tap the sign-up prompt. A guest's name and icon are the defaults.) */}
            <FdButton primary class={`small${limitedGuest() ? " guest-locked" : ""}`} onClick={() => guestTap() || setSheet("edit")}>
              <Fit k="profile.edit" />
            </FdButton>
            {/* (A guest where sign-in is set up: greyed like the shop's other ways in, and its tap opens the sign-up prompt. Dec 2.) */}
            {onLocker && (
              <FdButton class={`small${limitedGuest() ? " guest-locked" : ""}`} onClick={onLocker}>
                <Fit k="profile.openLocker" />
              </FdButton>
            )}
            {onFriends && friends.status !== "off" && friends.status !== "signIn" && (
              <FdButton class="small" onClick={onFriends}>
                <Fit k="profile.friends" /> <FriendsBadge n={friendsBadge()} />
              </FdButton>
            )}
          </div>
        )}
      </div>
      <Wearing look={p.look} own={own} etchings={p.etchings} />
      {/* (The social lane's section: components/ChatPicks.tsx.) */}
      {own && <QuickChatPicks onShop={onShop} focus={target.section === "chat"} />}
      </div>
      <div class="fd-profile-col">
      <Ranked1v1 p={p} own={own} />
      <Stats p={p} own={own} />
      <Bosses beaten={p.bossesBeaten} />
      <Recent p={p} mark={own ? target.match : undefined} />
      {own ? (
        <>
          {me && !me.user.signedIn && config && (config.google || config.email) && (
            <section class="fd-section">
              <h2 class="fd-label">{t("profile.keepHead")}</h2>
              <div class="fd-panel">
                <p class="fd-sub">{limitedGuest() ? t("signin.guestProfile") : t("profile.keepAbout")}</p>
                <SignIn google={config.google} email={config.email} next="/profile" />
              </div>
            </section>
          )}
          {onSettings && (
            <button type="button" class="fd-row-link" onClick={onSettings}>
              {t("profile.settingsLink")}
            </button>
          )}
        </>
      ) : null}
      </div>
      {sheet === "edit" && <EditSheet onClose={() => setSheet(null)} drawFirst={target.section === "icon"} />}
    </div>
  );
}

export const PlayerProfileScreen = worded(PlayerProfilePage, ["profile", "locker", "scoresheets", "coins"], <PageLoading />);
