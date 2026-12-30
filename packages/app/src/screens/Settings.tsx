import { replayWalkthrough } from "../components/Walkthrough.tsx";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { InstallCard } from "../components/InstallCard.tsx";
import { FriendSettings } from "../components/Friends.tsx";
import { friendsLoad, useFriends } from "../friends.ts";
import { useRedrawOn } from "../hooks.ts";
import { openReport, reportLocked } from "../components/Problems.tsx";
import { SignIn } from "../components/SignIn.tsx";
import { AccountData } from "../components/AccountData.tsx";
import { PurchasesSheet } from "./Coins.tsx";
import { BackButton } from "../components/FrontDoor.tsx";
import { askForEmailCode, askForPassword, limitedGuest, refreshProfile, saveEmailChoices, saveFlag, signOut, type Flag } from "../account.ts";
import { adminAccount, adminTools, showAdminTools } from "../admin-tools.ts";
import { countryName, flagFont } from "../components/CountryFlag.tsx";
import { guestTap } from "../signup-prompt.ts";
import { sayWhy } from "../said.ts";
import { AccountTrouble } from "../components/AccountTrouble.tsx";
import { chatOn as chatOnNow, onChatOn, setChatOn as setTypedOn } from "../chat-on.ts";
import { useTurnChatOn } from "../components/ChatOptIn.tsx";
import { championChroma, championColors, championPicked, setChampion, setChampionChroma, setChampionColors } from "../champion-on.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionId } from "../characters/champion-voices.ts";
import { boardMarksOn, chatOff, crowdAnimations, crowdTrail, onPrefsChange, practiceOn, premovesOn, setBoardMarksOn, setChatOff, setCrowdAnimations, setCrowdTrail, setPracticeOn, setPremovesOn, setSquadsJumpNext, setVibrationOn, squadsJumpNext, vibrationOn } from "../prefs.ts";
import { TutorialsSection } from "../tutorial/TutorialsLink.tsx";
import { LANGUAGES, lang, pickLang, t, told, type Key, type Lang } from "../i18n/index.ts";
import { Fit } from "../components/Fit.tsx";
import { clearAllPremoves } from "../board/yours.ts";
import { hapticWay, vibrationGreyed } from "../haptics.ts";
import { REEL_VOICES, getReelVoice, isMuted, onMuteChange, previewPieceSound, previewReel, setMuted, setReelVoice, soundReport, stopReelPreview, unlockAudio, type ReelVoice } from "../sound.ts";
import { PageLoading } from "../components/PageLoading.tsx";
import { lazyGroup, worded } from "../lazy.tsx";
import { PIECE_SOUNDS, pieceSound, setPieceSound } from "../piece-sounds.ts";
import { musicOn, onMusicChange, setMusicOn } from "../music.ts";
import { useAccount } from "./Profile.tsx";
import { setThemePref, useTheme, type ThemePref } from "../theme.ts";
import { BATTLE_TOWER, CHROMAS, type ChromaId, COUNTRY_CODES, cleanCountry, flagEmoji } from "@chessroyale/core";
import { towerApi } from "../tower.ts";
import { refreshUnlocks } from "../unlocks.ts";
import { Glyph } from "../components/Glyph.tsx";
import { setFocusMode, useFocusMode } from "../scoresheets/focus.ts";

/** A setting you switch on or off: a title, what it does, and the switch. */
function Toggle({ title, checked, disabled, onChange, children }: { title: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void; children?: ComponentChildren }) {
  return (
    <label class={`fd-toggle${disabled ? " disabled" : ""}`}>
      <span class="fd-toggle-text">
        <strong>{title}</strong>
        {children && <span>{children}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.currentTarget.checked)} />
    </label>
  );
}

interface SoundOption {
  readonly id: string;
  readonly label: string;
  readonly note: string;
}

/** The reveal's roulette voices, as the picker shows them (the first, the steel pan, is the default). */
const REVEAL_SOUNDS: readonly SoundOption[] = (Object.keys(REEL_VOICES) as ReelVoice[]).map((id) => ({ id, label: REEL_VOICES[id].label, note: REEL_VOICES[id].blurb }));

/**
 * A sound picker (Move, Capture and Reveal sound; Eric, Oct 24: "make these lists collapsed by default ... do this for all
 * sound fx and future sound fx options"). Collapsed, it shows the title, the current pick's name and a chevron; a tap on
 * the title row opens the list: each option is a radio (picking it plays it and keeps the list open) with its own ▶ to
 * hear it without picking. Each picker opens on its own. The open state isn't stored, so Settings opens collapsed.
 * Kept on the device; the first option is the default.
 */
function SoundPicker(props: { title: string; options: readonly SoundOption[]; chosen: string; pick: (id: string) => string; hear: (id: string) => void; children?: ComponentChildren }) {
  const { title, options, pick, hear, children } = props;
  const [chosen, setChosen] = useState(props.chosen);
  const [open, setOpen] = useState(false);
  return (
    <div class="ps-picker">
      <button type="button" class="ps-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <strong>{title}</strong>
        <span class="ps-now">{told("settings", options.find((o) => o.id === chosen)?.label ?? "")}</span>
        <span class="ps-chev" aria-hidden="true">{"▾"}</span>
      </button>
      {children && <div class="ps-note">{children}</div>}
      {open && (
        <div class="ps-list" role="radiogroup" aria-label={title}>
          {options.map((o) => (
            <div key={o.id} class={`ps-row${chosen === o.id ? " on" : ""}`}>
              <button
                type="button"
                role="radio"
                aria-checked={chosen === o.id}
                class="ps-choice"
                onClick={() => {
                  setChosen(pick(o.id));
                  hear(o.id);
                }}
              >
                <strong>{told("settings", o.label)}</strong>
                <span>{told("settings", o.note)}</span>
              </button>
              <button type="button" class="ps-play" aria-label={t("settings.playSound", { name: o.label })} onClick={() => hear(o.id)}>
                {"\u25B6\uFE0E"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The game's language (Eric, Dec 18; docs/areas/languages.md): each named in its own language, remembered on this device. A pick reloads
 * the page where it is, so every screen reads it from the start.
 */
function LanguageChoice() {
  return (
    <label class="fd-toggle fd-country">
      <span class="fd-toggle-text">
        <strong>{t("settings.languageTitle")}</strong>
      </span>
      <select aria-label={t("settings.language")} value={lang()} onChange={(e) => pickLang(e.currentTarget.value as Lang)}>
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Light or dark: Match device (until someone picks), Light or Dark. The same pick as the sun button. */
const THEMES: { id: ThemePref; label: Key }[] = [
  { id: "system", label: "settings.themeSystem" },
  { id: "light", label: "settings.themeLight" },
  { id: "dark", label: "settings.themeDark" },
];
function ThemeChoice() {
  const { pref } = useTheme();
  return (
    <div class="fd-seg" role="radiogroup" aria-label={t("settings.themeLabel")}>
      {THEMES.map((th) => (
        <button type="button" role="radio" key={th.id} aria-checked={pref === th.id} class={pref === th.id ? "on" : ""} onClick={() => setThemePref(th.id)}>
          <Fit k={th.label} />
        </button>
      ))}
    </div>
  );
}

const ChampionOpen = lazyGroup(() => import("../champion-open/ChampionOpen.tsx"), ["champions", "locker"]).screen("ChampionOpen", null);
/** Opening a champion (admins; Eric, Dec 21; champion-open/): the one picked above in his chroma, whatever isn't picked at random. */
function ChampionOpening() {
  const [one, setOne] = useState<{ champion: ChampionId; chroma: ChromaId } | null>(null);
  const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
  return (
    <div class="tower-jump">
      <span class="fd-toggle-text">
        <strong>Open a champion</strong>
        <span>Plays the opening for the champion and chroma picked above, or a random one if none is picked.</span>
      </span>
      <button
        type="button"
        class="ff-button small"
        data-testid="champion-open-try"
        onClick={() => {
          unlockAudio();
          const id = championPicked();
          const others = (Object.keys(CHAMPION_VOICES) as ChampionId[]).filter((c) => c !== DEFAULT_CHAMPION);
          setOne({ champion: id === DEFAULT_CHAMPION ? any(others) : id, chroma: championChroma() ?? any(CHROMAS).id });
        }}
      >
        ▶ Open
      </button>
      {one && <ChampionOpen {...one} onDone={() => setOne(null)} />}
    </div>
  );
}

/**
 * The champion who fights beside you in a boss battle (admins; Eric, Dec 21; characters/champions.ts): the God King or another, on this
 * device only, from the next boss battle on. Under him, his chroma (core `CHROMAS`) and
 * its two colorings, swapped with a tap: grayed for the God King, who has neither.
 */
function ChampionChoice() {
  const [on, setOn] = useState(championPicked);
  const [chroma, setChroma] = useState(championChroma);
  const [colors, setColors] = useState(championColors);
  const none = on === DEFAULT_CHAMPION;
  return (
    <>
      <div class="tower-jump">
        <span class="fd-toggle-text">
          <strong>Champion</strong>
          <span>Who fights beside you in a boss battle, on this device.</span>
        </span>
        <div class="fd-seg" role="radiogroup" aria-label="Champion">
          {(Object.keys(CHAMPION_VOICES) as ChampionId[]).map((id) => (
            <button
              type="button"
              role="radio"
              key={id}
              aria-checked={on === id}
              class={on === id ? "on" : ""}
              onClick={() => {
                setChampion(id);
                setOn(championPicked());
                setChroma(championChroma());
                setColors(championColors());
              }}
            >
              {CHAMPION_VOICES[id].title}
            </button>
          ))}
        </div>
      </div>
      <div class="tower-jump">
        <div class="tower-jump-row chroma-head">
          <span class="fd-toggle-text">
            <strong>Chroma</strong>
            <span>Your champion's colors, on this device. The God King has only his own.</span>
          </span>
          <button
            type="button"
            class="fd-btn small"
            disabled={none}
            onClick={() => {
              setChampionColors(colors === "primary" ? "secondary" : "primary");
              setColors(championColors());
            }}
          >
            Swap colors
            <small>{colors === "primary" ? "Primary" : "Secondary"}</small>
          </button>
        </div>
        <div class="fd-seg" role="radiogroup" aria-label="Chroma">
          {[null, ...CHROMAS].map((c) => (
            <button
              type="button"
              role="radio"
              key={c?.id ?? "own"}
              disabled={none}
              aria-checked={chroma === (c?.id ?? null)}
              class={chroma === (c?.id ?? null) ? "on" : ""}
              onClick={() => {
                setChampionChroma(c?.id ?? null);
                setChroma(championChroma());
              }}
            >
              {c?.name ?? "Original"}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/**
 * The sound report (admins; Eric, Nov 3: the sound died on his computer after fast clicks on the bosses and a test browser can't
 * make it happen): a tap plays a test tick, measures it, and shows what the sound did lately, to copy and paste to Claude. A second
 * tap copies it (Safari only lets a tap itself copy).
 */
function SoundReport() {
  const [text, setText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  return (
    <div class="sound-report">
      <button
        type="button"
        class="fd-row-link"
        onClick={() => {
          setCopied(false);
          setText("Listening…");
          void soundReport().then(setText);
        }}
      >
        Sound report (after sound stops working) ›
      </button>
      {text && (
        <>
          <textarea class="sound-report-text" readOnly rows={8} value={text} />
          <button
            type="button"
            class="fd-row-link"
            onClick={() => {
              void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined);
            }}
          >
            {copied ? "Copied: paste it to Claude" : "Copy the report"}
          </button>
        </>
      )}
    </div>
  );
}

/**
 * The Battle Tower floor (admins; Eric, Nov 28: "give me something where I can punch in a number, and whatever number is there, it goes
 * to that level on the Battle Tower"): a floor from 1 to the top and Set, which makes it your solo climb's next floor, lives full (server
 * tower.ts setTowerFloor, admins only there too). Its line keeps its space, so nothing moves when it says what happened.
 */
function TowerFloorJump() {
  const [floor, setFloor] = useState("");
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("");
  const n = Number(floor);
  const ok = Number.isInteger(n) && n >= 1 && n <= BATTLE_TOWER.floors;
  const set = async () => {
    setBusy(true);
    setLine("");
    const a = await towerApi.adminFloor(n);
    setBusy(false);
    setLine(a.ok ? `Floor ${a.body.floor} is next: talk to the clerk.` : (a.body.message ?? "That didn't work. Try again."));
  };
  return (
    <div class="tower-jump">
      <span class="fd-toggle-text">
        <strong>Battle Tower floor</strong>
        <span>1 to {BATTLE_TOWER.floors}. Your solo climb goes on from this floor, lives full.</span>
      </span>
      <div class="fd-field tower-jump-row">
        <input type="number" inputMode="numeric" min={1} max={BATTLE_TOWER.floors} step={1} value={floor} aria-label="Battle Tower floor" placeholder="Floor" onInput={(e) => setFloor(e.currentTarget.value)} />
        <button type="button" class="fd-btn small primary" disabled={!ok || busy} onClick={() => void set()}>
          Set
        </button>
      </div>
      <p class="fd-note tower-jump-line" role="status">
        {line}
      </p>
    </div>
  );
}

/** The test ladder's switch on the server (an admin's own account; server test-ladder.ts): its state, or null when it can't be read. */
async function testLadderAsk(path: string, body?: unknown): Promise<{ on?: boolean; message?: string } | null> {
  try {
    const res = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const b = (await res.json().catch(() => ({}))) as { on?: boolean; message?: string };
    return res.ok ? b : { message: b.message ?? "That didn't work. Try again." };
  } catch {
    return { message: "That didn't work. Try again." };
  }
}

/**
 * Ranked 1 v 1's test ladder (admins; Eric, Dec 11: "I want to like climb the ladder, see how everything feels"; server test-ladder.ts):
 * on, ranked 1 v 1 seats you against the server's bot and the match menu has Win and Lose; off puts your 1 v 1 rank back to the start.
 * Reset does that while it stays on. Greyed until the server has said where it stands; its line keeps its space, and says why when the
 * server won't say (a stale admin session's "sign in again", Dec 13).
 */
function TestLadder() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("");
  useEffect(() => {
    // (Unread, the switch stays greyed and its line says why: an admin session older than the admin pages allow is told to sign in again.)
    void testLadderAsk("/api/admin/test-ladder").then((a) => {
      setOn(a?.on ?? null);
      if (typeof a?.on !== "boolean") setLine(a?.message ?? "That didn't work. Try again.");
    });
  }, []);
  const act = async (path: string, body: unknown, done: (on: boolean) => string) => {
    setBusy(true);
    setLine("");
    const a = await testLadderAsk(path, body);
    setBusy(false);
    if (typeof a?.on === "boolean") {
      setOn(a.on);
      setLine(done(a.on));
      void refreshProfile();
    } else setLine(a?.message ?? "That didn't work. Try again.");
  };
  return (
    <div class="test-ladder">
      <Toggle title="1 v 1 test ladder" checked={!!on} disabled={on === null || busy} onChange={(v) => void act("/api/admin/test-ladder", { on: v }, (now) => (now ? "On. Your next ranked 1 v 1 is against a bot." : "Off. Your 1 v 1 rank is back to the start."))}>
        Ranked 1 v 1 seats you against a bot, and the match menu has Win and Lose. Only your rank moves, and players never see it. Turning it off puts your 1 v 1 rank back to the start.
      </Toggle>
      <button type="button" class="fd-btn small" disabled={!on || busy} onClick={() => void act("/api/admin/test-ladder/reset", {}, () => "Your 1 v 1 rank is back to the start.")}>
        Reset my 1 v 1 rank
      </button>
      <p class="fd-note test-ladder-line" role="status">
        {line}
      </p>
    </div>
  );
}

/**
 * Under "See the game as a player": while the test ladder is on, ranked 1 v 1 still seats this admin against its bot (its rank must never meet a
 * real player), so it says so. The account itself says whether it's on, however old the sign-in. Its space is always there.
 */
function LadderWhileAPlayer() {
  const { profile } = useAccount();
  return <p class="fd-note as-player-line">{!adminTools() && profile?.testLadder ? "The 1 v 1 test ladder is on, so your ranked games are against the test bot." : ""}</p>;
}

/**
 * Santa in Boss Battle for testing (admins; Dec 21, server santa-unlock.ts): on, your account has him unlocked as if you'd won his
 * dungeon match (his card on the Boss Battle screen opens); off locks him again. The Claus Crate is never given: only a win does that.
 * Greyed until the server has said where it stands, as the test ladder's switch.
 */
function SantaUnlock() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("");
  useEffect(() => {
    void testLadderAsk("/api/admin/santa-unlock").then((a) => {
      setOn(a?.on ?? null);
      if (typeof a?.on !== "boolean") setLine(a?.message ?? "That didn't work. Try again.");
    });
  }, []);
  const set = async (v: boolean) => {
    setBusy(true);
    setLine("");
    const a = await testLadderAsk("/api/admin/santa-unlock", { on: v });
    setBusy(false);
    if (typeof a?.on === "boolean") {
      setOn(a.on);
      setLine(a.on ? "Santa is unlocked in Boss Battle." : "Santa is locked again.");
      refreshUnlocks();
    } else setLine(a?.message ?? "That didn't work. Try again.");
  };
  return (
    // (Its own box, not the test ladder's: `.test-ladder` holds only the ladder's switch, which ranked-1v1.spec finds by it.)
    <div class="santa-unlock">
      <Toggle title="Santa unlocked" checked={!!on} disabled={on === null || busy} onChange={(v) => void set(v)}>
        Santa is in Boss Battle for your account, as if you had beaten him in the Holiday Dungeon. It never gives you the Claus Crate.
      </Toggle>
      <p class="fd-note santa-unlock-line" role="status">
        {line}
      </p>
    </div>
  );
}

let countries: { code: string; label: string }[] | null = null;
/** Every country the picker offers, by name, each with its flag ("🇺🇸 United States"). */
function countryOptions() {
  countries ??= COUNTRY_CODES.map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .map(({ code, name }) => ({ code, label: `${flagEmoji(code)} ${name}` }));
  return countries;
}

/**
 * 1 v 1's flag (Dec 6; docs/decisions/2026-12-06-country-flags.md): "Show my flag" (on by default) and the country it shows, first the
 * one you connected from. The country grays while the flag is off, and both gray until your account has loaded. A guest's too.
 */
function FlagChoice({ flag }: { flag: Flag | undefined }) {
  flagFont();
  const country = cleanCountry(flag?.country);
  const off = !flag?.show;
  return (
    <>
      <Toggle title={t("settings.showFlag")} checked={!!flag?.show} disabled={!flag} onChange={(on) => void saveFlag({ show: on })}>
        {t("settings.showFlagInfo")}
      </Toggle>
      <label class={`fd-toggle fd-country${off ? " disabled" : ""}`}>
        <span class="fd-toggle-text">
          <strong>{t("settings.country")}</strong>
        </span>
        <select aria-label={t("settings.country")} value={country ?? ""} disabled={off} onChange={(e) => void saveFlag({ country: e.currentTarget.value })}>
          {!country && (
            <option value="" disabled>
              {t("settings.pickCountry")}
            </option>
          )}
          {countryOptions().map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

/**
 * Settings (Eric, Oct 15: "smoothness, quickness, with some variety offered"): the theme, sound (the move, capture and
 * reveal sounds, vibration), the board (its colors, animations, motion trail, premoves, arrows and highlights), quick chat,
 * friends, how to play (the HunChess Handbook, with the privacy policy and terms in it: Eric, Dec 1), help (the feedback sheet:
 * bugs, feedback, ideas), installing and your sign-in; and for admins, testing (See the game as a player, practice mode, the eval bar).
 */
function SettingsPage({ onBack, onHandbook, onSoundtrack }: { onBack: () => void; onHandbook?: () => void; onSoundtrack?: () => void }) {
  const { config, profile, failed } = useAccount();
  useRedrawOn(onMuteChange);
  useRedrawOn(onMusicChange);
  useEffect(() => stopReelPreview, []);
  // (Testing's switches read as they are now: who's a tester is known once the account loads.)
  useRedrawOn(onPrefsChange);
  const [anim, setAnim] = useState(crowdAnimations);
  const [trail, setTrail] = useState(crowdTrail);
  const focus = useFocusMode();
  const [chatOn, setChatOn] = useState(() => !chatOff());
  // Chat's opt-in (chat-on.ts): the account's, read again when it changes.
  const [typedOn, setTyped] = useState(chatOnNow);
  useLayoutEffect(() => onChatOn(() => setTyped(chatOnNow())), []);
  const turnOn = useTurnChatOn();
  // (Squads: Quick board jump, read afresh as prefs change.)
  const jumpNext = squadsJumpNext();
  const [busy, setBusy] = useState(false);
  const [purchases, setPurchases] = useState(false);
  // (Arrows and highlights are drawn with a mouse: greyed on a device without one.)
  const [mouse] = useState(() => typeof matchMedia === "function" && matchMedia("(any-pointer: fine)").matches);
  // (Vibration: greyed where the device has no way to vibrate, and on an iPhone, which gives web pages no tick: haptics.ts.)
  const [greyed] = useState(() => vibrationGreyed(hapticWay()));
  const canVibrate = greyed === null;
  const u = profile?.user;
  // (A server with no accounts, local dev's: nothing to wait for.)
  const noAccounts = !!config && !config.accounts && !failed;
  const address = u?.email ?? u?.typedEmail ?? null;
  // (An address its emails could go to: a confirmed one, or Google's.)
  const mails = !!u?.signedIn && (!!u.email || u.google);
  // (Tests: `data-settled` once the account's answers are in (its profile and then the friends list, or why either failed; none to wait
  // for with accounts off), so what waits on them is drawn: e2e/languages.spec.ts measures the page then, Dec 19. "1": all
  // came; "failed": one didn't, so a section is missing, greyed or in trouble, and the page isn't the one to compare.)
  useFriends();
  const friends = friendsLoad();
  const settled = !!config && (!config.accounts || !!failed || (!!profile && friends !== "waiting"));
  const loaded = !config?.accounts || (!failed && friends === "done");
  return (
    <div class="fd-page fd-settings" data-settled={settled ? (loaded ? "1" : "failed") : undefined}>
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>{t("settings.title")}</h1>
        <span class="fd-head-spacer" />
      </header>

      <InstallCard />

      <section class="fd-section">
        <h2 class="fd-label">{t("settings.language")}</h2>
        <LanguageChoice />
      </section>

      <section class="fd-section">
        <h2 class="fd-label">{t("settings.theme")}</h2>
        <ThemeChoice />
      </section>

      <section class="fd-section">
        <h2 class="fd-label">{t("settings.sound")}</h2>
        <Toggle
          title={t("settings.soundTitle")}
          checked={!isMuted()}
          onChange={(on) => {
            unlockAudio();
            setMuted(!on);
          }}
        />
        <Toggle title={t("settings.music")} checked={!isMuted() && musicOn()} disabled={isMuted()} onChange={setMusicOn}>
          {isMuted() ? t("settings.musicOff") : t("settings.musicInfo")}
        </Toggle>
        {/* (The songs whole, /soundtrack: for an account, so a guest sees it greyed, as Purchases.) */}
        <button type="button" class={`fd-row-link settings-soundtrack${limitedGuest() ? " guest-locked" : ""}`} onClick={() => guestTap() || onSoundtrack?.()}>
          {t("settings.soundtrack")}
        </button>
        <Toggle title={t("settings.vibration")} checked={canVibrate && vibrationOn()} disabled={!canVibrate} onChange={setVibrationOn}>
          {greyed ? told("settings", greyed) : t("settings.vibrationInfo")}
        </Toggle>
        <SoundPicker title={t("settings.moveSound")} options={PIECE_SOUNDS.move} chosen={pieceSound("move").id} pick={(id) => setPieceSound("move", id).id} hear={(id) => previewPieceSound("move", id)} />
        <SoundPicker title={t("settings.captureSound")} options={PIECE_SOUNDS.capture} chosen={pieceSound("capture").id} pick={(id) => setPieceSound("capture", id).id} hear={(id) => previewPieceSound("capture", id)} />
        <SoundPicker
          title={t("settings.revealSound")}
          options={REVEAL_SOUNDS}
          chosen={getReelVoice()}
          pick={(id) => {
            setReelVoice(id as ReelVoice);
            return id;
          }}
          hear={(id) => previewReel(id as ReelVoice)}
        >
          {t("settings.revealSoundInfo")}
        </SoundPicker>
      </section>

      <section class="fd-section">
        {/* (The board list moved to the locker's Boards tab, Dec 19: docs/decisions/2026-12-19-boards-in-the-locker.md.) */}
        <h2 class="fd-label">{t("settings.board")}</h2>
        <Toggle
          title={t("settings.animations")}
          checked={anim}
          onChange={(on) => {
            setAnim(on);
            setCrowdAnimations(on);
          }}
        >
          {t("settings.animationsInfo")}
        </Toggle>
        <Toggle
          title={t("settings.trail")}
          checked={anim && trail}
          disabled={!anim}
          onChange={(on) => {
            setTrail(on);
            setCrowdTrail(on);
          }}
        >
          {t("settings.trailInfo")}
        </Toggle>
        <Toggle
          title={t("settings.premoves")}
          checked={premovesOn()}
          onChange={(on) => {
            setPremovesOn(on);
            if (!on) clearAllPremoves();
          }}
        >
          {t("settings.premovesInfo")}
        </Toggle>
        <Toggle title={t("settings.marks")} checked={boardMarksOn()} disabled={!mouse} onChange={setBoardMarksOn}>
          {t("settings.marksInfo")}
        </Toggle>
      </section>

      <section class="fd-section">
        <h2 class="fd-label">{t("settings.duel")}</h2>
        <FlagChoice flag={profile?.flag} />
        {/* (The same switch as the 1 v 1 search's: FocusSwitch.tsx.) */}
        <Toggle title={t("common.focusMode")} checked={focus} onChange={setFocusMode}>
          {t("common.focusAbout")}
        </Toggle>
      </section>

      <section class="fd-section">
        <h2 class="fd-label">{t("settings.squads")}</h2>
        <Toggle title={t("settings.jumpNext")} checked={jumpNext} onChange={setSquadsJumpNext}>
          {t("settings.jumpNextInfo")}
        </Toggle>
      </section>

      <section class="fd-section">
        <h2 class="fd-label">{t("settings.chat")}</h2>
        <Toggle title={t("settings.chatTitle")} checked={!!typedOn} disabled={typedOn === null} onChange={(on) => (on ? turnOn.ask() : void setTypedOn(false))}>
          {t("settings.chatInfo")}
        </Toggle>
        {turnOn.notice}
        <Toggle
          title={t("settings.quickChatTitle")}
          checked={chatOn}
          onChange={(on) => {
            setChatOn(on);
            setChatOff(!on);
          }}
        >
          {t("settings.quickChatInfo")}
        </Toggle>
      </section>

      <FriendSettings />

      {/* (Everything lives in one place, the HunChess Handbook: how each mode works, fair play, the privacy policy and the terms.
          Eric, Dec 1: "There's just way too much bloat in the settings.") */}
      {onHandbook && (
        <section class="fd-section">
          <h2 class="fd-label">{t("settings.howToPlay")}</h2>
          <button type="button" class="fd-row-link" onClick={onHandbook}>
            <Glyph id="book" /> {t("settings.handbook")}
          </button>
          <button type="button" class="fd-row-link" onClick={() => { replayWalkthrough(); onBack(); }}>
            <Glyph id="wave" /> {t("settings.walkthrough")}
          </button>
        </section>
      )}

      <section class="fd-section">
        <h2 class="fd-label">{t("settings.help")}</h2>
        <button type="button" class={`fd-row-link${reportLocked() ? " guest-locked" : ""}`} onClick={() => openReport("feedback")}>
          <Glyph id="speech" /> {t("settings.feedback")}
        </button>
      </section>


      {/* (Nothing moves as the page loads, Dec 30: until your account is here, ACCOUNT is the last thing on the page, as it's far taller for a
          guest than signed in, and everything from here down comes in with it at once. Didn't load: why, and Try again; Nov 20.) */}
      {!u && !noAccounts && (
        <section class="fd-section">
          <h2 class="fd-label">{t("settings.account")}</h2>
          <div class="fd-panel">{failed ? <AccountTrouble failed={failed} /> : <p class="fd-sub">{t("common.loading")}</p>}</div>
        </section>
      )}
      {config?.accounts && u && (
        <section class="fd-section">
          <h2 class="fd-label">{t("settings.account")}</h2>
          {u.signedIn ? (
            <div class="fd-toggle">
              <span class="fd-toggle-text">
                <strong>{t("settings.signedIn")}</strong>
                <span>{u.google ? `Google${u.email ? ` · ${u.email}` : ""}` : (u.email ?? u.name)}</span>
              </span>
              <button
                type="button"
                class="fd-btn small"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void signOut().catch(sayWhy).finally(() => setBusy(false));
                }}
              >
                <Fit k="settings.signOut" hold="least" />
              </button>
            </div>
          ) : config.google || config.email ? (
            <div class="fd-panel">
              <p class="fd-sub">{limitedGuest() ? t("signin.guestProfile") : t("settings.guestSignIn")}</p>
              <SignIn google={config.google} email={config.email} next="/settings" />
            </div>
          ) : (
            <p class="fd-note">{t("settings.guestDevice")}</p>
          )}
          {/* (The password, Dec 24: any signed-in account may have one, with its username. A guest sees it greyed.) */}
          <div class={`fd-toggle settings-row${u.signedIn ? "" : " disabled"}`}>
            <span class="fd-toggle-text">
              <strong>{t("settings.password")}</strong>
              <span>{t(u.password ? "settings.passwordHas" : "settings.passwordNone")}</span>
            </span>
            <button type="button" class="fd-btn small" aria-label={t(u.password ? "settings.passwordChangeIt" : "settings.passwordSetIt")} disabled={!u.signedIn || !config.passwords} onClick={() => askForPassword("settings")}>
              <Fit k={u.password ? "settings.passwordChange" : "settings.passwordSet"} />
            </button>
          </div>
          {/* (Sign out everywhere, Dec 3, the accounts audit: every session of the account ends, this device's too, as after a sign-in on a
              shared computer. Nothing hidden: a guest sees it greyed and can't tap it, as a guest has no other device to sign out.) */}
          <button
            type="button"
            class={`fd-row-link settings-everywhere${u.signedIn ? "" : " guest-locked"}`}
            disabled={!u.signedIn || busy}
            onClick={() => {
              setBusy(true);
              void signOut(true).catch(sayWhy).finally(() => setBusy(false));
            }}
          >
            {t("settings.signOutEverywhere")}
          </button>
          {/* (A guest where sign-in is set up: greyed, and a tap opens the sign-up prompt. Review m1.) */}
          <button type="button" class={`fd-row-link settings-purchases${limitedGuest() ? " guest-locked" : ""}`} onClick={() => guestTap() || setPurchases(true)}>
            {t("settings.purchases")}
          </button>
          {purchases && <PurchasesSheet onClose={() => setPurchases(false)} />}
          <AccountData />
        </section>
      )}
      {/* (The two email boxes, Dec 2 (docs/decisions/2026-12-02-email-choices.md): a signed-in account's choices, changed here (the privacy
          policy says so: the #1130 review's 5). Nothing hidden: greyed and off without an email to send to, a guest's
          included. Every new account starts with both off, Dec 24.) */}
      {config?.accounts && u && (
        <section class="fd-section">
          <h2 class="fd-label">{t("settings.email")}</h2>
          {/* (Your confirmed email, Dec 24: added here by its code, once. The way back to it after "Confirm your email" was closed.) */}
          <div class={`fd-toggle settings-row${u.signedIn ? "" : " disabled"}`}>
            <span class="fd-toggle-text">
              <strong>{t("settings.yourEmail")}</strong>
              <span class={address ? "settings-address" : undefined}>{address ?? t("settings.yourEmailNone")}</span>
              {!u.email && u.typedEmail && <span>{t("settings.yourEmailTyped")}</span>}
            </span>
            <button type="button" class="fd-btn small" disabled={!u.signedIn || !!u.email || !config.email} onClick={() => askForEmailCode(u.typedEmail ?? "", false)}>
              <Fit k={u.typedEmail && !u.email ? "settings.yourEmailConfirm" : "settings.yourEmailAdd"} />
            </button>
          </div>
          <Toggle title={t("settings.emailUpdates")} checked={mails && !!profile?.emails?.updates} disabled={!mails} onChange={(on) => void saveEmailChoices({ updates: on })}>
            {t("settings.emailUpdatesInfo")}
          </Toggle>
          <Toggle title={t("settings.emailOffers")} checked={mails && !!profile?.emails?.offers} disabled={!mails} onChange={(on) => void saveEmailChoices({ offers: on })} />
          <p class="fd-note">{t("settings.emailNote")}</p>
        </section>
      )}

      {/* (The tutorials, at the bottom for good: Eric, Dec 23. Only an admin's testing comes after.) */}
      {(u || noAccounts) && <TutorialsSection />}

      {/* (The switch stays when it hides everything else: it's the way back. Every admin tool asks admin-tools.ts. Dec 30.) */}
      {adminAccount() && (
        <section class="fd-section">
          <h2 class="fd-label">TESTING</h2>
          <Toggle title="See the game as a player" checked={!adminTools()} onChange={(on) => showAdminTools(!on)}>
            Hides every admin tool, extra and test switch on this device, so the game looks and plays as it does for a player. The page loads again.
          </Toggle>
          <LadderWhileAPlayer />
          {adminTools() && (
            <>
              <p class="fd-note">For testers (admins). Players never see these: for them practice mode is off, and the eval bar is off for everyone.</p>
              <Toggle title="Practice mode" checked={practiceOn()} onChange={setPracticeOn}>
                Unlimited power-ups (the engine's top 3 moves, any time). You're marked <Glyph id="bulb" label="with a light bulb" /> on the leaderboard.
              </Toggle>
              {/* (Off for everyone since Nov 1: shown, switched off and not tappable; the stored choice is ignored.) */}
              <Toggle title="Eval bar" checked={false} disabled onChange={() => undefined}>
                Off for now: the engine's winning chances in a bar beside the board, shown on no screen.
              </Toggle>
              <ChampionChoice />
              <ChampionOpening />
              <TowerFloorJump />
              <TestLadder />
              <SantaUnlock />
              <SoundReport />
              {/* (The sizes page, Dec 13: every screen at every key size, one admin tool among these. sizes/SizesPage.tsx.) */}
              <a class="fd-row-link" href="/sizes" data-testid="sizes-link">
                Screen sizes ›
              </a>
            </>
          )}
        </section>
      )}
    </div>
  );
}

export const SettingsScreen = worded(SettingsPage, ["settings"], <div class="screen"><PageLoading /></div>);
