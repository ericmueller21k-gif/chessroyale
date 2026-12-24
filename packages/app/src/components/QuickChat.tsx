import { Fit, ems } from "./Fit.tsx";
import { inEnglish, lang, t } from "../i18n/index.ts";
import { sayWords } from "../say-words.ts";
import { render, type ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CHAT_TYPED, GLOBAL_CHAT, QUICK_CHAT, chatSay, chatSays, type ChatSay } from "@chessroyale/core";
import { account, onAccountChange, refreshChatStanding, tooYoung } from "../account.ts";
import type { ChatLine, MatchChat } from "../chat.ts";
import { chatBlockText } from "../chat-mod.ts";
import { isCrowdFifty, oneSeat, type GameView } from "../game.ts";
import { foldUnderBoard, onPrefsChange, showUnderBoard, underBoardView, type UnderBoardView } from "../prefs.ts";
import { openProfile } from "../profile-nav.ts";
import { MiniTower } from "./MiniTower.tsx";
import { ChatText, EmojiPicker, sayLabel } from "../chat-emoji.tsx";
import { TYPE_LOCK_TEXT, chatOn, setChatOn } from "../chat-on.ts";
import { useTurnChatOn } from "./ChatOptIn.tsx";
import { UserIcon } from "./PixelIcon.tsx";
import { useRedrawOn } from "../hooks.ts";
import { DEFAULT_ICON } from "../glyph-art.ts";
import { cutTownText, withChatCode } from "../town/chat-net.ts";
import { media } from "../media";

/**
 * Quick chat in a match: preset lines and emoji only (see DECISIONS.md, "Quick chat in matches"). It never covers
 * the board and never takes a tap meant for it: the panels sit under the board (a phone) or beside it (a computer).
 * Nothing of chat shows over or above the board (Eric, Nov 4: the new-message bubble went; chat stays in its box).
 */

/** The computer's frame: the leaderboard moves to the side, and chat gets the column beside the board. */
const WIDE = "(min-width: 1100px) and (min-height: 600px)";
/** Big screens (900 px+): phrases wrap in their groups instead of scrolling in a row. */
const ROOMY = "(min-width: 900px) and (min-height: 600px)";
/** The phone's locked screen (styles.css: one screen, the middle box and the scoreboard under it). */
export const LOCKED_PHONE = "(max-width: 899px) and (min-height: 520px)";
/** A small computer window's 50 v 50 (900 to 1099 px, under the frame's 1100: Dec 17, the playtest's 900 × 700, where the scoreboard and
 * chat sat side by side at 137 px each): the phone's one box beside the board, the scoreboard or the chat (KeptBox), and the vote box's
 * skeleton in the slot above it (Crowd.tsx SlotSkeleton). styles.css, "The 50 v 50 at 900-1099 px". */
export const CROWD_MID = "(min-width: 900px) and (max-width: 1099px) and (min-height: 600px)";

export function useMedia(query: string): boolean {
  // (Every width with the upright-tablet rule: media.ts.)
  const [on, setOn] = useState(() => matchMedia(media(query)).matches);
  useEffect(() => {
    const mq = matchMedia(media(query));
    const fn = () => setOn(mq.matches);
    mq.addEventListener("change", fn);
    fn();
    return () => mq.removeEventListener("change", fn);
  }, [query]);
  return on;
}

/** The chat of a match, if it's on (online Crowd and boss raids; from the lobby before the match). None in a match of one seat. */
export const chatOf = (match: GameView): MatchChat | null => (match.chat?.enabled && !oneSeat(match) ? match.chat : null);

/**
 * Who's who in a chat: names (from the lobby or the match, never from a message), which one is you, and each
 * person's seat (a bot, their account for their profile, their team in a 50 v 50). The match's standings in a match;
 * the lobby's players in the queue (LobbyChat).
 */
export interface ChatPeople {
  nameOf(id: string): string;
  isYou(id: string): boolean;
  who(id: string): { isBot?: boolean; uid?: string; team?: "w" | "b" | null } | undefined;
}

/** A match's people: its standings. */
export const matchPeople = (match: GameView): ChatPeople => ({
  nameOf: (id) => match.nameOf(id),
  isYou: (id) => match.isYou(id),
  who: (id) => match.standings().find((x) => x.id === id),
});

/** Who said a line: their name (from the lobby, never from the message), team, account and whether it's a bot. */
function sender(people: ChatPeople, id: string) {
  const s = people.who(id);
  return { name: people.nameOf(id), you: people.isYou(id), bot: !!s?.isBot, uid: s?.uid, team: s?.team ?? null };
}

/**
 * The small tag after a line: "lobby" for one said before the match (once teams exist), "all" for one sent to both
 * teams. Nothing where everyone hears everything anyway (the lobby itself, a raid).
 */
const lineTag = (line: ChatLine, teams: boolean): "lobby" | "all" | null => (!teams ? null : line.lobby ? "lobby" : line.to === "all" ? "all" : null);

/** A sender's icon: their pixel drawing (sent with their first line), else a pawn. */
function ChatIcon({ chat, id }: { chat: MatchChat; id: string }) {
  return <UserIcon icon={chat.icons.get(id) ?? DEFAULT_ICON} class="qicon" />;
}

/** One line in the feed: icon, name (tap for the menu) and what they said. */
function ChatRow({ people, chat, line, teams, onName, tight }: { people: ChatPeople; chat: MatchChat; line: ChatLine; teams: boolean; onName: (id: string) => void; tight: boolean }) {
  // (A typed line, Nov 7: its words, our pixel emoji drawn.)
  // (A quick line's text too: our emoji are `:name:` codes, Dec 3.)
  const quick = typeof line.text === "string" ? null : chatSay(line.say);
  const say = typeof line.text === "string" ? { kind: "typed" as const, text: <ChatText text={line.text} /> } : quick && { kind: quick.kind, text: <ChatText text={sayWords(quick)} /> };
  if (!say) return null;
  const who = sender(people, line.from);
  const team = line.team ?? who.team;
  const tag = lineTag(line, teams);
  return (
    <div class={`qline${who.you ? " you" : ""}${say.kind === "emoji" ? " emoji" : ""}${tag ? ` ${tag}` : ""}`} data-from={line.from}>
      <ChatIcon chat={chat} id={line.from} />
      <button type="button" class="qline-name" onClick={() => onName(line.from)} aria-label={who.you ? t("chat.youMenu") : t("chat.nameMenu", { name: who.name })}>
        {/* (A line said in the lobby had no team yet.) */}
        {tag === "all" && team && <span class={`team-chip ${team}`} aria-label={t(team === "w" ? "chat.whiteTeam" : "chat.blackTeam")} />}
        <span class="qline-who">{who.you ? t("common.you") : who.name}</span>
      </button>
      <span class="qline-text">{say.text}</span>
      {tag && !tight && <span class="qline-to">{t(tag === "all" ? "chat.tagAll" : "chat.tagLobby")}</span>}
    </div>
  );
}

/** The feed, newest at the bottom. In a phone's split it shows the newest few that fit; elsewhere it scrolls. */
function ChatFeed({ people, chat, scroll, teams, onName, hint, empty }: { people: ChatPeople; chat: MatchChat; scroll: boolean; teams: boolean; onName: (id: string) => void; hint: ComponentChildren; empty: string }) {
  const lines = chat.lines();
  const muted = chat.mutedIds();
  const box = useRef<HTMLDivElement>(null);
  const newest = lines.at(-1)?.n ?? 0;
  // Stay at the newest line (before the paint, so it never shows scrolled up for a frame).
  useLayoutEffect(() => {
    const el = box.current;
    if (el && scroll) el.scrollTop = el.scrollHeight;
  }, [newest, scroll, !!hint, muted.length]);
  // (And as the field, the lines or the emoji open under it and take some of its room.)
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !scroll) return;
    const ro = new ResizeObserver(() => void (el.scrollTop = el.scrollHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [scroll]);
  const rows = lines.map((l) => <ChatRow key={l.n} people={people} chat={chat} line={l} teams={teams} onName={onName} tight={!scroll} />);
  const notes = [
    lines.length === 0 && (
      <p key="empty" class="qfeed-empty">
        {empty}
      </p>
    ),
    muted.length > 0 && (
      <p key="muted" class="qfeed-empty">
        {t("chat.mutedList", { names: muted.map((id) => people.nameOf(id)).join(", ") })}
      </p>
    ),
    hint && (
      <p key="hint" class="qfeed-hint">
        {hint}
      </p>
    ),
  ].filter(Boolean);
  // A phone's split shows only whole lines, newest at the bottom: they're laid out bottom-up and any that don't fit
  // wrap out of sight (no half-cut line at the top).
  if (!scroll) {
    return (
      <div class="qfeed fit" ref={box} role="log" aria-label={t("chat.messages")}>
        {[...notes].reverse()}
        {rows.reverse()}
      </div>
    );
  }
  return (
    <div class="qfeed scroll" ref={box} role="log" aria-label={t("chat.messages")}>
      {rows}
      {notes}
    </div>
  );
}


/**
 * Typing (Nov 7, CHAT_TYPED): the field, our pixel emoji's button and Send, in the quick lines' place. A phone's chat tab opens it under
 * the feed with "T" or the emoji button (`focus`: it takes the keyboard at once); elsewhere it sits where the buttons were. To your
 * team, or everyone with All. Since Dec 3 it's everyone's chat but a device answered too young: a guest, or a player with chat's opt-in
 * off, sees the same field greyed with why (`lock`); with the opt-in off a tap on it turns chat on (the notice first, once).
 */
function TypeBar({ chat, focus = false, onSent, lock = null, post = false }: { chat: MatchChat; focus?: boolean; onSent?: () => void; lock?: "wait" | "off" | "young" | "guest" | null; post?: boolean }) {
  const turnOn = useTurnChatOn();
  // (What's open and typed is the chat's, not this bar's: each phase's screen draws a bar of its own, Dec 19. `MatchChat.typeBar`.)
  const [, redraw] = useState(0);
  const kept = chat.typeBar;
  const keep = (k: Partial<typeof kept>) => {
    Object.assign(kept, k);
    redraw((n) => n + 1);
  };
  const { draft, picker, quick } = kept;
  const setDraft = (draft: string) => keep({ draft });
  const setPicker = (picker: boolean) => keep({ picker });
  // The quick chat button (Nov 8, Eric): the player's 10 quick lines, tapped to send (under the same limits as the chips). Their picked
  // emoji too since Dec 3: everyone who sends is a typer now, and a quick emoji is what floats up from the scoreboard.
  const setQuick = (quick: boolean) => keep({ quick });
  const [wait, setWait] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => void (focus && !lock && field.current?.focus()), []);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(null), 3000);
    return () => clearTimeout(t);
  }, [wait]);
  const note = lock ? null : (chat.note ?? wait);
  const banned = lock ? null : chat.banned();
  const shut = !!banned || !!lock;
  // (Your account on its way, "wait": the field in its place with no words until they're known.)
  const why = lock === "wait" ? "" : lock === "guest" || lock === "young" ? TYPE_LOCK_TEXT[lock] : lock === "off" ? (account().profile?.user.signedIn && !tooYoung() ? TYPE_LOCK_TEXT.off : TYPE_LOCK_TEXT.guestOff) : banned ? chatBlockText(banned) : null;
  // (The field's hint, and its width in ems: the styles size it to be whole in a narrow phone's field, in any language.)
  const hint = why ?? t(!chat.hasTeams() ? "chat.sendMessage" : chat.to === "team" ? "chat.messageTeam" : "chat.messageAll");
  const send = () => {
    if (!draft.trim()) return;
    if (chat.type(draft)) {
      setDraft("");
      setPicker(false);
      onSent?.();
    } else if (Date.now() < chat.typedReadyAt()) setWait(t("chat.oneEvery", { n: GLOBAL_CHAT.gapMs / 1000 }));
    field.current?.focus();
  };
  return (
    <div class="qtype" onClick={(e) => e.stopPropagation()}>
      {quick && !shut && (
        <ChatButtons
          chat={chat}
          layout="groups"
          fit={false}
          now={Date.now()}
          // (A finished game's panel, the 1 v 1's end page: its post-game lines behind the quick button, one tap away: Dec 4.)
          post={post}
          onSent={() => {
            // (A quick line sent closes its lines, and on a phone the field's popover with them, as a typed line does: Eric's guard,
            // "sending closes the phrases", chat.spec.ts; the review of #1228, S4.)
            setQuick(false);
            onSent?.();
          }}
        />
      )}
      {picker && !shut && (
        <EmojiPicker
          onPick={(code) => {
            const d = kept.draft;
            setDraft(withChatCode(d, `${d}${d && !d.endsWith(" ") ? " " : ""}${code} `, GLOBAL_CHAT.maxChars));
            setPicker(false);
            field.current?.focus();
          }}
        />
      )}
      {note && (
        <p class="qtype-note" role="status">
          {note}
        </p>
      )}
      <form
        class="qtype-row"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {lock === "off" ? (
          // (Chat's opt-in off: the field's place is a tap that turns it on, the notice first once.)
          // (Its short words fit the narrowest column, a tablet across's; a screen reader hears the whole line.)
          <button type="button" class="qtype-field qtype-lock" aria-label={why ?? undefined} onClick={turnOn.ask}>
            <Fit k="chat.turnOn" />
          </button>
        ) : (
          <input
            ref={field}
            class="qtype-field"
            type="text"
            enterKeyHint="send"
            autoComplete="off"
            aria-label={t("chat.sendMessage")}
            placeholder={hint}
            style={{ "--hint": (ems(hint, "400", 0, "Archivo, system-ui, sans-serif") || 1).toFixed(2) }}
            disabled={shut}
            value={shut ? "" : draft}
            onInput={(e) => {
              // (It stops at the server's own limit, as the town's: it took 200, and past 80 the message was refused and lost. Dec 24.)
              const el = e.currentTarget;
              const cut = cutTownText(el.value, GLOBAL_CHAT.maxChars);
              if (cut !== el.value) el.value = cut;
              setDraft(cut);
            }}
            onKeyDown={(e) => e.key === "Escape" && setPicker(false)}
          />
        )}
        <button
          type="button"
          class="qtype-quick"
          aria-label={t("chat.yourLines")}
          aria-expanded={quick}
          disabled={shut}
          onClick={() => {
            setPicker(false);
            setQuick(!quick);
          }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 5.5h16v10H10l-4.5 3.5v-3.5H4z" />
            <path d="M8 9.5h8M8 12.5h5" />
          </svg>
        </button>
        <button type="button" class="qtype-emo" aria-label={t("chat.emojiTitle")} aria-expanded={picker} disabled={shut} onClick={() => {
          setQuick(false);
          setPicker(!picker);
        }}>
          <EmojiIcon />
        </button>
        <button type="submit" class="qtype-send" aria-label={t("chat.send")} data-en={lang() === "en" ? undefined : inEnglish("chat.send")} disabled={shut || !draft.trim()}>
          <Fit k="chat.send" />
          {/* (On the narrowest rows an arrow alone, as the install card's: styles.css.) */}
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20V5M6 11l6-6 6 6" />
          </svg>
        </button>
      </form>
      {turnOn.notice}
    </div>
  );
}

/** The emoji button's face (the field's, and a phone's chat tab): a drawn outline, never a system emoji. */
const EmojiIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M8.2 14.2c1 1.4 2.3 2.1 3.8 2.1s2.8-.7 3.8-2.1" />
    <circle cx="9" cy="9.8" r="0.7" fill="currentColor" />
    <circle cx="15" cy="9.8" r="0.7" fill="currentColor" />
  </svg>
);

/** The unread count's chat bubble (drawn, as the field's buttons). */
export const BubbleIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 5.5h16v10H10l-4.5 3.5v-3.5H4z" />
  </svg>
);

/** One phrase or emoji button. Grayed while the limits (or the Team / All switch) don't allow it. */
function SayButton({ chat, say, now, onSent }: { chat: MatchChat; say: ChatSay; now: number; onSent?: () => void }) {
  const ok = chat.canSay(say.id, now);
  return (
    <button
      type="button"
      class={`qchip${say.kind === "emoji" ? " emoji" : ""}`}
      disabled={!ok}
      aria-label={say.kind === "emoji" ? t("chat.sendThing", { what: sayLabel(say) }) : undefined}
      onClick={(e) => {
        e.stopPropagation();
        chat.say(say.id);
        onSent?.();
      }}
    >
      <ChatText text={sayWords(say)} />
    </button>
  );
}

/**
 * The buttons: the lines and emoji this player picked in their profile, in their order. "rows": a phone's row of
 * lines that scrolls sideways, then the emoji (`fit`: in one row the panel's width, no scrolling; else sideways
 * too); "groups": the lines wrapping, then the emoji (a computer). `only`: the lines or the emoji alone (a phone's chat
 * tab, one picker at a time), and `onSent` after a tap sends.
 */
function ChatButtons({ chat, layout, fit, now, only, onSent, post = false }: { chat: MatchChat; layout: "rows" | "groups"; fit: boolean; now: number; only?: "lines" | "emoji"; onSent?: () => void; post?: boolean }) {
  // Your chat is banned (a moderator's decision): why, instead of buttons that can't send. Your profile is read again
  // as this shows, so a ban lifted meanwhile goes.
  const banned = chat.banned(now);
  useEffect(() => void (banned && refreshChatStanding()), [!!banned]);
  if (banned) {
    return (
      <p class="qbuttons qchatoff" role="status">
        {chatBlockText(banned)}
      </p>
    );
  }
  const picked = chat.picked();
  // (A finished game: its post-game lines, "GG", "Well played", "Thanks!", "Rematch?", not your mid-game picks.)
  const lines = only === "emoji" ? [] : post ? chatSays(QUICK_CHAT.postGameLines) : picked.lines;
  const emoji = only === "lines" ? [] : picked.emoji;
  const none = !lines.length && !emoji.length && <p class="qbuttons-none">{t("chat.nonePicked")}</p>;
  const lineButtons = lines.map((s) => <SayButton key={s.id} chat={chat} say={s} now={now} onSent={onSent} />);
  const emojiButtons = emoji.map((s) => <SayButton key={s.id} chat={chat} say={s} now={now} onSent={onSent} />);
  if (layout === "groups") {
    return (
      <div class="qbuttons groups">
        {none}
        {lines.length > 0 && (
          <div class="qgroup-lines" role="group" aria-label={t("chat.lines")}>
            {lineButtons}
          </div>
        )}
        {emoji.length > 0 && (
          <div class="qgroup-lines emoji" role="group" aria-label={t("chat.emojiTitle")}>
            {emojiButtons}
          </div>
        )}
      </div>
    );
  }
  return (
    <div class="qbuttons rows">
      {none}
      {lines.length > 0 && (
        <div class="qrow" role="group" aria-label={t("chat.lines")}>
          {lineButtons}
        </div>
      )}
      {emoji.length > 0 && (
        <div class={`qrow emoji${fit ? " fit" : ""}`} role="group" aria-label={t("chat.emojiTitle")} style={fit ? { "--n": emoji.length } : undefined}>
          {emojiButtons}
        </div>
      )}
    </div>
  );
}

/** Expand to full width, or back to side by side. */
function SplitButton({ full, what, onClick }: { full: boolean; what: "chat.boardWide" | "chat.chatWide"; onClick: () => void }) {
  return (
    <button
      type="button"
      class="qhead-btn"
      aria-label={t(full ? "chat.sideBySide" : what)}
      title={t(full ? "chat.sideBySide" : what)}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {full ? (
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <rect x="2.5" y="4" width="6" height="12" rx="1.5" />
          <rect x="11.5" y="4" width="6" height="12" rx="1.5" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M11 3h6v6M17 3l-6 6M9 17H3v-6M3 17l6-6" />
        </svg>
      )}
    </button>
  );
}

/** Minimize the space under the board (both panels to their headers), or open it again. */
function FoldButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      class="qhead-btn fold"
      aria-expanded={open}
      aria-label={t(open ? "chat.fold" : "chat.unfold")}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      {open ? "▾" : "▴"}
    </button>
  );
}

/**
 * Team / All: who reads what you send. Typed, everything you send goes where it says; with the quick lines, Hello and Sporting lines and
 * emoji go where it says, and plans and reactions always stay in your team. Greyed while you can't send (a guest).
 */
function ToSwitch({ chat, disabled = false }: { chat: MatchChat; disabled?: boolean }) {
  return (
    <div class="qto" role="group" aria-label={t("chat.sendTo")}>
      {(["team", "all"] as const).map((to) => (
        <button
          key={to}
          type="button"
          aria-pressed={chat.to === to}
          class={chat.to === to ? "on" : ""}
          data-en={lang() === "en" ? undefined : inEnglish(to === "team" ? "chat.team" : "chat.all")}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            chat.setTo(to);
          }}
        >
          <Fit k={to === "team" ? "chat.team" : "chat.all"} />
        </button>
      ))}
    </div>
  );
}

export type ChatVariant = "split" | "full" | "tab" | "side" | "page" | "lobby";

/**
 * The chat panel: header (title, Team / All, the split buttons), the feed, and the buttons. `split` is a phone's
 * half of the space under the board; `full` the whole of it; `side` the computer's column beside the board; `page`
 * a section of a page (results, watching after you're out); `lobby` the queue's chat before the match (LobbyChat:
 * it takes its size from the box it's placed in); `tab` a phone's 50 v 50 chat tab (CrowdBox: the scoreboard's box,
 * with "‹ Back" in its header).
 */
export function ChatPanel({ people, chat, variant, head, fold, back, post = false }: { people: ChatPeople; chat: MatchChat; variant: ChatVariant; head?: ComponentChildren; fold?: ComponentChildren; back?: () => void; post?: boolean }) {
  const roomy = useMedia(ROOMY);
  const lobby = variant === "lobby";
  const self = useRef({});
  const feed = useRef<HTMLDivElement>(null);
  // (The buttons are the profile's picks: redraw if they change, e.g. picked in your profile during the match.)
  const [, redraw] = useState(0);
  useRedrawOn(onAccountChange);
  // A name's menu and the options stay open across the match's screens: they're the chat's, not this panel's.
  const menu = chat.menuFor;
  const setMenu = (id: string | null) => {
    chat.menuFor = id;
    redraw((n) => n + 1);
  };
  const options = chat.optionsOpen;
  const setOptions = (on: boolean) => {
    chat.optionsOpen = on;
    redraw((n) => n + 1);
  };
  const teams = chat.hasTeams();
  const now = Date.now();
  // The field for everyone (Dec 3): greyed with why for a guest, a device too young or chat's opt-in off (the quick lines only with CHAT_TYPED off).
  const lockRaw = chat.typeLock();
  const typing = lockRaw !== "quick";
  const lock = lockRaw === "quick" ? null : lockRaw;
  // A phone's chat tab (Eric, Nov 1): no rows of buttons; "T" opens the phrases and the emoji button the emoji, over the
  // foot of the feed. A tap on the button again, a line sent, or a tap anywhere else closes it.
  const tab = variant === "tab";
  // (Kept on the chat, as the menu is: `MatchChat.pick`. Opening or closing it starts its field afresh: the emoji picker open with the
  // emoji button's, nothing else.)
  const pick = chat.pick;
  const setPick = (p: "lines" | "emoji" | null) => {
    chat.pick = p;
    Object.assign(chat.typeBar, { quick: false, picker: p === "emoji" });
    redraw((n) => n + 1);
  };
  const pop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pick) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (pop.current?.contains(t) || t?.closest?.(".qpick-btn")) return;
      setPick(null);
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [pick]);
  const pickButton = (what: "lines" | "emoji", label: string, face: ComponentChildren) => (
    <button
      type="button"
      class={`qhead-btn qpick-btn qpick-${what}${pick === what ? " on" : ""}`}
      aria-label={label}
      aria-expanded={pick === what}
      disabled={chat.off}
      onClick={(e) => {
        e.stopPropagation();
        setOptions(false);
        setMenu(null);
        setPick(pick === what ? null : what);
      }}
    >
      {face}
    </button>
  );
  // On screen while its feed has room to show something (a minimized panel is only its header).
  useLayoutEffect(() => {
    const el = feed.current;
    if (!el || chat.off) {
      chat.shown(self.current, false);
      return;
    }
    const check = () => chat.shown(self.current, el.clientHeight >= 18);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => {
      ro.disconnect();
      chat.shown(self.current, false);
    };
  }, [chat, chat.off, options]);
  const layout = variant === "side" || ((variant === "page" || lobby) && roomy) ? "groups" : "rows";
  // (A phone's split shows the newest whole lines that fit; the rest scroll, the lobby's on a phone too since Dec 24: a long message is
  // read whole there, and nothing else opens it.)
  const scroll = variant !== "split";
  const ready = chat.readyAt();
  const waitS = Math.ceil((ready - now) / 1000);
  const hint =
    waitS > 3
      ? t("chat.easy", { gap: QUICK_CHAT.minGapMs / 1000, most: QUICK_CHAT.burstMax, window: QUICK_CHAT.burstWindowMs / 1000, n: waitS })
      : !lock && teams && chat.to === "all"
        ? t("chat.allAbout")
        : null;
  const target = menu ? sender(people, menu) : null;
  // A page's chat (the end page, watching, the cut) is as tall as its feed and buttons, so its options, a name's menu and "chat off"
  // keep the height it had (the Dec 17 playtest: the ⋯ shrank it from 205 to 45 px and everything under it jumped). Nothing shifts.
  const box = useRef<HTMLElement>(null);
  const held = useRef("");
  const plain = !options && !chat.off && !menu;
  // (Read as the box leaves its plain view, on the tap: its height then is the one to keep. The computed height, in the page's own
  // pixels: a tablet's page is zoomed, and its on-screen size would come back 2% too big.)
  const holdNow = () => {
    if (plain && box.current) held.current = getComputedStyle(box.current).height;
  };
  const hold = variant === "page" && !plain && held.current ? { height: held.current } : undefined;
  return (
    <section
      ref={box}
      style={hold}
      data-tut="chat"
      class={`qchat qchat-${variant}${chat.off ? " off" : ""}`}
      aria-label={t(lobby ? "chat.lobbyChat" : "chat.quickChat")}
      onClick={(e) => e.stopPropagation()}
    >
      <div class="qhead">
        {/* (A phone's chat tab: "‹ Back" to the scoreboard takes the title's place.) */}
        {back && (
          <button
            type="button"
            class="qhead-back"
            aria-label={t("common.back")}
            onClick={(e) => {
              e.stopPropagation();
              back();
            }}
          >
            <Fit k="chat.backArrow" />
          </button>
        )}
        {/* (A phone's split is narrow: with teams, the Team / All switch takes the title's place.) */}
        {/* (A boss battle's Chat tab says Chat already: its header is the ⋯ alone, on the tabs' row: styles.css, `.bp-chat`, Dec 24.) */}
        {!back && !(variant === "split" && teams && !chat.off) && <span class="qhead-title">{t(lobby ? "chat.lobby" : "chat.chat")}</span>}
        {lobby && !chat.off && <span class="qhead-sub">{t("chat.teamsLater")}</span>}
        {teams && !chat.off && <ToSwitch chat={chat} disabled={!!lock} />}
        <span class="qhead-gap" />
        {tab && (typing ? pickButton("lines", t("chat.typeMessage"), "T") : pickButton("lines", t("chat.quickPhrases"), "T"))}
        {tab && pickButton("emoji", t("chat.emojiTitle"), <EmojiIcon />)}
        {variant !== "split" && (
          <button
            type="button"
            class={`qhead-btn${options ? " on" : ""}`}
            aria-label={t("chat.options")}
            aria-expanded={options}
            onClick={(e) => {
              e.stopPropagation();
              setPick(null);
              holdNow();
              setOptions(!options);
            }}
          >
            ⋯
          </button>
        )}
        {head}
        {fold}
      </div>
      {chat.off ? (
        <div class="qoff" ref={feed}>
          <p>{t("chat.offAbout")}</p>
          <button type="button" class="btn btn-small" onClick={() => chat.setOff(false)}>
            <Fit k="chat.turnChatOn" />
          </button>
        </div>
      ) : options ? (
        <div class="qoptions" ref={feed}>
          <ChatOptions people={people} chat={chat} onDone={() => setOptions(false)} />
        </div>
      ) : (
        <>
          <div class="qfeed-wrap" ref={feed}>
            <ChatFeed
              people={people}
              chat={chat}
              scroll={scroll}
              teams={teams}
              onName={(id) => {
                holdNow();
                setMenu(id);
              }}
              hint={hint}
              empty={t(lock ? "chat.noMessages" : lobby ? "chat.sayHello" : typing ? (tab ? "chat.tapT" : teams ? "chat.typeTeam" : "chat.typeLine") : tab ? (teams ? "chat.tapTeam" : "chat.tapAll") : teams ? "chat.tapLineTeam" : "chat.tapLine")}
            />
          </div>
          {tab ? (
            (pick || (target && menu)) && (
              <div class="qpop" ref={pop}>
                {target && menu ? (
                  nameMenu()
                ) : typing ? (
                  <TypeBar key={pick} chat={chat} focus onSent={() => setPick(null)} lock={lock} post={post} />
                ) : (
                  <ChatButtons chat={chat} layout="groups" fit={false} now={now} only={pick ?? undefined} onSent={() => setPick(null)} />
                )}
              </div>
            )
          ) : target && menu ? (
            nameMenu()
          ) : typing ? (
            <TypeBar chat={chat} lock={lock} post={post} />
          ) : (
            <ChatButtons chat={chat} layout={layout} fit={variant === "full" || ((variant === "page" || lobby) && !roomy)} now={now} post={post} />
          )}
        </>
      )}
    </section>
  );

  /** A name's menu: Profile, Mute, close. */
  function nameMenu() {
    if (!target || !menu) return null;
    return (
      <div class="qmenu" role="group" aria-label={target.you ? t("common.you") : target.name}>
        <strong class="qmenu-name">{target.you ? t("common.you") : target.name}</strong>
        <button
          type="button"
          class="qchip"
          onClick={() => {
            setMenu(null);
            openProfile({ uid: target.uid, name: target.name, you: target.you, bot: target.bot });
          }}
        >
          {t("chat.profile")}
        </button>
        {!target.you && (
          <button
            type="button"
            class="qchip"
            onClick={() => {
              chat.mute(menu, !chat.isMuted(menu));
              setMenu(null);
            }}
          >
            {/* (By account, for every chat on this device; a bot for this match only.) */}
            {t(chat.isMuted(menu) ? "chat.unmute" : chat.mutesByAccount(menu) ? "chat.mute" : "chat.muteMatch")}
          </button>
        )}
        <button type="button" class="qchip quiet" aria-label={t("common.close")} onClick={() => setMenu(null)}>
          ✕
        </button>
      </div>
    );
  }
}

/** Chat's switches: chat off, and the players muted this match. */
function ChatOptions({ people, chat, onDone }: { people: ChatPeople; chat: MatchChat; onDone: () => void }) {
  useRedrawOn(onPrefsChange);
  const muted = chat.mutedIds();
  const turnOn = useTurnChatOn();
  return (
    <>
      <label class="qopt">
        <input type="checkbox" checked={chat.off} onChange={(e) => chat.setOff((e.target as HTMLInputElement).checked)} />
        <span>{t("chat.offHere")}</span>
      </label>
      {/* Typed chat's opt-in (Nov 7): players' typed messages here too; the notice once, as in the global chat and Settings. */}
      {CHAT_TYPED && (
        <label class="qopt">
          <input type="checkbox" checked={!!chatOn()} disabled={chatOn() === null} onChange={(e) => ((e.target as HTMLInputElement).checked ? turnOn.ask() : void setChatOn(false))} />
          <span>{t("chat.typed")}</span>
        </label>
      )}
      {turnOn.notice}
      <div class="qopt-muted">
        <span class="muted small">{t(muted.length ? "chat.muted" : "chat.muteAbout")}</span>
        {muted.map((id) => (
          <button key={id} type="button" class="qchip" onClick={() => chat.mute(id, false)} aria-label={t("chat.unmuteName", { name: people.nameOf(id) })}>
            {people.nameOf(id)} ✕
          </button>
        ))}
      </div>
      <button type="button" class="qchip quiet" onClick={onDone}>
        {t("common.done")}
      </button>
    </>
  );
}

/**
 * The space under the board. With chat on (online Crowd and raids), a phone splits it: the scoreboard on the left,
 * chat on the right. Either can go full width (its header's expand button), and back (split); the arrow folds it to
 * its header bar. It's one remembered view (prefs.ts, underBoardView), so the buttons can't disagree: making a panel
 * bigger or splitting again always opens it, and folding keeps the layout. A computer shows chat in the column beside
 * the board instead (the leaderboard has the side of the screen). Without chat (solo, Classic) or with chat off,
 * it's the scoreboard alone, full width, with no split buttons.
 */
export function UnderBoard({ match }: { match: GameView }) {
  const chat = chatOf(match);
  const wide = useMedia(WIDE);
  const phone = useMedia(LOCKED_PHONE);
  const mid = useMedia(CROWD_MID);
  const [view, setView] = useState<UnderBoardView>(underBoardView);
  useLayoutEffect(() => onPrefsChange(() => setView(underBoardView())), []);
  // A phone's 50 v 50, and a small computer window's: one box for the whole match (KeptBox), with or without chat.
  if ((phone || mid) && isCrowdFifty(match)) return <KeptBox match={match} chat={chat} />;
  // (Its own fold arrow, on the same view.)
  if (!chat || chat.off) return <MiniTower match={match} />;
  if (wide) {
    return (
      <div class="under-board side">
        <ChatPanel people={matchPeople(match)} chat={chat} variant="side" />
      </div>
    );
  }
  const { layout, open } = view;
  const fold = <FoldButton open={open} onToggle={() => foldUnderBoard(!open)} />;
  const unread = chat.unread();
  // (The classes are ub-…: a bare "board" would pick up the chessboard's own rules.)
  return (
    <div class={`under-board ub-${layout}${open ? "" : " closed"}`}>
      {layout !== "chat" && (
        <MiniTower
          match={match}
          narrow={layout === "split"}
          open={open}
          floats={chat.floats()}
          head={
            <>
              {!chat.visible && unread > 0 && (
                <button
                  type="button"
                  class="qunread"
                  aria-label={t("chat.newShow", { n: unread })}
                  onClick={(e) => {
                    e.stopPropagation();
                    showUnderBoard("split");
                  }}
                >
                  <BubbleIcon /> {unread}
                </button>
              )}
              <SplitButton full={layout === "board"} what="chat.boardWide" onClick={() => showUnderBoard(layout === "board" ? "split" : "board")} />
              {layout === "board" && fold}
            </>
          }
        />
      )}
      {layout !== "board" && (
        <ChatPanel
          people={matchPeople(match)}
          chat={chat}
          variant={layout === "chat" ? "full" : "split"}
          head={<SplitButton full={layout === "chat"} what="chat.chatWide" onClick={() => showUnderBoard(layout === "chat" ? "split" : "chat")} />}
          fold={fold}
        />
      )}
    </div>
  );
}

/** Where each match's 50 v 50 phone box stands: on its chat tab (false: the scoreboard). Kept per match, so it holds through the turns. */
const chatTabOn = new WeakMap<object, boolean>();

/**
 * A phone's 50 v 50 box is one element for the whole match (Nov 1, Eric: "the container should be static"). Each phase of
 * a turn is a screen of its own (your pick, the counting, the reveal, the other team's turn: App's renderPhase), and each
 * used to build the box anew, so a new scoreboard drew a few rows on its first frame and the rest wiped in over half a
 * second, two or three times a turn (docs/decisions/2026-11-01-crowd-steady-box.md). Now the box is made once per match
 * and drawn by a root of its own (CrowdBox, rendered into it); a screen holds only its place (a hidden marker) and moves the
 * box in after the marker before its first paint. Through a cut (a screen without it) the box waits off the page and comes
 * back as the same element.
 */
let kept: { match: object; box: HTMLDivElement } | null = null;

function KeptBox({ match, chat }: { match: GameView; chat: MatchChat | null }) {
  const place = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (kept?.match !== match) {
      if (kept) render(null, kept.box);
      const box = document.createElement("div");
      box.className = "under-board ub-tab";
      kept = { match, box };
    }
    const { box } = kept;
    if (place.current && place.current.nextSibling !== box) place.current.after(box);
    render(<CrowdBox match={match} chat={chat} box={box} />, box);
  });
  useLayoutEffect(
    () => () => {
      const k = kept;
      if (k?.match !== match) return;
      k.box.remove();
      // (Gone for good once no screen has taken it back and the match isn't at a cut: the match is over, or left.)
      setTimeout(() => {
        if (kept === k && !k.box.isConnected && match.phase.kind !== "stageBreak") {
          render(null, k.box);
          kept = null;
        }
      }, 0);
    },
    [match],
  );
  return <i ref={place} class="ub-place" hidden />;
}

/**
 * What the kept box shows: its header reads Black · White · All · Chat (the scoreboard's picks, then the chat tab, with
 * the new messages' count while the scoreboard shows). Chat replaces the scoreboard in the same box; "‹ Back" returns to
 * the scoreboard as it was picked. The fold arrow folds either to its header (the view's `open`, as before). With chat
 * off, the scoreboard alone, with its own fold arrow.
 */
function CrowdBox({ match, chat, box }: { match: GameView; chat: MatchChat | null; box: HTMLDivElement }) {
  const [view, setView] = useState<UnderBoardView>(underBoardView);
  useLayoutEffect(() => onPrefsChange(() => setView(underBoardView())), []);
  const [on, setOn] = useState(() => chatTabOn.get(match) ?? false);
  const show = (c: boolean) => {
    chatTabOn.set(match, c);
    setOn(c);
  };
  const talk = !!chat && !chat.off;
  const { open } = view;
  useLayoutEffect(() => {
    box.className = `under-board ub-tab${talk && on ? " ub-chat" : ""}${open ? "" : " closed"}`;
  });
  if (!chat || !talk) return <MiniTower match={match} />;
  const fold = <FoldButton open={open} onToggle={() => foldUnderBoard(!open)} />;
  if (!on) return <MiniTower match={match} open={open} head={fold} floats={chat.floats()} chatTab={{ unread: chat.unread(), onOpen: () => show(true) }} />;
  return <ChatPanel people={matchPeople(match)} chat={chat} variant="tab" back={() => show(false)} fold={fold} />;
}

/** A page's chat (the results, or watching after you're out). */
export function ChatSection({ match }: { match: GameView }) {
  const chat = chatOf(match);
  if (!chat) return null;
  return <ChatPanel people={matchPeople(match)} chat={chat} variant="page" />;
}

