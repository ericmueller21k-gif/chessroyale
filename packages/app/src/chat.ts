import { t } from "./i18n/index.ts";
import { fromServer } from "./i18n/server-line.ts";
import { isBlocked } from "./friends.ts";
import {
  CHAT_TYPED,
  GLOBAL_CHAT,
  QUICK_CHAT,
  botChatLines,
  canSay,
  canSayToAll,
  chatCheck,
  chatPicksOf,
  chatReadyAt,
  chatSay,
  chatSays,
  chatSent,
  noChatSent,
  ownedChatPacks,
  type BotChatMoment,
  type BotLine,
  type ChatSay,
  type ChatSent,
  type ChatTo,
  type StoredChatPicks,
} from "@chessroyale/core";
import type { ChatBlock, ChatRefusal, ClientMessage, NetChatLine } from "@chessroyale/chess";
import { chatBlockNow, mutes, setChatBlock } from "./chat-mod.ts";
import { account } from "./account.ts";
import { chatOn, chatOnSaved, onChatOn } from "./chat-on.ts";
import { chatOff, onPrefsChange, setChatOff } from "./prefs.ts";
import { play } from "./sound.ts";

/** A chat line as this device keeps it: `at` is local time (when it shows). */
export type ChatLine = NetChatLine;

/**
 * An emoji floating on the scoreboard: from its sender's row, or from the header when the sender has no row there.
 * `team`: it went to everyone, from that side (the header's float shows their chip).
 */
export interface ChatFloat {
  text: string;
  key: number;
  team?: "w" | "b";
}

/** What the chat needs from its match. */
export interface ChatHost {
  code: () => string;
  me: () => string | null;
  send: (msg: ClientMessage) => void;
  emit: () => void;
  /** Server time to local time. */
  local: (serverTime: number) => number;
  /** Two teams talking separately (a 50 v 50, before any boss battle): the Team / All switch shows. */
  teams: () => boolean;
  /** The lines and emoji this player picked in their profile (their account's; missing: the defaults). */
  picks: () => StoredChatPicks | null | undefined;
  /**
   * A player's account (their seat's uid), for what's kept by account: who you've muted (chat-mod.ts) and who you've
   * blocked (friends.ts). Missing: a bot, or no account.
   */
  uidOf?: (playerId: string) => string | undefined;
  /** Everyone seated here (the lobby's players, the match's standings): whose account you muted shows as muted here. */
  seats?: () => readonly string[];
}

/**
 * Quick chat in one online match: the lines this player can see, the icons that came with them, their packs, who
 * they muted, and the limits mirrored from the server (so the buttons gray out instead of failing). The server
 * decides everything; this only shows it. A mute is by account, on this device, for every chat (chat-mod.ts); a
 * player without an account (a bot) is muted for this match only.
 */
/** Why this device's player can't type or send a line (MatchChat.typeLock), or null: the same for any chat, a bot game's lines too. */
export function typeLockNow(): "quick" | "wait" | "off" | "guest" | null {
  if (!CHAT_TYPED) return "quick";
  const on = chatOn();
  // (Your account on its way: greyed, with no word of why until it's known.)
  if (on === null) return "wait";
  if (!on) return "off";
  if (!account().profile?.user.signedIn) return "guest";
  return null;
}

export class MatchChat {
  /** The server opened chat for this match (Crowd and boss raids, once the match has begun). */
  enabled = false;
  /** Its panel is on screen before the chat has come (`open`): greyed until then. */
  private opening = false;
  /** The packs the server knows this player owns (their buttons). */
  packs: string[] = ownedChatPacks([]);
  /** Who this player's lines go to (only Hello and Sporting lines, and emoji, can go to everyone). */
  to: ChatTo = "team";
  /** Senders' icons, kept as they come with their first line. */
  readonly icons = new Map<string, string>();
  /**
   * What's open in the chat panel: the name whose menu (Profile, Mute) was tapped, and the options. Kept here, not in
   * the panel: each phase's screen draws a panel of its own, so a menu kept by the panel closed by itself when the
   * round moved on (docs/decisions/2026-10-16-flaky-e2e-batch-4.md).
   */
  menuFor: string | null = null;
  optionsOpen = false;
  /**
   * The rest of what's open, kept here for the same reason (Dec 19, docs/decisions/2026-12-19-chat-open-across-screens.md): a phone's
   * chat tab popover (`pick`: the field with its lines, or the emoji), and the field's own (its quick lines, its emoji picker, the words
   * typed so far). In the panel, they closed, and a half-typed message went, whenever the turn moved on.
   */
  pick: "lines" | "emoji" | null = null;
  readonly typeBar = { quick: false, picker: false, draft: "" };
  /** Why the last typed message didn't go (the server's words: the filter), shown a moment over the field. */
  note: string | null = null;
  /** When this device last typed (local time): one typed message every GLOBAL_CHAT.gapMs, as the server holds it. */
  private typedAt = -Infinity;
  private offTyped: (() => void) | null = null;
  private list: ChatLine[] = [];
  private mutedSet: Set<string> | null = null;
  private sent: ChatSent = noChatSent();
  /** The server said wait until then (local time). */
  private blockedUntil = 0;
  /** Lines up to this number have been seen (with chat on screen); later ones count as unread. */
  private seenN = 0;
  /** Chat panels on screen right now (while one is, nothing is unread). */
  private onScreen = new Set<object>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private lastTick = 0;
  private offPrefs: (() => void) | null = null;

  constructor(private readonly host: ChatHost) {}

  /** Players without an account muted for this match (kept on the device with the lobby's code, so a reload keeps them). */
  private get muted(): Set<string> {
    if (!this.mutedSet) {
      this.mutedSet = new Set(this.loadMuted());
      // (A chat switch changed in a panel or in settings: redraw.)
      this.offPrefs ??= onPrefsChange(() => this.host.emit());
    }
    return this.mutedSet;
  }

  // ---------------- From the server ----------------

  /** The match is on screen and its chat is on its way (a 1 v 1's): its panel shows in its place, greyed, until `onLog`. `packs`: this account's. */
  open(packs: string[]) {
    if (this.enabled) return;
    this.enabled = this.opening = true;
    this.packs = packs;
  }

  /** Chat opened, or this player (re)joined: the recent lines and their packs. */
  onLog(lines: NetChatLine[], packs: string[]) {
    this.enabled = true;
    this.opening = false;
    this.packs = packs.length ? packs : ownedChatPacks([]);
    const now = Date.now();
    const known = new Map(this.list.map((l) => [l.n, l]));
    for (const l of lines) {
      if (l.icon) this.icons.set(l.from, l.icon);
      known.set(l.n, { ...this.strip(l), at: this.host.local(l.at) });
    }
    this.list = [...known.values()].sort((a, b) => a.n - b.n).slice(-QUICK_CHAT.feedSize * 2);
    // What came with the log is history, not news.
    this.seenN = Math.max(this.seenN, ...this.list.filter((l) => l.at <= now).map((l) => l.n));
    for (const l of this.list) if (l.at > now) this.later(l);
    this.host.emit();
  }

  onLine(line: NetChatLine) {
    if (line.icon) this.icons.set(line.from, line.icon);
    if (this.list.some((l) => l.n === line.n)) return;
    const l = { ...this.strip(line), at: this.host.local(line.at) };
    this.list = [...this.list, l].sort((a, b) => a.n - b.n).slice(-QUICK_CHAT.feedSize * 2);
    if (l.at > Date.now() + 30) this.later(l);
    else this.arrived(l);
  }

  /** The server dropped a line: gray the buttons until it says (or, your chat banned, say why instead of them). */
  onRefused(say: string, reason: ChatRefusal, retryAt: number, block?: ChatBlock, message?: string) {
    if (message && (reason === "typed" || reason === "text" || reason === "gap")) this.setNote(fromServer(message));
    if (reason === "gap" && !say) this.typedAt = this.host.local(retryAt) - GLOBAL_CHAT.gapMs;
    if (reason === "mod") setChatBlock(block ? { ...block, until: block.until === null ? null : this.host.local(block.until) } : { until: null });
    if (reason === "gap" || reason === "burst") this.blockedUntil = Math.max(this.blockedUntil, this.host.local(retryAt));
    if (reason === "repeat") this.sent = { ...this.sent, last: { say, at: this.host.local(retryAt) - QUICK_CHAT.repeatMs } };
    this.wakeAt(this.readyAt());
    this.host.emit();
  }

  /** Once welcomed: tell the server this device's choices (chat off, who's muted). */
  onWelcome() {
    const muted = [...this.muted];
    const typed = this.readsTyped();
    if (chatOff() || muted.length || typed) this.host.send({ t: "chatPrefs", ...(chatOff() ? { off: true } : {}), ...(muted.length ? { muted } : {}), ...(typed ? { typed } : {}) });
    // (Chat turned on or off later, here or elsewhere: the server sends typed lines, or stops.)
    // (Sent once the account's switch is saved: the server reads chat_on to let you type, so a word sent before the save left typing
    // refused for the rest of the match, Nov 25.)
    this.offTyped ??= onChatOn(() => {
      const now = this.readsTyped();
      if (now === this.typedSent) return;
      this.typedSent = now;
      void chatOnSaved().then(() => {
        if (this.offTyped && this.typedSent === now) this.host.send({ t: "chatPrefs", typed: now });
      });
      this.host.emit();
    });
    this.typedSent = typed;
  }
  private typedSent = false;

  // ---------------- Typed chat (Nov 7, CHAT_TYPED) ----------------

  /** This device gets players' typed lines: chat on (its opt-in). */
  readsTyped(): boolean {
    return CHAT_TYPED && !!chatOn();
  }

  /** This player types: signed in, chat on (a guest reads). */
  mayType(): boolean {
    return this.readsTyped() && !!account().profile?.user.signedIn;
  }

  /**
   * Why this player can't type here (Dec 3, Eric: "guests should be seeing the actual chat … They just aren't allowed to chat"): null when they can. "off": chat's opt-in is off (a tap on the field turns it on); "guest": signed out, reads only. Each sees the same field, greyed with why. "quick": typed chat
   * off everywhere (CHAT_TYPED), the preset lines for everyone.
   */
  typeLock(): "quick" | "wait" | "off" | "guest" | null {
    return typeLockNow() ?? (this.opening ? "wait" : null);
  }

  /** When a typed message can go again (local time). */
  typedReadyAt(): number {
    return Math.max(this.typedAt + GLOBAL_CHAT.gapMs, this.blockedUntil);
  }

  /** Sends what you typed (to your team, or everyone with the switch on All). False when it can't go now. */
  type(text: string, now = Date.now()): boolean {
    const t = text.trim();
    if (!this.enabled || this.opening || !t || !this.mayType() || chatOff() || this.banned(now) || now < this.typedReadyAt()) return false;
    const to: ChatTo = this.to === "all" && this.host.teams() ? "all" : "team";
    this.host.send({ t: "chat", say: "", text: t, to });
    this.typedAt = now;
    this.note = null;
    this.wakeAt(this.typedReadyAt());
    this.host.emit();
    return true;
  }

  /** A note under the field for a moment (the server's: "Bo doesn't see typed messages…"). */
  notice(message: string) {
    this.setNote(message);
    this.host.emit();
  }

  private setNote(message: string) {
    this.note = message;
    const t = setTimeout(() => {
      this.timers.delete(t);
      if (this.note === message) {
        this.note = null;
        this.host.emit();
      }
    }, 4000);
    this.timers.add(t);
  }

  // ---------------- Saying things ----------------

  /**
   * The buttons: the lines and emoji this player picked in their profile, in their order (the defaults until they
   * choose), among the packs the server knows they own.
   */
  picked(): { lines: ChatSay[]; emoji: ChatSay[] } {
    const p = chatPicksOf(this.host.picks(), this.packs);
    return { lines: chatSays(p.lines), emoji: chatSays(p.emoji) };
  }

  /** When anything can be sent again (local time). */
  readyAt(): number {
    return Math.max(chatReadyAt(this.sent), this.blockedUntil);
  }

  /** Your chat ban, if any (a moderator's): the panel says why instead of its buttons. */
  banned(now = Date.now()): ChatBlock | null {
    return chatBlockNow(now);
  }

  /** Whether this line's button works right now (chat open, owned, the switch allows it, within the limits). */
  canSay(id: string, now = Date.now()): boolean {
    const say = chatSay(id);
    if (!this.enabled || this.opening || !say || !this.packs.includes(say.pack) || chatOff() || this.banned(now)) return false;
    if (this.to === "all" && this.host.teams() && !canSayToAll(id)) return false;
    return now >= this.blockedUntil && chatCheck(this.sent, id, now).ok;
  }

  say(id: string) {
    const now = Date.now();
    if (!this.enabled || !this.canSay(id, now)) return;
    const to: ChatTo = this.to === "all" && this.host.teams() && canSayToAll(id) ? "all" : "team";
    this.host.send({ t: "chat", say: id, to });
    this.sent = chatSent(this.sent, id, now);
    // The buttons come back when the limits allow (and the repeat when it's allowed again).
    this.wakeAt(this.readyAt());
    this.wakeAt(now + QUICK_CHAT.repeatMs);
    this.host.emit();
  }

  setTo(to: ChatTo) {
    this.to = to;
    this.host.emit();
  }

  /** The match has two teams talking separately (a 50 v 50 before any boss battle): the Team / All switch shows. */
  hasTeams(): boolean {
    return this.host.teams();
  }

  // ---------------- Muting and off ----------------

  /**
   * A sender whose lines don't show here: muted (their account on this device, or a bot for this match), or an account
   * you've blocked (friends.ts).
   */
  hidden(from: string): boolean {
    const uid = this.host.uidOf?.(from);
    return this.muted.has(from) || mutes.has(uid) || isBlocked(uid);
  }

  /** Muted by this device (their account, or a bot for this match); a block is friends' (hidden, not muted). */
  isMuted(id: string) {
    return this.muted.has(id) || mutes.has(this.host.uidOf?.(id));
  }

  /** The players muted here: this match's, and those seated here (or with a line in this chat) whose account is muted. */
  mutedIds(): string[] {
    // (Most players mute nobody: then there's nothing to look up.)
    if (!mutes.count) return [...this.muted];
    const here = [...(this.host.seats?.() ?? []), ...this.list.map((l) => l.from)];
    return [...new Set([...this.muted, ...here.filter((id) => id !== this.host.me() && this.isMuted(id))])];
  }

  /**
   * Mutes (or unmutes) a player: their account on this device for every chat, or a player without one (a bot) for
   * this match. Their lines and emoji disappear, and the server stops sending them to this match.
   */
  mute(id: string, on: boolean) {
    if (id === this.host.me()) return;
    const uid = this.host.uidOf?.(id);
    if (uid) mutes.set(uid, on);
    if (on && !uid) this.muted.add(id);
    else this.muted.delete(id);
    this.saveMuted();
    this.host.send({ t: "chatPrefs", muted: this.mutedIds() });
    this.host.emit();
  }

  /** A player whose mute is by account (for every chat on this device), not for this match only (a bot). */
  mutesByAccount(id: string): boolean {
    return !!this.host.uidOf?.(id);
  }

  get off() {
    return chatOff();
  }

  setOff(off: boolean) {
    setChatOff(off);
    this.host.send({ t: "chatPrefs", off });
    this.host.emit();
  }

  // ---------------- What shows ----------------

  /** The feed: the last lines this player can see (shown now, not muted). */
  lines(now = Date.now()): ChatLine[] {
    return this.list.filter((l) => l.at <= now && !this.hidden(l.from)).slice(-QUICK_CHAT.feedSize);
  }

  /** Lines that arrived while no chat was on screen (not your own). */
  unread(now = Date.now()): number {
    if (chatOff()) return 0;
    const me = this.host.me();
    return this.lines(now).filter((l) => l.n > this.seenN && l.from !== me).length;
  }

  /** A chat panel is on screen (it says so while it is): nothing is unread. */
  shown(panel: object, on: boolean) {
    const had = this.onScreen.size > 0;
    if (on) this.onScreen.add(panel);
    else this.onScreen.delete(panel);
    if (this.onScreen.size > 0) this.markSeen();
    if (had !== this.onScreen.size > 0) this.host.emit();
  }

  /** The lines so far count as read, though no panel showed them (a 1 v 1 played in Focus mode). */
  allRead() {
    this.markSeen();
  }

  get visible() {
    return this.onScreen.size > 0;
  }


  /**
   * Emoji floating above their senders' rows on the scoreboard right now (by sender). `team` marks one sent to
   * everyone (with the sender's side): a scoreboard without the sender's row (the other team's) floats it from its
   * header, with their team's chip.
   */
  floats(now = Date.now()): Map<string, ChatFloat> {
    const out = new Map<string, ChatFloat>();
    if (chatOff() || !this.enabled) return out;
    for (const l of this.lines(now)) {
      const say = chatSay(l.say);
      if (say?.kind === "emoji" && now - (this.floatFrom.get(l.n) ?? l.at) < QUICK_CHAT.emojiFloatMs)
        out.set(l.from, { text: say.text, key: l.n, ...(l.to === "all" && l.team && this.host.teams() ? { team: l.team } : {}) });
    }
    return out;
  }

  dispose() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.offPrefs?.();
    this.offTyped?.();
    this.offTyped = null;
  }

  /** Chat is over here (Solo's queue, as its match begins: solo matches have no chat). */
  close() {
    this.enabled = false;
    this.dispose();
    this.host.emit();
  }

  // ---------------- Inside ----------------

  private strip(l: NetChatLine): ChatLine {
    const { icon: _icon, ...rest } = l;
    return rest;
  }

  private markSeen() {
    const top = Math.max(0, ...this.list.filter((l) => l.at <= Date.now()).map((l) => l.n));
    this.seenN = Math.max(this.seenN, top);
  }

  /** A line is on screen now: a soft tick for a team message, and everyone redraws (the feed, a float). */
  private arrived(l: ChatLine) {
    const me = this.host.me();
    if (this.visible) this.markSeen();
    if (l.from !== me && l.to === "team" && !chatOff() && !this.hidden(l.from) && Date.now() - this.lastTick > QUICK_CHAT.tickGapMs) {
      this.lastTick = Date.now();
      play("chat");
    }
    // (Its float counts from now, as it shows here: not from the server's stamp, which a late delivery or this device's estimate
    // of the server's clock can put seconds back, so the float was over before it arrived: Nov 18, chat.spec's emoji, a busy runner.)
    const from = Math.max(l.at, Date.now());
    this.floatFrom.set(l.n, from);
    if (this.floatFrom.size > QUICK_CHAT.feedSize * 4) this.floatFrom.delete(this.floatFrom.keys().next().value!);
    this.host.emit();
    // Redraw again once its float is over.
    this.wakeAt(from + QUICK_CHAT.emojiFloatMs + 50);
  }
  /** When each line's emoji float began on this device (arrived), by line number. */
  private floatFrom = new Map<number, number>();

  /** A bot's line shows a moment after it was sent. */
  private later(l: ChatLine) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      this.arrived(l);
    }, Math.max(0, l.at - Date.now()));
    this.timers.add(t);
  }

  private wakeAt(at: number) {
    const ms = at - Date.now();
    if (ms <= 0 || ms > 120_000) return;
    const t = setTimeout(() => {
      this.timers.delete(t);
      this.host.emit();
    }, ms + 20);
    this.timers.add(t);
  }

  /** Where this match's mutes are kept (none for a chat without a lobby code: Solo's queue). */
  private mutedKey(): string | null {
    const code = this.host.code();
    return code ? `brc.chatMuted.${code}` : null;
  }

  private loadMuted(): string[] {
    const key = this.mutedKey();
    if (!key) return [];
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? "[]");
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  }

  private saveMuted() {
    const key = this.mutedKey();
    if (!key) return;
    try {
      if (this.muted.size) localStorage.setItem(key, JSON.stringify([...this.muted]));
      else localStorage.removeItem(key);
    } catch {
      // Not important: the mute lasts until a reload.
    }
  }
}

/**
 * Solo's chat: the queue screen while your bots take their seats, then (a 50 v 50, Nov 1) the match itself. There's no
 * server, so this stands in for one, with the same checks (a known line you own, the limits; mute and chat off are the
 * device's own, as online). The bots chat as they do online (botChatLines: a hello or two as they sit down, "Good
 * luck!" as the match begins, "Nice move!" from a teammate after a great crowd move, "GG" at the end) and now and then
 * besides (chatter: an everyday pick from a teammate after some of your team's moves), at most
 * QUICK_CHAT.botMaxPerMinute lines a minute in all, never on the cut screen. A team's lines reach that team only, as online.
 * Other solo matches (raids, Boss alone) have no chat in the match: it closes as the match begins.
 */
export class SoloLobbyChat {
  readonly chat: MatchChat;
  private n = 0;
  private sent: ChatSent = noChatSent();
  /** When the bots' lines are said (the per-minute cap). */
  private botTimes: number[] = [];
  /** In a 50 v 50's match: each seat's team (null in a boss battle: one team). Null in the queue. */
  private sideOf: ((id: string) => "w" | "b" | null) | null = null;
  /** The bots' lines waiting to be said. */
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(
    private readonly me: string,
    emit: () => void,
    /** The shop items your account owns (your chat packs), and the lines and emoji you picked. */
    private readonly owned: () => readonly string[] | undefined,
    picks: () => StoredChatPicks | null | undefined,
    /** No bot line shows while this says so (the cut screen). */
    private readonly quiet: () => boolean = () => false,
  ) {
    this.chat = new MatchChat({
      // (No lobby code: a mute here lasts as long as the match.)
      code: () => "",
      me: () => me,
      send: (m) => this.receive(m),
      emit,
      local: (t) => t,
      teams: () => !!this.sideOf?.(me),
      picks,
    });
  }

  /** The queue screen is up: chat opens. */
  open() {
    this.chat.onLog([], ownedChatPacks(this.owned()));
  }

  /** The bots that have sat down so far: one or two may say hello (botChatLines' "lobby" moment). */
  botsArrived(bots: readonly string[], rng: () => number = Math.random) {
    if (!this.chat.enabled) return;
    const now = Date.now();
    for (const l of botChatLines(rng, { kind: "lobby" }, bots, this.botTimes, now)) {
      const at = now + l.delayMs;
      this.botTimes.push(at);
      this.chat.onLine({ n: ++this.n, from: l.from, say: l.say, to: "all", team: null, at, lobby: true });
    }
  }

  /** A 50 v 50 begins: chat carries on into the match, now with teams, and a bot or two wishes everyone luck. */
  startMatch(sideOf: (id: string) => "w" | "b" | null, bots: readonly string[]) {
    if (!this.chat.enabled) return;
    this.sideOf = sideOf;
    this.chat.setTo("team");
    this.botsSay({ kind: "start" }, bots);
  }

  /**
   * A moment in the match (botChatLines'): a bot or two may say something a moment later, as online. Nothing in the queue
   * or once chat has closed; a line due on the cut screen isn't said.
   */
  botsSay(moment: BotChatMoment, bots: readonly string[], rng: () => number = Math.random) {
    const side = this.sideOf;
    if (!this.chat.enabled || !side) return;
    const now = Date.now();
    for (const l of botChatLines(rng, moment, bots, this.botTimes, now)) this.later(l, side, now);
  }

  /**
   * Now and then (solo's own, Eric, Nov 1: "have the bots just chatting still"): after your team's move, a teammate may
   * say one of the everyday picks (QUICK_CHAT.botChatter) to the team, within the same per-minute cap.
   */
  chatter(mates: readonly string[], rng: () => number = Math.random) {
    const side = this.sideOf;
    if (!this.chat.enabled || !side || !mates.length || rng() >= QUICK_CHAT.botChatterChance) return;
    const now = Date.now();
    const [lo, hi] = QUICK_CHAT.botDelayMs;
    const delayMs = Math.round(lo + rng() * (hi - lo));
    if (this.botTimes.filter((t) => t > now + delayMs - 60_000).length >= QUICK_CHAT.botMaxPerMinute) return;
    const say = QUICK_CHAT.botChatter[Math.floor(rng() * QUICK_CHAT.botChatter.length)]!;
    this.later({ from: mates[Math.floor(rng() * mates.length)]!, say, to: "team", delayMs }, side, now);
  }

  /** A bot's line, said when its moment comes (unless chat closed, it's the cut screen, or it's the other team's). */
  private later(l: BotLine, side: (id: string) => "w" | "b" | null, now: number) {
    this.botTimes = [...this.botTimes.filter((t) => t > now - 120_000), now + l.delayMs];
    const t = setTimeout(() => {
      this.timers.delete(t);
      const team = side(l.from);
      if (!this.chat.enabled || this.quiet() || (l.to === "team" && team !== null && team !== side(this.me))) return;
      this.chat.onLine({ n: ++this.n, from: l.from, say: l.say, to: l.to, team, at: Date.now() });
    }, l.delayMs);
    this.timers.add(t);
  }

  close() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.sideOf = null;
    this.chat.close();
  }

  /** What the panel sends: a line, checked as the server would (its choices, mute and chat off, stay here). */
  private receive(m: ClientMessage) {
    if (m.t !== "chat" || !this.chat.enabled) return;
    const now = Date.now();
    // Typed (only you see it here: the bots don't read): the length and the 5 s wait, as online.
    if (typeof m.text === "string") {
      const text = m.text.replace(/\s+/g, " ").trim();
      if (chatOff()) return this.chat.onRefused("", "off", now);
      if (!text || [...text].length > GLOBAL_CHAT.maxChars) return this.chat.onRefused("", "text", now, undefined, text ? t("chat.tooLong", { n: GLOBAL_CHAT.maxChars }) : t("chat.typeFirst"));
      const side = this.sideOf?.(this.me) ?? null;
      if (!this.sideOf) return this.chat.onLine({ n: ++this.n, from: this.me, say: "", text, to: "all", team: null, at: now, lobby: true });
      return this.chat.onLine({ n: ++this.n, from: this.me, say: "", text, to: side && m.to !== "all" ? "team" : "all", team: side, at: now });
    }
    const say = String(m.say);
    if (chatOff()) return this.chat.onRefused(say, "off", now);
    const line = chatSay(say);
    if (!line) return this.chat.onRefused(say, "unknown", now);
    if (!canSay(line.id, this.owned())) return this.chat.onRefused(say, "locked", now);
    const check = chatCheck(this.sent, line.id, now);
    if (!check.ok) return this.chat.onRefused(say, check.limit, check.retryAt);
    const side = this.sideOf?.(this.me) ?? null;
    // (In the match, a line goes to your team, or to everyone if it may: Hello and Sporting lines, and emoji.)
    if (this.sideOf && m.to === "all" && side && !canSayToAll(line.id)) return this.chat.onRefused(say, "team", now);
    this.sent = chatSent(this.sent, line.id, now);
    if (!this.sideOf) return this.chat.onLine({ n: ++this.n, from: this.me, say: line.id, to: "all", team: null, at: now, lobby: true });
    this.chat.onLine({ n: ++this.n, from: this.me, say: line.id, to: side && m.to !== "all" ? "team" : "all", team: side, at: now });
  }
}
