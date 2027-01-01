/**
 * Speech: the one rule for every line a boss or the God King says (Eric, Oct 10, 2026: Ginger's line came and went at
 * once). The numbers are SPEECH in settings.ts.
 *
 * - **Its time.** A line types out, then stays fully readable for a time that grows with its length (`readMs` plus
 *   `perCharMs` a character, and `longExtraMs` more past `longChars`, at most `maxReadMs`; a tester's `?talkplus=` adds
 *   to it), then fades. Nothing a screen does cuts that short: the line lives in its speaker's Voice, not in a screen,
 *   so the boss's turn ending, the next screen or the next moment don't take it away (a new screen picks it up where
 *   it was). Eric, Oct 24: "I couldn't even see what the heck he was saying… because it was so fast. And it shouldn't
 *   linger forever… they need to be like a second longer if they're like two rows or more than a certain number of
 *   words, and then even… sit out a little bit longer."
 * - **Taking turns.** Each speaker (the boss, the God King) has one Voice, and says one line at a time. A line said
 *   while another is up waits its turn, highest priority first, unless it's critical and the one up isn't: then it
 *   cuts in. A line that can't start within `waitMs` of being said is dropped (it would be stale), but for one that stays
 *   true until it's said (`sayKept`: a Freeze item's line, the ice still on; Dec 11). Chatter (the
 *   lowest, the Hidden Boss's muttering in phase 2) is said only when nothing else is (its caller checks), and any
 *   other line cuts in on it.
 * - **Never taken off unread.** Once a line has started, nothing takes it off before it has typed out and been fully
 *   readable for `minReadMs`: a line that would cut in sooner waits for that, then cuts in (still dropped after
 *   `waitMs`). (Oct 24: Babur's thinking line, which had waited its turn behind his balloon's cheer, was up for a
 *   quarter of a second when his hoops' line, critical, cut in.) The one exception, named by Eric (Nov 16): the Hidden Boss's line
 *   as he cuts one of your hearts in phase 2, "interrupting whatever he's saying" (`INTERRUPT`).
 *   And the Battle Tower's banter, small talk between bosses, goes as a power begins (`takeOff`, Dec 21).
 * - **Never hidden by a fit check.** A box that would run off the screen takes a smaller size, a step at a time, and
 *   past the last step is moved back into view (SpeechBox). Its size is settled once per line, before its first paint.
 *
 * A new boss gets all of this by saying its lines into `bossVoice` (the boss screen does it for every power moment
 * from its BossUi, the boss character for its reactions); its words show in its text box beside it, on every screen.
 * - **A voice of its own** (Oct 27, Folio's): a boss whose lines have a sound (`lineSounds`, by the line's text) is heard as
 *   each of those lines starts in the boss's voice, once, through the mute switch. No other boss has any: theirs speak in
 *   their animations' cues.
 */
import type { ComponentChildren, JSX } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { SPEECH } from "@chessroyale/core";
import { talkPlusMs, testSwitchesAllowed } from "./test-switches.ts";
import { useFrameNow } from "./components/Countdown.tsx";
import { lineLength, plainLine, sliceLine, type LineSeg } from "./speech-icons.ts";
import { mooIconSprite, type MooIconId } from "./characters/moo-icons.ts";
import { renderFrame } from "./characters/sprite.ts";
import { play, type SoundName } from "./sound.ts";
import { pacedPage, pacedTyped, type PacedLine } from "./paced-line.ts";
import { BUBBLE_DIP, awayFigure, coversMore, nowhere, overChat, overHard, pageEdges, placeBubble, placeSize, stillFits, wordsHead, type Box, type Place, type Search } from "./speech-place.ts";

/** How much a line matters: only a critical line cuts in on another (and any line on chatter); the rest wait their turn. */
export const CHATTER = -1;
export const LOW = 0;
export const NORMAL = 1;
export const CRITICAL = 2;
/** Cuts in at once on any line, firm or not (Eric, Nov 16: the Hidden Boss's line as he cuts your heart). */
export const INTERRUPT = 3;
export type Priority = typeof CHATTER | typeof LOW | typeof NORMAL | typeof CRITICAL | typeof INTERRUPT;

/**
 * A line on screen: its words, its moment (`key`), when it started and when it's gone (its fade included), and the
 * soonest another may cut in on it (`firm`: typed out and readable for SPEECH.minReadMs).
 */
export interface Spoken {
  text: string;
  key: string;
  priority: Priority;
  at: number;
  until: number;
  firm: number;
  /** Typed at its own pace, sentence by sentence (`sayPaced`: the Hidden Boss's chant), not SPEECH's. */
  paced?: PacedLine;
  /** The words under his noise, as a film's subtitle (a silly champion's: godKing.ts `kingWords`); its time is these words'. */
  sub?: string;
  /** His shortest noise, for a box the noise is too long for. */
  short?: string;
}

/** How long a line takes to type out (ms; an icon in it, Moo's `{heart}`, counts as one character: speech-icons.ts). */
export const typeMs = (text: string) => lineLength(text) * SPEECH.typeMs;
/**
 * How long a line stays fully readable once typed (ms): longer for a longer line, a second more past one row of the
 * bubble (`longChars`), up to a cap; and a tester's `?talkplus=`.
 */
export const readMs = (text: string) => {
  const n = lineLength(text);
  return Math.min(SPEECH.maxReadMs, SPEECH.readMs + SPEECH.perCharMs * n + (n > SPEECH.longChars ? SPEECH.longExtraMs : 0)) + talkPlusMs();
};
/** How long a line is up, from its first letter to the end of its fade (ms). */
export const holdMs = (text: string) => typeMs(text) + readMs(text) + SPEECH.fadeMs;
/** How many of a line's characters have typed out by `now`. */
export const typedCount = (text: string, at: number, now: number) => Math.max(0, Math.min(lineLength(text), Math.floor((now - at) / SPEECH.typeMs) + 1));

interface Waiting {
  text: string;
  key: string;
  priority: Priority;
  saidAt: number;
  /** Stays this long after it has typed out (then fades), instead of its usual time (`holdMs`). */
  hold?: number;
  paced?: PacedLine;
  /** Never dropped as stale (`sayKept`): it waits its turn however long that is. */
  kept?: boolean;
  sub?: string;
  short?: string;
}

/**
 * The sound a line is heard with as it starts in the boss's voice, by its text (Folio's chirp: characters/kits.ts fills
 * it). Only the boss's voice plays these, so the select screen's line stays its select sound alone.
 */
export const lineSounds = new Map<string, SoundName>();

/** One speaker's lines: one at a time, each for its time; see the top of this file. */
export class Voice {
  /**
   * `heard`: its lines' sounds play as they start (`lineSounds`): the boss's voice. `hook`: the test hook its box sets (test switches
   * only): `sayBoss`, `sayKing`. `words`: what the speaker makes of each line said into it (a silly champion's noise, the line its
   * subtitle), here so that no caller can miss it.
   */
  constructor(
    private readonly heard = false,
    readonly hook?: "sayBoss" | "sayKing",
    private readonly words?: (text: string, key: string) => { text: string; sub?: string; short?: string },
  ) {}
  private now: Spoken | null = null;
  private queue: Waiting[] = [];
  private said = new Set<string>();
  private listeners = new Set<() => void>();

  /**
   * Says `text` for the moment `key` (a moment said again, e.g. by a second screen, is ignored), at `at` (now: a line's
   * time runs from when this device says it, as a boss's animations run from when it first saw their moment, so a
   * busy frame never eats into it). Returns whether it was taken (shown now, or waiting its turn).
   */
  say(text: string | null | undefined, key: string, priority: Priority = NORMAL, at = Date.now(), hold?: number, paced?: PacedLine): boolean {
    return !!text && this.take({ text, key, priority, saidAt: at, hold, paced });
  }

  /**
   * A line that stays true until it's said (a Freeze item's: the ice stays on while it holds): as `say`, but never dropped as stale; it
   * waits its turn however long that is. (Main red, Dec 11: behind the God King's opening line, critical and up to 7.5 s, it waited past
   * `waitMs` and was never said.)
   */
  sayKept(text: string, key: string, priority: Priority = NORMAL, at = Date.now()): boolean {
    return this.take({ text, key, priority, saidAt: at, kept: true });
  }

  private take(asked: Waiting): boolean {
    const { key, priority, saidAt: at } = asked;
    if (this.said.has(key) || at < this.hushedUntil) return false;
    const w = this.words && asked.sub === undefined ? { ...asked, ...this.words(asked.text, key) } : asked;
    this.said.add(key);
    this.takenAt = at;
    if (this.said.size > 400) this.said.delete(this.said.values().next().value!);
    this.advance(at);
    const cur = this.now;
    if (!cur || at >= cur.until || (cutsIn(priority, cur) && (at >= cur.firm || priority === INTERRUPT))) this.start(w, at);
    else {
      this.queue.push(w);
      // Highest priority first; in the order said within one.
      this.queue.sort((a, b) => b.priority - a.priority || a.saidAt - b.saidAt);
    }
    for (const f of this.listeners) f();
    return true;
  }

  /**
   * A line typed at its own pace, sentence by sentence, and up for its own time (paced-line.ts: the Hidden Boss's chant,
   * Nov 13); otherwise as `say` (its turn, its priority, never taken off unread).
   */
  sayPaced(line: PacedLine, key: string, priority: Priority = NORMAL, at = Date.now()): boolean {
    return this.say(line.text, key, priority, at, undefined, line);
  }

  /**
   * A test's line (the boss-bar check's `sayBoss` hook, test switches only): it replaces the line up now and the queue, whatever
   * their priority, so each line of a boss is drawn in its own box in turn (e2e/boss-bar-same.spec.ts). The one exception to
   * "never taken off unread": a test hook, which the game never calls.
   */
  replace(text: string, key: string, priority: Priority = CRITICAL, at = Date.now(), sub?: string, short?: string): boolean {
    this.now = null;
    this.queue = [];
    return this.take({ text, key, priority, saidAt: at, sub, short });
  }

  /** The line up at `now`, if any (the next one in line starts as the last ends). */
  line(now = Date.now()): Spoken | null {
    this.advance(now);
    return this.now && now >= this.now.at ? this.now : null;
  }

  /** Called when a line is said (for a box to start drawing it). */
  subscribe(f: () => void): () => void {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }

  /**
   * Quiet until `until` (the Hidden Boss's cutscene, whose own boxes speak): the line up and those waiting are dropped, and nothing
   * said for a moment before `until` is taken (his fall's mumbling, the God King's remarks).
   */
  hush(until: number) {
    this.hushedUntil = until;
    this.now = null;
    this.queue = [];
    for (const f of this.listeners) f();
  }
  /**
   * Takes the lines keyed as `mine` says off at once, read or not, the one up and any waiting: only the tower's banter (tower-banter.ts),
   * as a boss's power begins, so small talk is never on the screen over a cast.
   */
  takeOff(mine: (key: string) => boolean) {
    const n = this.queue.length;
    this.queue = this.queue.filter((w) => !mine(w.key));
    const up = !!this.now && mine(this.now.key);
    if (up) this.now = null;
    if (up || this.queue.length < n) for (const f of this.listeners) f();
  }
  private hushedUntil = 0;
  private takenAt = 0;
  /** When its newest line was said (shown then, or waiting its turn since); 0: none this battle. */
  get lastSaid(): number {
    return this.takenAt;
  }
  /** Nothing up and nothing waiting at `now`. */
  silent(now = Date.now()): boolean {
    return !this.line(now) && !this.now && !this.queue.length;
  }
  /** The hush lifted early: its scene taken off the screen (the match left during it). */
  unhush() {
    this.hushedUntil = 0;
  }

  /**
   * A new battle: nothing said yet. A hush stays: online, phase 2's first word (which resets the God King's voice) can land just after
   * the cutscene has hushed both. Left mid-scene, the scene's unmount lifts it (`unhush`; review of #679, m2).
   */
  reset() {
    this.now = null;
    this.queue = [];
    this.takenAt = 0;
    this.said.clear();
    for (const f of this.listeners) f();
  }

  private start(w: Waiting, at: number) {
    // (A hold: the line stays `hold` ms after it has typed out, then fades; the result screen's conversation, RESULT_TALK. Paced: its
    // own typing and time.)
    // (A subtitled line: the time its words would take, since they're what's read.)
    const p = w.paced;
    const read = w.sub || w.text;
    const until = at + (p ? p.holdMs : w.hold === undefined ? holdMs(read) : typeMs(read) + w.hold + SPEECH.fadeMs);
    this.now = { text: w.text, key: w.key, priority: w.priority, at, until, firm: at + (p ? p.typedMs : typeMs(read)) + SPEECH.minReadMs, ...(p ? { paced: p } : {}), ...(w.sub ? { sub: w.sub, short: w.short } : {}) };
    // (Its sound once, as it starts: a line is started once.)
    const sound = this.heard ? lineSounds.get(w.text) : undefined;
    if (sound) play(sound);
  }

  /**
   * The line up ends at its time, or once it's firm when the first in line cuts in on it (cutsIn); the next in line
   * starts when it's next looked for (a box looks every frame while a line is up), so a busy frame at the handover
   * never eats into it. The one up is never restarted.
   */
  private advance(now: number) {
    if (this.now && now >= this.now.until) this.now = null;
    // (Stale ones are dropped.)
    if (this.queue.length) this.queue = this.queue.filter((w) => w.kept || now - w.saidAt <= SPEECH.waitMs);
    const w = this.queue[0];
    if (!w || (this.now && !(cutsIn(w.priority, this.now) && (now >= this.now.firm || w.priority === INTERRUPT)))) return;
    this.queue.shift();
    this.start(w, Math.max(now, w.saidAt));
  }
}

/**
 * Whether a line cuts in on the one up (once that one is firm): a critical one on any but a critical one, any on chatter; an
 * interrupting one on any, at once.
 */
const cutsIn = (priority: Priority, cur: Spoken) => priority === INTERRUPT || (priority === CRITICAL && cur.priority < CRITICAL) || (cur.priority === CHATTER && priority > CHATTER);

/** The boss's voice (one battle at a time on a device): its powers' lines, its reactions, its intro moments. */
export const bossVoice = new Voice(true, "sayBoss");

/**
 * The line a voice has up, kept current: the box redraws every frame while a line is up (it types and fades), and
 * as soon as one is said; otherwise it rests. It keeps itself current, whatever draws the screen around it (a boss
 * screen draws its header and the boss's figure only now and then: useStillKey).
 */
export function useVoice(voice: Voice): { line: Spoken | null; now: number } {
  const [, bump] = useState(0);
  const now = Date.now();
  const line = voice.line(now);
  const shown = line?.key ?? null;
  // (Before the paint; and a line said before this listened, in the same drawing, is drawn too.)
  useLayoutEffect(() => {
    const off = voice.subscribe(() => bump((n) => n + 1));
    if ((voice.line()?.key ?? null) !== shown) bump((n) => n + 1);
    return off;
  }, [voice]);
  useFrameNow(!!line);
  return { line, now };
}

/**
 * A voice's line in its box (SpeechBox), keeping itself current (useVoice): the figure it stands by isn't drawn again
 * for it. `hidden`: not shown just now (it's still looked at, so its lines keep their time and their turns).
 */
export function VoiceBubble({
  voice,
  class: cls,
  hidden = false,
  balanced = false,
  mine,
  speaker,
  longest,
}: {
  voice: Voice;
  class: string;
  hidden?: boolean;
  balanced?: boolean;
  mine?: (key: string) => boolean;
  /** His drawing's canvas, a selector within the box's parent: the box stands above his head, or beside it (speech-place.ts). */
  speaker?: string;
  /** His longest line that teaches: the most room a noise and its subtitle take (SpeechBox). */
  longest?: string;
}) {
  const { line, now } = useVoice(voice);
  // A test hook (test switches only): `sayBoss(text)` says any line in the boss's voice at once, so the boss-bar check
  // (e2e/boss-bar-same.spec.ts) can put every line of every boss into its bubble and measure it. `who`, a boss's id: his line on a
  // Battle Tower floor of several (its key starts with his id: TowerBar's speakerOf). `sayKing(text)` the same in the God King's; with
  // `sub` (and `short`), a noise and its subtitle, whichever champion is on ("": the line as it is); no text: nothing said (e2e/silly-fit.ts).
  useEffect(() => {
    if (voice.hook && testSwitchesAllowed())
      (globalThis as Record<string, unknown>)[voice.hook] = (text: string, who?: string, sub?: string, short?: string) => text ? voice.replace(text, `${who ? `${who}:` : ""}test:${Date.now()}:${text}`, CRITICAL, Date.now(), sub, short) : voice.reset();
  }, [voice]);
  // (`mine`: of several speakers sharing the voice, only the lines this box's speaker says: a Battle Tower floor's bosses, TowerBar.)
  if (!line || hidden || (mine && !mine(line.key))) return null;
  // (His line as he attacks the king below the board's top three rows: a box over the board stands at its top for it, two-boards.css.)
  // (Hollow's taunt in a round of Lights out: in the corner he left, on a phone, not over him: styles.css `.lights-find`.)
  const box = line.key.includes(":kingAttack:low:") ? `${cls} attack-low` : line.key.includes(":lightsFind:") ? `${cls} lights-find` : cls;
  // (A paced line in a boss bar (`balanced`: two rows, too few for a whole line of two sentences): a sentence at a time, each its
  // own page, typed in turn (pacedPage). Elsewhere the whole line, its sentences typed in turn.)
  const page = line.paced && balanced ? pacedPage(line.paced, now - line.at) : null;
  if (page) return <SpeechBox key={`${line.key}:${page.i}`} class={box} text={page.text} at={line.at + page.at} until={line.until} now={now} fits={1} balanced typed={page.typed} />;
  return <SpeechBox key={line.key} class={box} text={line.text} at={line.at} until={line.until} now={now} fits={1} balanced={balanced} typed={line.paced && pacedTyped(line.paced, now - line.at)} speaker={speaker} lineKey={line.key} sub={line.sub} short={line.short} longest={longest} />;
}

/**
 * A boss's bar bubble, fitted to its line (SpeechBox's `balanced`). Eric, Oct 24: "two rows is better than one row, but 1.5 rows is
 * better than 4 small rows"; the box uses its own width. `w1` is the line's one-row width in the page's font; `inner` the room's text
 * width (the room, the parent's width, less the box's frame); `longest` the longest word, in the same font. One row when `w1` is at
 * most 60% of `inner`: the box as wide as its line. Else two balanced rows when two rows hold the line at the room's width (measured:
 * the box laid out at the room's width, counted by its height): the text `w1`/2 plus the longest word, so the words break without a
 * third row, and never as wide as the line (so it breaks), at most the room. Else three rows: the box as wide as the room, the text
 * wrapped to fill it (`wide3`). `rows`: the width two balanced rows wrap at, the least that still takes two. Measured once: the browser's own
 * `text-wrap: balance` broke a line anew as it typed, each browser its own way (Dec 22).
 */
interface Fitted {
  width: number;
  three: boolean;
  rows?: number;
}
function bubbleFit(e: HTMLElement): Fitted | null {
  const room = e.parentElement?.clientWidth ?? 0;
  // (Not laid out just now (it or a parent `display: none`: his place's box while he's on the board, `.rc-away`): nothing to measure.
  // A width taken then is the frame's alone, 0 + padding, and kept: a phone's empty 26 px sliver at the countdown, Nov 14.)
  if (!room || !e.getClientRects().length) return null;
  // (A tower's split bar holds three smaller rows in the same height (tower.css): counted in the usual font, past the two-row clamp.)
  const clip = e.closest(".tw-bar") && e.querySelector<HTMLElement>(".speech-clip");
  const three = e.classList.contains("wide3");
  if (three) e.classList.remove("wide3");
  const cs = getComputedStyle(e);
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
  const inner = room - padX;
  // (The box's width is set for each measure, then put back. offsetWidth and offsetHeight, not its box: the entrance scales it.)
  const { width: was, maxWidth: wasMax } = e.style;
  const wasRows = e.style.getPropertyValue("--rows");
  const putBack = () => {
    e.style.width = was;
    e.style.maxWidth = wasMax;
    if (wasRows) e.style.setProperty("--rows", wasRows);
    else e.style.removeProperty("--rows");
  };
  e.style.removeProperty("--rows");
  e.style.maxWidth = "none";
  e.style.width = "max-content";
  const one = e.offsetWidth;
  // The longest word, in the same font: a hidden nowrap probe in the box, one word at a time, taken out again at once.
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0";
  e.appendChild(probe);
  let longest = 0;
  for (const word of (e.getAttribute("aria-label") ?? "").split(/\s+/)) {
    if (!word) continue;
    probe.textContent = word;
    longest = Math.max(longest, probe.getBoundingClientRect().width);
  }
  probe.remove();
  // The rows the line takes at the room's width.
  e.style.width = `${room}px`;
  if (clip) clip.style.webkitLineClamp = "none";
  const roomRows = Math.round((e.offsetHeight - padY) / line);
  if (clip) clip.style.webkitLineClamp = "";
  if (three) e.classList.add("wide3");
  putBack();
  const w1 = one - padX;
  // (A pixel to spare: offsetWidth rounds, and a current Chrome's letters are a hair over 9 px, so while it typed "My scarf!" broke in two rows
  // and its box shrank once it was whole. Dec 22.)
  if (w1 <= 0.6 * inner) return { width: one + 1, three: false };
  if (roomRows > 2) return { width: room, three: true };
  const text = Math.max(longest, Math.min(inner, w1 / 2 + longest, w1 - 1));
  const width = Math.min(room, Math.ceil(text + padX));
  // Its two rows: the narrowest they can be, found by halves.
  const words = e.querySelector<HTMLElement>(".speech-clip")!;
  const clamp = words.style.webkitLineClamp;
  words.style.webkitLineClamp = "none";
  e.style.width = `${width}px`;
  let [least, most] = [Math.ceil(longest), Math.floor(width - padX)];
  while (least < most) {
    const mid = (least + most) >> 1;
    e.style.setProperty("--rows", `${mid}px`);
    if (words.offsetHeight > 2.5 * line) least = mid + 1;
    else most = mid;
  }
  words.style.webkitLineClamp = clamp;
  putBack();
  // (Half a pixel to spare, as every box's rows have: styles.css `.speech-clip`.)
  return { width, three: false, rows: most + 0.5 };
}

/** Says a line into a voice once, as it's first drawn (a moment's line from inside its screen); draws nothing. */
export function Say({ voice, text, sayKey, priority = NORMAL, paced }: { voice: Voice; text: string | null | undefined; sayKey: string; priority?: Priority; /** Typed sentence by sentence (`sayPaced`): `text` is ignored. */ paced?: PacedLine }) {
  useLayoutEffect(() => void (paced ? voice.sayPaced(paced, sayKey, priority) : voice.say(text, sayKey, priority)), [sayKey]);
  return null;
}

/** The box `e` with `line` in it, unseen, laid out as a line is drawn: in its `.speech-clip`, whose half pixel of room can save a row. */
function copyOf(e: HTMLElement, line: string): HTMLElement {
  const c = e.cloneNode(false) as HTMLElement;
  c.classList.remove("fit1");
  c.removeAttribute("role");
  c.style.cssText = "visibility:hidden;animation:none";
  const clip = document.createElement("span");
  clip.className = "speech-clip";
  clip.textContent = line;
  c.append(clip);
  e.after(c);
  return c;
}

/** Where `line` stands in the box `e` by a speaker whose head is `head` (`placed`: by his head): a copy of it, laid out unseen, then taken out. */
function boxOfLine(e: HTMLElement, line: string, head: Box, away: boolean): Box & { placed: boolean } {
  const c = copyOf(e, line);
  const p = placeBubble(c, head, false, away)?.place;
  if (p) Object.assign(c.style, placeSize(p));
  if (p?.small) c.classList.add("fit1");
  // (Its exact size: `offsetHeight` rounds, so half a pixel here and half in the line's own let a noise cover 1.5 px more than it may, Dec 22.)
  const r = c.getBoundingClientRect();
  const { left, top } = p ?? r;
  const box = { left, top, right: left + r.width, bottom: top + r.height, placed: !!p };
  c.remove();
  return box;
}

/** The size of `line` in a box `e` that keeps one place: a copy of it, laid out unseen, in the plain font where the pixel one would lie over a board. */
function sizeOfLine(e: HTMLElement, line: string): { w: number; h: number } {
  const c = copyOf(e, line);
  if (overHard(c)) c.classList.add("fit1");
  const size = { w: c.offsetWidth, h: c.offsetHeight };
  c.remove();
  return size;
}

/** A line's place by its speaker (SpeechBox): where, its own size then (`w`, `h`) and its box as placed (`bw`, `bh`). */
interface Placing {
  place: Place | null;
  w: number;
  h: number;
  bw: number;
  bh: number;
  /**
   * Where it stands from its positioned parent, once drawn: what the next screen's box for this line takes. Never worked out again there:
   * the dock lines itself up with the board after the box is placed, so for the first tenth of a second the box stood off to the left (Dec 22).
   */
  x?: number;
  y?: number;
  /**
   * Placed while his entrance drew him (his figure's `data-anim`): placed again once he stands, never kept. His entrance's frames are no
   * pose he keeps (Smudgy's drops him in from 35 px over where he rests), and a place taken at one stayed floating over his head at rest,
   * as far off as a crouch is allowed to leave it (stillFits). docs/decisions/2026-12-08-entrance-placed-again.md.
   */
  entering?: boolean;
}
/** A placed box's style: its offsets in its parent, its tail's place along its edge, and a narrower width if it was given one. */
function placedStyle(p: Place & { x: number; y: number }): Record<string, string> {
  return { left: `${p.x}px`, top: `${p.y}px`, right: "auto", bottom: "auto", translate: "none", "--tail-at": `${p.at}px`, "--pop-dip": `${p.dip ?? BUBBLE_DIP}px`, ...placeSize(p) };
}
/** What `look` finds with the box `e` in the stylesheet's own size, its last place's (`placeSize`) taken off for the look. */
function ownSize<T>(e: HTMLElement, look: () => T): T {
  const { width, maxWidth, padding, lineHeight } = e.style;
  Object.assign(e.style, { width: "", maxWidth: "", padding: "", lineHeight: "" });
  const found = look();
  Object.assign(e.style, { width, maxWidth, padding, lineHeight });
  return found;
}
/** Each line's place, by its key, so the box a new screen draws for it starts where the last one stood (the last few lines'). */
const placings = new Map<string, Placing>();
/** How far each subtitled line was made smaller (SpeechBox's `tight`), by its key, so a new screen draws it as it was. */
const tightness = new Map<string, number>();
function keepPlacing(key: string, p: Placing) {
  placings.delete(key);
  placings.set(key, p);
  if (placings.size > 24) placings.delete(placings.keys().next().value!);
}

/** Whether a word in the box `e` reaches its frame: wider than the room between its paddings, it runs through the right one. */
function wordOnFrame(e: HTMLElement): boolean {
  const right = e.getBoundingClientRect().right - e.clientLeft;
  return [...e.querySelectorAll(".speech-line > span")].some((s) => [...s.getClientRects()].some((r) => r.width > 0 && r.right > right));
}

/**
 * A speech box: the words typing out, at the box's full size from its first frame (the words not typed yet hold their
 * place, unseen), fading over its last moments. Its fit is settled once per line, before its first paint: a box that
 * would run off the screen takes a smaller size (`fits` steps: its CSS's `.fit1`…), and past the last step is moved
 * back into view. It's never hidden.
 */
export function SpeechBox({ class: cls, text: said, at, until, now, fits = 0, balanced = false, typed, speaker, lineKey, sub: words, short, longest, children, ...props }: { class: string; text: string; at: number; until: number; now: number; fits?: number; /** Fitted to its line, two balanced rows or three (bubbleFit): a boss's bar. */ balanced?: boolean; /** How many characters are typed, when the line keeps its own pace (paced-line.ts); else SPEECH's. */ typed?: number; /** His drawing's canvas (a selector within the box's parent): placed by his head (speech-place.ts). */ speaker?: string; /** The line's key: its place kept across the screens it outlives. */ lineKey?: string; /** The words under the line, a film's subtitle (Spoken's `sub`). */ sub?: string; short?: string; longest?: string; children?: ComponentChildren } & Omit<JSX.HTMLAttributes<HTMLDivElement>, "class">) {
  const el = useRef<HTMLDivElement>(null);
  // A noise and the words under it, in no bigger a box than his longest line that teaches (`longest`) takes here (Eric, Dec 21: "why make
  // boxes bigger instead of just making text smaller?"; "is something getting cut off?"). Where they don't fit it, or would
  // cover more of a button, the chat or your pawn than it does (`most`), they're made smaller a step at a time (`tight`): 1, the words at
  // 11 px as drawn, not 12; 2, his shortest noise; 3, the words alone, as the God King's own box (`plain`). Settled before its first paint.
  const [tight, setTight] = useState(() => (lineKey && tightness.get(lineKey)) || 0);
  const plain = !!words && tight === 3;
  const text = plain ? words : tight === 2 && short ? short : said;
  const sub = plain ? undefined : words;
  const most = useRef<(Box & { placed: boolean }) | null>(null);
  // Placed by its speaker's head (speech-place.ts): above him when there's room, else beside him; measured before its first paint. A
  // line keeps that place for its whole life, through every screen it outlives (Eric, Nov 15: a box that moved as his next screen drew
  // it), by its key (`placings`); it's placed again only once it no longer fits there: his head come up into it (Dash's slap
  // straightening him up) or gone too far from its tail (the Hidden Boss kneeling), off the screen, over the board or the bars, or its
  // words or font changed its size; and once, as he stands, if it was placed while his entrance drew him (Placing's `entering`). Checked
  // every 100 ms and on a resize. Its offsets are from its own positioned parent, so it rides along with him.
  const [placed, setPlaced] = useState<(Place & { x: number; y: number }) | null>(null);
  const placedRef = useRef<Placing | null>(null);
  // (Its own fit step made it small (the check below that keeps a box on the screen): its own size is measured in that font.)
  const ownSmall = useRef(false);
  const [fit, setFit] = useState<{ step: number; dx: number; dy: number }>({ step: 0, dx: 0, dy: 0 });
  useLayoutEffect(() => {
    if (!speaker) return;
    // (This line's searches that found no place: speech-place.ts `searchOnce`.)
    const known = new Map<string, Search>();
    const apply = (p: Placing, e: HTMLElement) => {
      placedRef.current = p;
      if (lineKey) keepPlacing(lineKey, p);
      if (!p.place) return setPlaced(null);
      const parent = e.offsetParent as HTMLElement | null;
      const pr = parent?.getBoundingClientRect();
      p.x ??= p.place.left - (pr ? pr.left + parent!.clientLeft : 0);
      p.y ??= p.place.top - (pr ? pr.top + parent!.clientTop : 0);
      const next = { ...p.place, x: p.x, y: p.y };
      // (On the element at once as well, so a new screen's first frame already has it: the state's drawing comes after that paint.)
      for (const [k, v] of Object.entries(placedStyle(next))) e.style.setProperty(k.startsWith("--") ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), v);
      e.dataset.tail = next.tail;
      e.classList.toggle("fit1", !!next.small || ownSmall.current);
      setPlaced(next);
    };
    const run = () => {
      const e = el.current;
      if (!e || !e.getClientRects().length) return;
      // (Its own size, as its CSS sets it: a placement's narrower width aside.)
      const wasSmall = e.classList.contains("fit1");
      e.classList.toggle("fit1", ownSmall.current);
      const { w, h, wide } = ownSize(e, () => ({ w: e.offsetWidth, h: e.offsetHeight, wide: !sub && !ownSmall.current && e.matches(".gk-bubble") && wordOnFrame(e) }));
      e.classList.toggle("fit1", wasSmall);
      // (A champion's word as wide as his box, on its frame: "everywhere," in a window from 900 to 1099 px. This line in the smaller size.)
      if (wide && fits) return setFit({ step: 1, dx: 0, dy: 0 });
      // (A line carried from the last screen takes its place at once, before this screen's figure has drawn his first frame; it's
      // checked against his head once he has.)
      const kept = !placedRef.current && lineKey ? placings.get(lineKey) : undefined;
      if (kept?.place && kept.w === w && kept.h === h) apply(kept, e);
      const home = e.parentElement?.querySelector<HTMLCanvasElement>(speaker);
      // (Away from his spot, a moment drawing him on the board: his words follow him there, Dec 4 (speech-place.ts `awayFigure`). With no
      // room by him there (a leap, his head past the screen's top) they're at his own spot, never hidden: their time runs on. Dec 23.)
      const away = home ? awayFigure(home) : null;
      if (!away || !by(e, w, h, away, true)) by(e, w, h, home, false);
    };
    /** Keeps or places the box by the figure `cv` (`away`: out on the board). False: he's away and there's no room by him. */
    const by = (e: HTMLElement, w: number, h: number, cv: HTMLCanvasElement | null | undefined, away: boolean): boolean => {
      const { head, held } = cv ? wordsHead(cv) : { head: null, held: false };
      if (!head) return !away;
      const entering = cv!.closest<HTMLElement>("[data-anim]")?.dataset.anim === "entrance";
      const cur = placedRef.current;
      if (cur?.place && cur.w === w && cur.h === h && (held || entering || !cur.entering)) {
        // (Where it stands now, its own box: its pop-in's dip (gk-bubble-in's translate, BUBBLE_DIP lower) aside, as it was placed.)
        const r = e.getBoundingClientRect();
        const m = new DOMMatrixReadOnly(getComputedStyle(e).transform);
        const top = r.top - m.m42;
        const left = r.left - m.m41;
        const box = { left, top, right: left + e.offsetWidth, bottom: top + e.offsetHeight };
        // (While he acts they stay (speech-place.ts `wordsHead`), but never over the chat's field or its newest line.)
        if (held && !overChat(e, box)) return true;
        if (!held && stillFits(e, box, head, cur.place, away) && !(sub && most.current && coversMore(e, { left, top, right: left + r.width, bottom: top + r.height }, most.current))) return true;
      }
      const before = known.size;
      const res = ownSize(e, () => placeBubble(e, head, ownSmall.current, away, known));
      if (!res) return true;
      if (away && !res.place) return false;
      // (Still no place, and nothing it looked at has changed: as it stands.)
      if (known.size === before && nowhere(res.place) && cur && nowhere(cur.place) && cur.place?.tail === res.place?.tail) return true;
      // (Its box as placed: a narrower width's height measured with that width.)
      const { width, maxWidth, padding, lineHeight } = e.style;
      const wasSmall2 = e.classList.contains("fit1");
      if (res.place) Object.assign(e.style, { maxWidth: "", padding: "", lineHeight: "" }, placeSize(res.place));
      if (res.place?.small) e.classList.add("fit1");
      const [bw, bh] = [e.offsetWidth, e.offsetHeight];
      const exact = e.getBoundingClientRect();
      // (The noise, one row, or a subtitle's longest word wider than a box this narrow.)
      const spills = !!sub && [...e.querySelectorAll(".speech-clip, .speech-sub")].some((s) => s.scrollWidth > s.clientWidth);
      Object.assign(e.style, { width, maxWidth, padding, lineHeight });
      e.classList.toggle("fit1", wasSmall2);
      const p = res.place;
      const m = (most.current = sub && longest ? boxOfLine(e, longest, head, away) : null);
      // (Neither placed by his head: both stand from the same corner, so the smaller covers no more. No room at all by your row: the noise
      // goes before he keeps quiet, offYourRow.)
      const over = m && (p?.tail === "none" || bw > Math.round(m.right - m.left) || bh > Math.round(m.bottom - m.top) || (p ? coversMore(e, { left: p.left, top: p.top, right: p.left + exact.width, bottom: p.top + exact.height }, m) : m.placed));
      // (With teammates by him, the noise goes too before his words lie over one: the baboon's, Dec 30.)
      if (sub && (spills || over || p?.onMates)) {
        const next = tight === 1 && (!short || short === said) ? 3 : tight + 1;
        if (lineKey) tightness.set(lineKey, next);
        // (Unseen until it's drawn at a size that fits, so no frame shows it where it doesn't.)
        e.style.visibility = "hidden";
        // (Kept on the screen from the start again (`fit`): what the bigger box needed isn't what the words alone do.)
        setFit({ step: 0, dx: 0, dy: 0 });
        setTight(next);
        return true;
      }
      if (sub) e.style.visibility = "";
      if (cur && !cur.place && !res.place) return true;
      apply({ place: res.place, w: res.w, h: res.h, bw, bh, entering }, e);
      return true;
    };
    run();
    // (Once more before the first paint: the dock round him lines itself up with the board after this, and his words' room with it, so a
    // line carried from the last screen stood at its default place for a tenth of a second, Dec 22. Stopped before the box can change size.)
    const lined = new ResizeObserver(() => {
      lined.disconnect();
      run();
    });
    if (el.current) lined.observe(el.current);
    const t = setInterval(run, 100);
    addEventListener("resize", run);
    // (A tap can change what's under his words, as Chat opened does: looked at before that frame is painted.)
    let frame = 0;
    const tapped = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(run);
    };
    addEventListener("click", tapped, true);
    return () => {
      removeEventListener("click", tapped, true);
      cancelAnimationFrame(frame);
      lined.disconnect();
      clearInterval(t);
      removeEventListener("resize", run);
    };
  }, [text, speaker, tight, fit.step]);
  // (A box that keeps one place, a two-board match's: its noise and words no bigger than his longest line there, or smaller a step.)
  useLayoutEffect(() => {
    const e = el.current;
    if (speaker || !sub || !longest || !e?.getClientRects().length) return;
    const m = sizeOfLine(e, longest);
    const spills = [...e.querySelectorAll(".speech-clip, .speech-sub")].some((s) => s.scrollWidth > s.clientWidth);
    const over = spills || e.offsetWidth > m.w || e.offsetHeight > m.h;
    e.style.visibility = over ? "hidden" : "";
    if (!over) return;
    const next = tight === 1 && (!short || short === said) ? 3 : tight + 1;
    if (lineKey) tightness.set(lineKey, next);
    setTight(next);
    setFit({ step: 0, dx: 0, dy: 0 });
  }, [text, speaker, tight]);
  // (Drawn as the words alone: shown.)
  useLayoutEffect(() => {
    if (plain && el.current) el.current.style.visibility = "";
  }, [plain]);
  const [fitted, setFitted] = useState<Fitted | null>(null);
  useLayoutEffect(() => {
    const e = el.current;
    if (!balanced || !e) return;
    // (Measured only when it can be laid out (bubbleFit): a box drawn hidden is measured as it first shows, by the ResizeObserver,
    // which runs before that frame's paint. A width once fitted is kept until the line changes. The observer stops once it has
    // measured, before the box takes its width: a box resized while its observer still watched it made Chrome report "ResizeObserver
    // loop completed with undelivered notifications" as an error, sent to /api/problems (#712's review, Nov 14).)
    let ro: ResizeObserver | null = null;
    let done = false;
    const measure = () => {
      const f = el.current && bubbleFit(el.current);
      if (!f) return;
      done = true;
      ro?.disconnect();
      ro = null;
      setFitted(f);
    };
    measure();
    if (!done) {
      ro = new ResizeObserver(measure);
      ro.observe(e);
    }
    // (The pixel font may still be loading (font-display: swap): measure again once it's in, so the box fits the font it's drawn in.)
    let live = true;
    void document.fonts?.load(`${getComputedStyle(e).fontSize} "Press Start 2P"`).then(
      () => {
        if (live) measure();
      },
      () => undefined,
    );
    return () => {
      live = false;
      ro?.disconnect();
    };
  }, [text, balanced]);
  useLayoutEffect(() => {
    const e = el.current;
    // (A box placed by its speaker is kept on the screen by its placement.)
    if (!e || fit.dx || fit.dy || (speaker && placed)) return;
    const r = e.getBoundingClientRect();
    if (!r.width && !r.height) return; // (not drawn just now)
    // (A computer's side menu down the window's left edge counts as off screen: a box under it is hidden. Don Dough's, Nov 11: his roll
    // stands him further from the board, and his words came out under the menu.)
    const nav = document.querySelector(".gm-frame > .fd-side")?.getBoundingClientRect();
    const minX = nav && nav.width > 0 && nav.right < innerWidth / 2 ? Math.ceil(nav.right) : 0;
    // (The game screen's own right edge clips a box before the window's does (Eric, Nov 13: the God King's words cut off on a computer):
    // the box keeps inside the screen, over the pawn if need be.)
    const clip = e.closest(".screen")?.getBoundingClientRect();
    const maxX = clip && clip.width > 0 ? Math.min(innerWidth, Math.floor(clip.right)) : innerWidth;
    // (The page's own top, under a sideways tablet's black bar or a strip across the page: Dec 23, Hollow's "Find my…" lost its first rows there.)
    const minY = pageEdges().top;
    const out = r.top < minY || r.left < minX || r.right > maxX;
    // (A box that keeps one place, over a board there or a word on its frame: the plain font, two-boards.css.)
    if (!out && !(!speaker && longest && !sub && fit.step < fits && (overHard(e) || wordOnFrame(e)))) return;
    if (fit.step < fits) setFit({ step: fit.step + 1, dx: 0, dy: 0 });
    else setFit({ step: fit.step, dx: r.left < minX ? minX - r.left : r.right > maxX ? maxX - r.right : 0, dy: r.top < minY ? minY - r.top : 0 });
  }, [fit, placed]);
  ownSmall.current = fit.step > 0;
  const { shown, rest } = sliceLine(text, typed ?? typedCount(text, at, now));
  const leaving = until - now < SPEECH.fadeMs;
  // (Whole pixels, rounded away from the edge it came off: rounded to the nearest, a box 12.25 px over the top moved 12
  // and stayed a quarter pixel above the window, every frame of its line.)
  // (The CSS `translate` property, not `transform`: a box's pop-in animates `transform` with its fill held, which overrode the move, so
  // for its first moments a box stayed under the menu or off the edge (Hollow's words, Nov 11: 21 px under a computer's side menu).)
  const move = fit.dx || fit.dy ? `${fit.dx > 0 ? Math.ceil(fit.dx) : Math.floor(fit.dx)}px ${Math.ceil(fit.dy)}px` : null;
  const at_ = placed ? placedStyle(placed) : {};
  const style = fitted || (move && !placed) || placed ? { ...(fitted ? { width: `${fitted.width}px`, ...(fitted.rows ? { "--rows": `${fitted.rows}px` } : {}) } : {}), ...(move && !placed ? { translate: move } : {}), ...at_ } : undefined;
  return (
    <div ref={el} class={`${cls}${now - at < 200 ? " fresh" : ""}${leaving ? " leaving" : ""}${fit.step ? ` fit${fit.step}` : placed?.small ? " fit1" : ""}${fitted?.three ? " wide3" : ""}`} style={style} role="status" aria-label={words || plainLine(text)} data-fit={fit.step} data-tail={placed?.tail} {...props}>
      {/* (One block inside the box, the line's words in it: a bar's bubble clamps it to three rows, styles.css.) */}
      <span class="speech-clip">
        <span class="speech-line" aria-hidden="true">
          <span>
            <LineText segs={shown} />
          </span>
          <span class="speech-rest">
            <LineText segs={rest} />
          </span>
        </span>
      </span>
      {sub && (
        <span class={`speech-sub${tight ? " tight" : ""}`} aria-hidden="true">
          {sub}
        </span>
      )}
      {children}
    </div>
  );
}

/** A line's words and icons (speech-icons.ts), the icons drawn inline at text height. */
function LineText({ segs }: { segs: readonly LineSeg[] }) {
  return (
    <>
      {segs.map((s, i) => (s.icon ? <LineIcon key={i} id={s.icon} /> : s.text))}
    </>
  );
}

/** One of Moo's icons as it's drawn in a line: a pixel image, cropped to its pixels and its outline, one pixel to a pixel. */
const iconImages = new Map<MooIconId, { url: string; w: number; h: number }>();
function iconImage(id: MooIconId): { url: string; w: number; h: number } {
  let im = iconImages.get(id);
  if (!im) {
    const ch = mooIconSprite(id);
    const r = renderFrame(ch, ch.anims.idle!.frames[0]!);
    let [x0, y0, x1, y1] = [r.w, r.h, -1, -1];
    for (let y = 0; y < r.h; y++)
      for (let x = 0; x < r.w; x++)
        if (r.data[(y * r.w + x) * 4 + 3]! > 0) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    cv.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(r.data), r.w, r.h), -x0, -y0, x0, y0, w, h);
    iconImages.set(id, (im = { url: cv.toDataURL(), w, h }));
  }
  return im;
}
export function LineIcon({ id }: { id: MooIconId }) {
  const { url, w, h } = iconImage(id);
  return <img class="line-icon" src={url} width={w} height={h} alt="" aria-hidden="true" draggable={false} data-icon={id} />;
}
