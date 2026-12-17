import { replayWalkthrough } from "../components/Walkthrough.tsx";
import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { InstallCard } from "../components/InstallCard.tsx";
import { FriendSettings } from "../components/Friends.tsx";
import { openReport, reportLocked } from "../components/Problems.tsx";
import { SignIn } from "../components/SignIn.tsx";
import { AccountData } from "../components/AccountData.tsx";
import { PurchasesSheet } from "./Coins.tsx";
import { BackButton } from "../components/FrontDoor.tsx";
import { account, boardOn, limitedGuest, putOnBoard, refreshProfile, saveEmailChoices, saveFlag, signOut, tooYoung, type Flag } from "../account.ts";
import { countryName, flagFont } from "../components/CountryFlag.tsx";
import { guestTap } from "../signup-prompt.ts";
import { AccountTrouble } from "../components/AccountTrouble.tsx";
import { chatOn as chatOnNow, onChatOn, setChatOn as setTypedOn } from "../chat-on.ts";
import { useTurnChatOn } from "../components/ChatOptIn.tsx";
import { BOARD_COLORS, boardColorsShown, boardMarksOn, setAccountBoard, chatOff, crowdAnimations, crowdTrail, onPrefsChange, practiceOn, premovesOn, setBoardColors, setBoardMarksOn, setChatOff, setCrowdAnimations, setCrowdTrail, setPracticeOn, setPremovesOn, setSquadsJumpNext, setVibrationOn, squadsJumpNext, vibrationOn, type BoardColors } from "../prefs.ts";
import { JUMP_NEXT_INFO, JUMP_NEXT_LABEL } from "../squads-view.ts";
import { clearAllPremoves } from "../board/yours.ts";
import { hapticWay, vibrationGreyed } from "../haptics.ts";
import { REEL_VOICES, getReelVoice, isMuted, onMuteChange, previewPieceSound, previewReel, setMuted, setReelVoice, soundReport, unlockAudio, type ReelVoice } from "../sound.ts";
import { PIECE_SOUNDS, pieceSound, setPieceSound } from "../piece-sounds.ts";
import { musicOn, onMusicChange, setMusicOn } from "../music.ts";
import { useAccount } from "./Profile.tsx";
import { setThemePref, useTheme, type ThemePref } from "../theme.ts";
import { BATTLE_TOWER, BOARD_SKINS, COUNTRY_CODES, GUEST_LINES, boardItemId, boardOfItem, cleanCountry, flagEmoji } from "@chessroyale/core";
import { towerApi } from "../tower.ts";
import { Glyph } from "../components/Glyph.tsx";
import { focusMode, setFocusMode } from "../scoresheets/focus.ts";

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
function SoundPicker(props: { title: string; options: readonly SoundOption[]; chosen: string; pick: (id: string) => string; hear: (id: string) => void; children: ComponentChildren }) {
  const { title, options, pick, hear, children } = props;
  const [chosen, setChosen] = useState(props.chosen);
  const [open, setOpen] = useState(false);
  return (
    <div class="ps-picker">
      <button type="button" class="ps-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <strong>{title}</strong>
        <span class="ps-now">{options.find((o) => o.id === chosen)?.label}</span>
        <span class="ps-chev" aria-hidden="true">{"▾"}</span>
      </button>
      <div class="ps-note">{children}</div>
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
                <strong>{o.label}</strong>
                <span>{o.note}</span>
              </button>
              <button type="button" class="ps-play" aria-label={`Play ${o.label}`} onClick={() => hear(o.id)}>
                {"\u25B6\uFE0E"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Light or dark: Match device (until someone picks), Light or Dark. The same pick as the sun button. */
const THEMES: { id: ThemePref; label: string }[] = [
  { id: "system", label: "Match device" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];
function ThemeChoice() {
  const { pref } = useTheme();
  return (
    <div class="fd-seg" role="radiogroup" aria-label="Theme">
      {THEMES.map((t) => (
        <button type="button" role="radio" key={t.id} aria-checked={pref === t.id} class={pref === t.id ? "on" : ""} onClick={() => setThemePref(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** The board colors, as the choice names them (Eric, Oct 18): the dark squares; Classic is the board as it always was. */
/** The free three's names (Dec 12: "Gold" became "Classic Gold", beside the board keeper's Gold Board). */
const BOARD_COLOR_LABELS: Record<BoardColors, string> = { classic: "Classic", green: "Green", gold: "Classic Gold" };

/** A square of a preview's four by four, by column and row from its top left. */
const at = (col: number, row: number) => ({ transform: `translate(${col * 100}%, ${row * 100}%)` });

/**
 * Board colors: small boards side by side, each a few squares in its own colors (the stylesheet colors them from
 * `data-board-colors`, as it does the real boards) with the last move, a piece, a move dot and a capture ring on them,
 * so you see how it will look. The free three, then every board you have bought from the board keeper in the town shop (Dec 12), in
 * his list's order. Tap one and every board changes at once. A free one is this device's; a bought one is saved on your account (and
 * a free one tapped takes it off). Only you see your choice.
 */
function BoardColorsChoice() {
  const owned = account().profile?.shop?.owned ?? [];
  const skins = BOARD_SKINS.filter((b) => owned.includes(boardItemId(b.id)));
  const chosen = boardColorsShown();
  const choices: { id: string; label: string; pick: () => void }[] = [
    ...BOARD_COLORS.map((id) => ({
      id: id as string,
      label: BOARD_COLOR_LABELS[id],
      pick: () => {
        setBoardColors(id);
        if (boardOn()) {
          setAccountBoard(null);
          void putOnBoard(null).catch(() => setAccountBoard(boardOfItem(boardOn() ?? "")?.id ?? null));
        }
      },
    })),
    ...skins.map((b) => ({
      id: b.id,
      label: b.name,
      pick: () => {
        setAccountBoard(b.id);
        void putOnBoard(boardItemId(b.id)).catch(() => setAccountBoard(boardOfItem(boardOn() ?? "")?.id ?? null));
      },
    })),
  ];
  return (
    <div class="ps-picker">
      <span class="fd-toggle-text">
        <strong>Board colors</strong>
        <span>The colors of every board you play on. Only you see your choice.</span>
      </span>
      <div class="bcol-list" role="radiogroup" aria-label="Board colors">
        {choices.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={chosen === c.id}
            aria-label={c.label}
            data-board-colors={c.id}
            class={`bcol-opt${chosen === c.id ? " on" : ""}`}
            onClick={c.pick}
          >
            <span class="bcol-preview hb-pieces" aria-hidden="true">
              <i class="bcol-sq bcol-last" style={at(2, 3)} />
              <i class="bcol-sq bcol-last" style={at(2, 2)} />
              <i class="bcol-sq bcol-sel" style={at(1, 2)} />
              <i class="bcol-sq bcol-dot" style={at(0, 0)} />
              <i class="bcol-sq bcol-dot" style={at(2, 0)} />
              <i class="bcol-sq bcol-dot" style={at(3, 1)} />
              <i class="bcol-sq bcol-ring" style={at(3, 3)} />
              <piece class="pawn black" style={at(3, 3)} />
              <piece class="pawn white" style={at(2, 2)} />
              <piece class="knight white" style={at(1, 2)} />
            </span>
            <strong>{c.label}</strong>
          </button>
        ))}
      </div>
    </div>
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
      <Toggle title="Show my flag" checked={!!flag?.show} disabled={!flag} onChange={(on) => void saveFlag({ show: on })}>
        Your country's flag shows after your name in 1 v 1 games.
      </Toggle>
      <label class={`fd-toggle fd-country${off ? " disabled" : ""}`}>
        <span class="fd-toggle-text">
          <strong>Country</strong>
          <span>{country ? "We guessed it from where you were connecting. Change it here if it's wrong." : "Pick the country whose flag shows after your name."}</span>
        </span>
        <select aria-label="Country" value={country ?? ""} disabled={off} onChange={(e) => void saveFlag({ country: e.currentTarget.value })}>
          {!country && (
            <option value="" disabled>
              Pick a country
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
 * bugs, feedback, ideas), installing and your sign-in; and for admins, testing (practice mode, the eval bar, and the shelved Auto chess demo).
 */
export function SettingsScreen({ onBack, onHandbook, onAutoChess }: { onBack: () => void; onHandbook?: () => void; onAutoChess?: () => void }) {
  const { config, profile, failed } = useAccount();
  const [, rerender] = useState(0);
  useEffect(() => onMuteChange(() => rerender((n) => n + 1)), []);
  useEffect(() => onMusicChange(() => rerender((n) => n + 1)), []);
  // (Testing's switches read as they are now: who's a tester is known once the account loads.)
  useEffect(() => onPrefsChange(() => rerender((n) => n + 1)), []);
  const [anim, setAnim] = useState(crowdAnimations);
  const [trail, setTrail] = useState(crowdTrail);
  const [focus, setFocus] = useState(focusMode);
  const [chatOn, setChatOn] = useState(() => !chatOff());
  // Chat's opt-in (chat-on.ts): the account's, read again when it changes.
  const [typedOn, setTyped] = useState(chatOnNow);
  useEffect(() => onChatOn(() => setTyped(chatOnNow())), []);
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
  return (
    <div class="fd-page fd-settings">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>Settings</h1>
        <span class="fd-head-spacer" />
      </header>

      <InstallCard />

      <section class="fd-section">
        <h2 class="fd-label">THEME</h2>
        <ThemeChoice />
      </section>

      <section class="fd-section">
        <h2 class="fd-label">SOUND</h2>
        <Toggle
          title="Sound"
          checked={!isMuted()}
          onChange={(on) => {
            unlockAudio();
            setMuted(!on);
          }}
        >
          Every sound in the game.
        </Toggle>
        <Toggle title="Music" checked={!isMuted() && musicOn()} disabled={isMuted()} onChange={setMusicOn}>
          {isMuted() ? "Turn on Sound to hear the music." : "Each boss's theme during the battle."}
        </Toggle>
        <Toggle title="Vibration" checked={canVibrate && vibrationOn()} disabled={!canVibrate} onChange={setVibrationOn}>
          {greyed ?? "A light tick when you pick up and move a piece, and a buzz at some boss moments."}
        </Toggle>
        <SoundPicker title="Move sound" options={PIECE_SOUNDS.move} chosen={pieceSound("move").id} pick={(id) => setPieceSound("move", id).id} hear={(id) => previewPieceSound("move", id)}>
          The sound a piece makes as it lands. Tap {"\u25B6\uFE0E"} to hear one.
        </SoundPicker>
        <SoundPicker title="Capture sound" options={PIECE_SOUNDS.capture} chosen={pieceSound("capture").id} pick={(id) => setPieceSound("capture", id).id} hear={(id) => previewPieceSound("capture", id)}>
          The sound when a piece takes another.
        </SoundPicker>
        <SoundPicker
          title="Reveal sound"
          options={REVEAL_SOUNDS}
          chosen={getReelVoice()}
          pick={(id) => {
            setReelVoice(id as ReelVoice);
            return id;
          }}
          hear={(id) => previewReel(id as ReelVoice)}
        >
          The sound while the crowd's move is being chosen.
        </SoundPicker>
      </section>

      <section class="fd-section">
        <h2 class="fd-label">BOARD</h2>
        <BoardColorsChoice />
        <Toggle
          title="Animations"
          checked={anim}
          onChange={(on) => {
            setAnim(on);
            setCrowdAnimations(on);
          }}
        >
          Each pick shows as a ghost piece on its square. When it's off, you see only names over the picked squares.
        </Toggle>
        <Toggle
          title="Motion trail"
          checked={anim && trail}
          disabled={!anim}
          onChange={(on) => {
            setTrail(on);
            setCrowdTrail(on);
          }}
        >
          Each pick flies from its piece to its square.
        </Toggle>
        <Toggle
          title="Premoves"
          checked={premovesOn()}
          onChange={(on) => {
            setPremovesOn(on);
            if (!on) clearAllPremoves();
          }}
        >
          Make your move during the other side's turn, and it plays as soon as your turn comes. A phone holds one move (tap to
          cancel it), and a computer can line up several (right-click to cancel).
        </Toggle>
        <Toggle title="Arrows and highlights" checked={boardMarksOn()} disabled={!mouse} onChange={setBoardMarksOn}>
          With a mouse, right-drag to draw an arrow and right-click to color a square (hold Ctrl, Alt or Shift for other colors).
          A left-click clears them, and only you see them.
        </Toggle>
      </section>

      <section class="fd-section">
        <h2 class="fd-label">1 V 1</h2>
        <FlagChoice flag={profile?.flag} />
        {/* (Scoresheets, part 3, Dec 17: off unless switched on, per device; scoresheets/DuelEtchings.tsx.) */}
        <Toggle
          title="Focus mode"
          checked={focus}
          onChange={(on) => {
            setFocus(on);
            setFocusMode(on);
          }}
        >
          Turns off the scoresheet counts that pop up by a player's clock when a move adds to them. You can still tap a player's pawn to see their scoresheet.
        </Toggle>
      </section>

      <section class="fd-section">
        <h2 class="fd-label">SQUADS</h2>
        <Toggle title={JUMP_NEXT_LABEL} checked={jumpNext} onChange={setSquadsJumpNext}>
          {JUMP_NEXT_INFO}
        </Toggle>
      </section>

      <section class="fd-section">
        <h2 class="fd-label">CHAT</h2>
        <Toggle title="Chat" checked={typedOn} onChange={(on) => (on ? turnOn.ask() : void setTypedOn(false))}>
          Messages other players type. We filter hate speech and slurs, and you can report anyone by tapping their name.
        </Toggle>
        {turnOn.notice}
      </section>

      <section class="fd-section">
        <h2 class="fd-label">QUICK CHAT</h2>
        <Toggle
          title="Quick chat"
          checked={chatOn}
          onChange={(on) => {
            setChatOn(on);
            setChatOff(!on);
          }}
        >
          Preset lines and emoji in online matches. Pick yours in your profile, under Quick chat and emoji. When it's off, you don't see or send any.
        </Toggle>
      </section>

      <FriendSettings />

      {/* (Everything lives in one place, the HunChess Handbook: how each mode works, fair play, the privacy policy and the terms.
          Eric, Dec 1: "There's just way too much bloat in the settings.") */}
      {onHandbook && (
        <section class="fd-section">
          <h2 class="fd-label">HOW TO PLAY</h2>
          <button type="button" class="fd-row-link" onClick={onHandbook}>
            <Glyph id="book" /> HunChess Handbook ›
          </button>
          <button type="button" class="fd-row-link" onClick={() => { replayWalkthrough(); onBack(); }}>
            <Glyph id="wave" /> Show the walkthrough again ›
          </button>
        </section>
      )}

      <section class="fd-section">
        <h2 class="fd-label">HELP</h2>
        <button type="button" class={`fd-row-link${reportLocked() ? " guest-locked" : ""}`} onClick={() => openReport("feedback")}>
          <Glyph id="speech" /> Feedback ›
        </button>
      </section>


      {/* (Your account didn't load: why, and Try again, where it shows; Nov 20.) */}
      {!u && failed && (
        <section class="fd-section">
          <h2 class="fd-label">ACCOUNT</h2>
          <div class="fd-panel">
            <AccountTrouble failed={failed} />
          </div>
        </section>
      )}
      {config?.accounts && u && (
        <section class="fd-section">
          <h2 class="fd-label">ACCOUNT</h2>
          {u.signedIn ? (
            <div class="fd-toggle">
              <span class="fd-toggle-text">
                <strong>Signed in</strong>
                <span>{u.google ? `Google${u.email ? ` · ${u.email}` : ""}` : u.email}</span>
              </span>
              <button
                type="button"
                class="fd-btn small"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void signOut().finally(() => setBusy(false));
                }}
              >
                Sign out
              </button>
            </div>
          ) : config.google || config.email ? (
            <div class="fd-panel">
              <p class="fd-sub">{tooYoung() ? "You're a guest on this device." : limitedGuest() ? GUEST_LINES.profile : "You're a guest. Sign in to keep your profile on any device and to play online."}</p>
              <SignIn google={config.google} email={config.email} next="/settings" />
            </div>
          ) : (
            <p class="fd-note">You're a guest on this device.</p>
          )}
          {/* (Sign out everywhere, Dec 3, the accounts audit: every session of the account ends, this device's too, as after a sign-in on a
              shared computer. Nothing hidden: a guest sees it greyed and can't tap it, as a guest has no other device to sign out.) */}
          <button
            type="button"
            class={`fd-row-link settings-everywhere${u.signedIn ? "" : " guest-locked"}`}
            disabled={!u.signedIn || busy}
            onClick={() => {
              setBusy(true);
              void signOut(true).finally(() => setBusy(false));
            }}
          >
            Sign out everywhere: every device signed in to this account ›
          </button>
          {/* (A guest where sign-in is set up: greyed, and a tap opens the sign-up prompt. Review m1.) */}
          <button type="button" class={`fd-row-link settings-purchases${limitedGuest() ? " guest-locked" : ""}`} onClick={() => guestTap() || setPurchases(true)}>
            Purchases: what you've bought and each order number ›
          </button>
          {purchases && <PurchasesSheet onClose={() => setPurchases(false)} />}
          <AccountData />
        </section>
      )}
      {/* (The two email boxes, Dec 2 (docs/decisions/2026-12-02-email-choices.md): a signed-in account's choices, changed here (the privacy
          policy says so: the #1130 review's 5). Nothing hidden: a guest sees them greyed, at sign-up's defaults (the first ticked only in
          the US). Never made: both off.) */}
      {config?.accounts && u && (
        <section class="fd-section">
          <h2 class="fd-label">EMAIL</h2>
          <Toggle title="Account and game updates" checked={u.signedIn ? !!profile?.emails?.updates : !!config.updatesTicked} disabled={!u.signedIn} onChange={(on) => void saveEmailChoices({ updates: on })}>
            Your account, fair play (like points returned after a cheater is caught) and game updates.
          </Toggle>
          <Toggle title="Events, sponsors and offers" checked={u.signedIn && !!profile?.emails?.offers} disabled={!u.signedIn} onChange={(on) => void saveEmailChoices({ offers: on })} />
          <p class="fd-note">We don't send these emails yet, and we'll keep your choices for when we do. We always email sign-in codes and decisions about your account, such as a ban.</p>
        </section>
      )}

      {profile?.admin && (
        <section class="fd-section">
          <h2 class="fd-label">TESTING</h2>
          <p class="fd-note">For testers (admins). Players never see these: for them practice mode is off, and the eval bar is off for everyone.</p>
          <Toggle title="Practice mode" checked={practiceOn()} onChange={setPracticeOn}>
            Unlimited power-ups (the engine's top 3 moves, any time). You're marked <Glyph id="bulb" label="with a light bulb" /> on the leaderboard.
          </Toggle>
          {/* (Off for everyone since Nov 1: shown, switched off and not tappable; the stored choice is ignored.) */}
          <Toggle title="Eval bar" checked={false} disabled onChange={() => undefined}>
            Off for now: the engine's winning chances in a bar beside the board, shown on no screen.
          </Toggle>
          <TowerFloorJump />
          <TestLadder />
          <SoundReport />
          {/* (The sizes page, Dec 13: every screen at every key size, one admin tool among these. sizes/SizesPage.tsx.) */}
          <a class="fd-row-link" href="/sizes" data-testid="sizes-link">
            Screen sizes ›
          </a>
          {/* (Auto chess, the demo, shelved: Eric, Oct 19. Testers only; its screen is /autochess.) */}
          {onAutoChess && (
            <button type="button" class="fd-row-link" onClick={onAutoChess}>
              Auto chess (shelved demo) ›
            </button>
          )}
        </section>
      )}
    </div>
  );
}
