import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { OnTop } from "../back-steps.ts";
import { useRedrawOn } from "../hooks.ts";
import { isMuted, onMuteChange, setMuted, unlockAudio } from "../sound.ts";
import { musicOn, onMusicChange, setMusicOn } from "../music.ts";
import { crowdAnimations, crowdTrail, onPrefsChange, setCrowdAnimations, setCrowdTrail } from "../prefs.ts";
import { setThemePref, useTheme } from "../theme.ts";
import { openReport, reportLocked } from "./Problems.tsx";
import { openSignUp } from "../signup-prompt.ts";
import { forgetPage } from "../match-wait.tsx";
import { t } from "../i18n/index.ts";

/**
 * Resigning and leaving a match, the way chess sites do it (Eric, Oct 13; DECISIONS.md, "Resign: leaving a match in
 * every mode"), and the match's options (Eric, Oct 24 and Oct 25; docs/decisions/2026-10-24-match-menu.md and
 * 2026-10-25-gear-everywhere.md). In the top line of every screen with a chessboard, at its right end, the same on a
 * phone and a computer: a gear button opening a list in the middle of the screen, over the match, which is blurred and
 * faded: Sound, Animations, Motion trail (a crowd match only), Light / Dark, Resign or Leave, and Report a bug. A tap
 * outside the list, its X or Escape closes it. Resign, Leave and Report a bug each ask once more in a centered confirm, Cancel
 * focused. No undo, no draw offers (Eric: not now).
 */

/** What leaving means right now, for the control and its confirm (null: nothing to leave). */
export interface MatchExit {
  /** "resign": the match is on and you're in it (a loss). "leave": before move 1, or once you're out (nothing changes). */
  kind: "resign" | "leave";
  /** The confirm's line: what happens. */
  note: string;
  /** The same line when you leave to join a friend instead of going home. */
  joinNote?: string;
  /** Leaves (after the confirm). */
  go: () => void;
  /** Where a screen words its leave its own way (Auto chess: the row "Leave", the question "Leave this game?"). */
  row?: string;
  ask?: string;
}

/** The game's computer layout (styles.css, "Computer layout"). */
export const COMPUTER_LAYOUT = "(min-width: 900px) and (min-height: 600px)";
/** A computer with a mouse (not a touch screen: a tablet on its side keeps its layout, Nov 1): the screens of Nov 1's
 * computer layout (the side menu, the boss bar at the top, the column's tools). */
export const MOUSE_LAYOUT = "(min-width: 900px) and (min-height: 600px) and (hover: hover) and (pointer: fine)";
/** The side menu beside a game screen (FrontMenu.tsx GameFrame; game-frame.css): a computer with a mouse from 1024 px, where home's frame
 * starts (Dec 17, the 50 v 50 playtest: at 900 × 700 home had the phone's top bar and the match the side menu). */
export const GAME_MENU = "(min-width: 1024px) and (min-height: 600px) and (hover: hover) and (pointer: fine)";
/** The 50 v 50's computer frame (Nov 26, Eric's approved mock; board-size.css, "The 50 v 50's frame"): a computer with a mouse wide
 * enough for the scoreboard beside the board. Its top row is labeled, and the power-ups, the gear, the vote box and the chat are the
 * column beside the board. */
export const CROWD_FRAME = "(min-width: 1100px) and (min-height: 600px) and (hover: hover) and (pointer: fine)";

/** A flag (resign), drawn so it looks the same everywhere (an emoji flag doesn't). */
export function FlagIcon({ size = 18 }: { size?: number }) {
  return (
    <svg class="mm-flag-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M5.5 21.5V3.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none" />
      <path d="M6 4.6c2.4-1.4 4.7-1.3 6.9 0.1s4.4 1.5 6.6 0.2v8.8c-2.2 1.3-4.4 1.2-6.6-0.2S8.4 12 6 13.4z" fill="currentColor" />
    </svg>
  );
}

/** The options' gear (the match's top line), drawn like the flag: a ring with eight teeth, in currentColor. */
export function GearIcon({ size = 20 }: { size?: number }) {
  return (
    <svg class="mm-gear-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <circle cx="12" cy="12" r="6.5" />
        <circle cx="12" cy="12" r="2.4" stroke-width="2.2" />
        <path d="M18.5 12h3M12 18.5v3M5.5 12h-3M12 5.5v-3M16.6 16.6l2.1 2.1M7.4 16.6l-2.1 2.1M7.4 7.4l-2.1-2.1M16.6 7.4l2.1-2.1" />
      </g>
    </svg>
  );
}

const title = (e: MatchExit) => e.ask ?? (e.kind === "resign" ? t("match.askResign") : t("match.askLeave"));
const word = (e: MatchExit) => (e.kind === "resign" ? t("match.resign") : t("match.leave"));
const rowLabel = (e: MatchExit) => e.row ?? (e.kind === "resign" ? t("match.resign") : t("match.leaveMatch"));

/**
 * A confirm: what happens, Cancel and the go button, centered over the blurred match. Focus starts on Cancel: Enter or a
 * stray tap never goes through by itself. `never`: a "Don't show this again" box above the buttons (the Battle Tower's squad heads-up,
 * Dec 4), its state the caller's.
 */
export function Confirm({ heading, note, icon, go, onCancel, onGo, never }: { heading: string; note: string; icon?: ComponentChildren; go: string; onCancel: () => void; onGo: () => void; never?: { on: boolean; set: (on: boolean) => void } }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  return (
    <div class="mm-confirm" role="alertdialog" aria-modal="true" aria-labelledby="mm-confirm-title" aria-describedby="mm-confirm-note" onClick={(e) => e.stopPropagation()}>
      <OnTop close={onCancel} />
      {/* (The question and what happens in one short paragraph.) */}
      <p class="mm-confirm-text">
        <strong class="mm-confirm-title" id="mm-confirm-title">
          {icon}
          {heading}
        </strong>{" "}
        <span class="mm-confirm-note" id="mm-confirm-note">
          {note}
        </span>
      </p>
      {never && (
        <label class="mm-confirm-never">
          <input type="checkbox" checked={never.on} onChange={(e) => never.set(e.currentTarget.checked)} />
          {t("common.dontShowAgain")}
        </label>
      )}
      <div class="mm-confirm-actions">
        <button type="button" class="mm-btn" ref={cancel} onClick={onCancel}>
          {t("common.cancel")}
        </button>
        <button type="button" class="mm-btn mm-go" onClick={onGo}>
          {icon}
          {go}
        </button>
      </div>
    </div>
  );
}

/** The leave confirm (Resign, or Leave): leaves at once after the second tap. */
export function ConfirmExit({ exit, onCancel }: { exit: MatchExit; onCancel: () => void }) {
  return (
    <Confirm
      heading={title(exit)}
      note={exit.note}
      icon={exit.kind === "resign" ? <FlagIcon size={15} /> : undefined}
      go={word(exit)}
      onCancel={onCancel}
      onGo={() => {
        onCancel();
        // (Left on purpose: the way back isn't into its page.)
        forgetPage();
        exit.go();
      }}
    />
  );
}

/** Report a bug, asked first (the report form covers the game; the match keeps going under it). */
function ConfirmReport({ onCancel, onReport }: { onCancel: () => void; onReport: () => void }) {
  return <Confirm heading={t("match.askReport")} note={t("match.reportNote")} go={t("match.report")} onCancel={onCancel} onGo={onReport} />;
}

/** One row of the list (48 px, a divider above it): the label on the left, its control on the right. (No icons: Eric, Dec 10.) */
function ListRow(props: { label: string; control?: ComponentChildren; className?: string; role?: "switch"; "aria-checked"?: boolean; disabled?: boolean; onClick: () => void }) {
  const { label, control, className, ...rest } = props;
  return (
    <button type="button" class={`mm-item${className ? ` ${className}` : ""}`} {...rest}>
      <span class="mm-item-label">{label}</span>
      {control}
    </button>
  );
}

/** An on/off row (the same switch as Settings): the state shows as On or Off on the right. (A screen's own rows: `extra`.) */
export function SwitchRow({ label, on, disabled, onClick }: { label: string; on: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <ListRow
      label={label}
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      control={
        <span class={`mm-switch${on ? " on" : ""}`} aria-hidden="true">
          {on ? t("match.on") : t("match.off")}
        </span>
      }
    />
  );
}

/**
 * A row with a few settings a tap steps through, the gear's own pill showing the one chosen (lit unless it's the last,
 * "Off"): a three-way choice in the space of an on/off row, so the list keeps its size. (A screen's own rows: `extra`.)
 */
export function CycleRow({ label, value, lit, onClick }: { label: string; value: string; lit: boolean; onClick: () => void }) {
  return (
    <ListRow
      label={label}
      onClick={onClick}
      control={<span class={`mm-switch${lit ? " on" : ""}`}>{value}</span>}
    />
  );
}

/** Sound on or off (the same switch as the sound button). */
function SoundRow() {
  const [m, setM] = useState(isMuted());
  useLayoutEffect(() => onMuteChange(() => setM(isMuted())), []);
  return (
    <SwitchRow
      label={t("match.sound")}
      on={!m}
      onClick={() => {
        unlockAudio();
        setMuted(!m);
      }}
    />
  );
}

/** Music on or off (Settings → Sound's switch): greyed while the sound is off, which silences it too. */
function MusicRow() {
  useRedrawOn(onMuteChange);
  useRedrawOn(onMusicChange);
  const m = isMuted();
  return <SwitchRow label={t("match.music")} on={!m && musicOn()} disabled={m} onClick={() => setMusicOn(!musicOn())} />;
}

/**
 * Animations (every mode) and, in a crowd match, Motion trail (Settings → Board, the same prefs, the same rule: the trail
 * is off, and can't be switched, while the animations are off). Kept in step with Settings through onPrefsChange.
 */
function AnimationRows({ crowd, own }: { crowd: boolean; own?: OwnAnimations }) {
  useRedrawOn(onPrefsChange);
  const anim = crowdAnimations();
  const trail = crowdTrail();
  if (own) return <SwitchRow label={t("match.animations")} on={own.on} onClick={own.toggle} />;
  return (
    <>
      <SwitchRow label={t("match.animations")} on={anim} onClick={() => setCrowdAnimations(!anim)} />
      {crowd && <SwitchRow label={t("match.motionTrail")} on={anim && trail} disabled={!anim} onClick={() => setCrowdTrail(!trail)} />}
    </>
  );
}

/**
 * Light or dark (Eric, Nov 1): the same pick as Settings → Theme (theme.ts, shared and remembered on this device), shown as
 * the theme on screen now; a tap picks the other one. Settings lists it as "Light" or "Dark" too.
 */
function ThemeRow() {
  const { theme } = useTheme();
  const light = theme === "light";
  return <CycleRow label={t("match.lightDark")} value={light ? t("match.light") : t("match.dark")} lit onClick={() => setThemePref(light ? "dark" : "light")} />;
}

/**
 * What's open: the list ("menu"), its Resign or Leave confirm, or its Report confirm. Kept outside the control: a match
 * screen is drawn afresh when the phase changes (a move's reveal, the next move, a stage break), with a new control in
 * its top line, and a list or confirm someone just opened stays open through that rather than vanishing under their
 * thumb.
 */
type Open = null | "menu" | "confirm" | "report";
let openNow: Open = null;
const openSeen = new Set<(o: Open) => void>();

function setOpenNow(o: Open) {
  openNow = o;
  for (const f of openSeen) f(o);
}

/** A screen's own action row in the list (`extra`: the 1 v 1 test ladder's Win and Lose). Pressed, the list closes and it acts. */
export function ActionRow({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <ListRow
      className="mm-action"
      label={label}
      disabled={disabled}
      onClick={() => {
        setOpenNow(null);
        onClick();
      }}
    />
  );
}

/** Opens the match's Resign or Leave confirm, as its gear's row does (a screen's own Resign button: the 1 v 1's panel on a computer).
 * The gear's control shows it, so a screen calling this has a MatchMenu with the same `exit`. */
export function openExitConfirm() {
  setOpenNow("confirm");
}

function useOpen(): [Open, (o: Open) => void] {
  const [open, set] = useState<Open>(openNow);
  useLayoutEffect(() => {
    openSeen.add(set);
    set(openNow);
    return () => {
      openSeen.delete(set);
      // (Gone for good, not drawn again in the next phase: the next match's control starts closed.)
      setTimeout(() => {
        if (!openSeen.size) openNow = null;
      }, 0);
    };
  }, []);
  return [open, setOpenNow];
}

/** A screen's own Animations setting in place of Settings → Board's (the Colosseum's, Nov 2: "the colosseum settings are separate"). */
export interface OwnAnimations {
  on: boolean;
  toggle: () => void;
}

/**
 * The control at the right end of a match screen's top line: a gear, opening the list in the middle of the screen. `exit`
 * null: nothing to leave right now. `crowd`: the match is a crowd match (Crowd, a raid), which adds the Motion trail row
 * (Animations is in every mode). `extra`: a screen's own rows, after Animations.
 * `exitRow` false: the screen has its own way to leave (Focus mode's flag), whose confirm still shows here.
 * `animations`: a screen's own Animations setting, shown in that row in place of Settings → Board's (the Colosseum's).
 */
export function MatchMenu({ exit, exitRow = true, crowd = false, extra, animations }: { exit: MatchExit | null; exitRow?: boolean; crowd?: boolean; extra?: ComponentChildren; animations?: OwnAnimations }) {
  const [open, setOpen] = useOpen();
  // (Nothing to leave any more, the sheet asking about it goes; Escape closes it.)
  useEffect(() => {
    if (!exit && open === "confirm") setOpen(null);
  }, [!exit]);
  // (A layout effect: the listener is there before the list can be seen, so an Escape pressed straight after the open
  // closes it. A passive effect runs after the next paint, and a key in that gap was lost, once in CI, Oct 24.)
  useLayoutEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [open]);
  return (
    <span class="mm">
      <button type="button" class={`mm-more${open ? " on" : ""}`} data-tut="match-gear" aria-label={t("match.options")} aria-haspopup="dialog" aria-expanded={!!open} onClick={() => setOpen(open ? null : "menu")}>
        <span aria-hidden="true">
          <GearIcon />
        </span>
      </button>
      {open && (
        // (The layer over the match: a tap on it, outside the list or the confirm, closes it. Blurred and faded.)
        <div class="mm-scrim" onClick={() => setOpen(null)}>
          <OnTop game close={() => setOpen(null)} />
          {open === "menu" ? (
            <div class="mm-panel" role="dialog" aria-label={t("match.options")} onClick={(e) => e.stopPropagation()}>
              <div class="mm-head">
                <h2 class="mm-title">{t("match.optionsTitle")}</h2>
                <button type="button" class="mm-x" aria-label={t("match.close")} onClick={() => setOpen(null)}>
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
              <div class="mm-list">
                <SoundRow />
                <MusicRow />
                <AnimationRows crowd={crowd} own={animations} />
                <ThemeRow />
                {extra}
                {exit && exitRow && <ListRow className="mm-exit" label={rowLabel(exit)} onClick={() => setOpen("confirm")} />}
                <ListRow label={t("match.reportBug")} className={reportLocked() ? "guest-locked" : undefined} onClick={() => (reportLocked() ? openSignUp() : setOpen("report"))} />
              </div>
            </div>
          ) : open === "confirm" ? (
            exit && <ConfirmExit exit={exit} onCancel={() => setOpen(null)} />
          ) : (
            <ConfirmReport
              onCancel={() => setOpen("menu")}
              onReport={() => {
                setOpen(null);
                openReport("bug");
              }}
            />
          )}
        </div>
      )}
    </span>
  );
}
