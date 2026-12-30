import { deviceNow } from "./device-time.ts";
import { matchStarts } from "./tutorial/open.ts";
import { DUEL_LINK, LEAVING, MATCH_LINK, WAKE } from "@chessroyale/core";
import { DUEL_PING, DUEL_PONG } from "@chessroyale/chess/duel";
import { crumb } from "./problems.ts";

/** What a match gives its link: where its server is, and what to do as it opens, hears and closes. */
export interface LinkHost {
  /** Its name in a problem report's trail. */
  label: string;
  url(): string;
  /** The socket opened: say hello. */
  opened(): void;
  message(data: string): void;
  /** The socket closed: true if the server said the match is over for you (no more tries). */
  over?(e: CloseEvent): boolean;
  /** Refused before it opened, which says nothing about why: ask. True if the match has gone (no more tries). */
  refused(): Promise<boolean>;
  /** The link dropped: the screen says "Reconnecting…". */
  changed(): void;
  /** The page was hidden or shown (heard before the link acts on it). */
  visibility?(): void;
  /**
   * The page is shown again after more than WAKE.awayMs, the socket still linked: ask for the match afresh, whose welcome is taken as the
   * clock's (`renew` with this hello, a second socket beside the old one; or null: asked on this one). False: nothing to ask (no live match).
   */
  woke?(): object | null | false;
  /** How many tries in a row wait at most DUEL_LINK.reconnectMaxMs before the longer waits (MATCH_LINK's unless given; a 1 v 1 has more, your clock running). */
  quickTries?: number;
  /** Not a match on screen (a party, or a last word: `partingWord`): it closes no tutorial and keeps none from opening. */
  aside?: true;
}

/** When a match's server last said something, on any socket (a pong says nothing): the waiting page's patience counts from it (match-wait.tsx). */
let heardAt = 0;
export const lastHeard = (): number => heardAt;
/** An answer about a match, asked another way (its status). */
export const heardNow = (): void => void (heardAt = Date.now());

/** A kept clock sample is replaced by a slower one after this long (the two clocks drift a little). */
export const OFFSET_KEEP_MS = 5 * 60_000;
/** This device's clock has been set (by hand, or its network's time) once it has moved this far from the page's own steady one. */
const CLOCK_SET_MS = 1000;

/**
 * The server's clock less this device's (ms). Each message gives a sample, short by however long it took to be heard (seconds, when the
 * page was frozen meanwhile), so the largest one (the quickest message) is kept; a fresh connection, one kept OFFSET_KEEP_MS, or this device's clock
 * being set starts over. (A phone's sleep can look like that last one: the first message after it is then taken as it comes, and the next quicker one puts it right.)
 */
export class ServerClock {
  offset = 0;
  private at: number | null = null;
  /** This device's clock less the page's steady one, as the sample was taken. */
  private set = 0;

  /**
   * A message the server sent at `serverNow`, heard at `now` on this device. `late`: it may have waited out a sleep (`MatchLink.late`), so it
   * can only better the sample, never start it over (a phone asleep stops its steady clock, which looks like its clock being set).
   */
  heard(serverNow: number, now: number, late = false): void {
    const sample = serverNow - now;
    const set = now - performance.now();
    if (late && this.at !== null && sample <= this.offset) return;
    if (this.at !== null && sample <= this.offset && now - this.at <= OFFSET_KEEP_MS && Math.abs(set - this.set) <= CLOCK_SET_MS) return;
    this.offset = sample;
    this.at = now;
    this.set = set;
  }

  /**
   * The match's answer to a page just shown again, asked for `waited` ms ago: later than the sample kept by more than that wait, this device's
   * clock was set meanwhile, and it starts over. Otherwise the kept (quicker) one holds, so a clock on screen doesn't move.
   */
  woke(serverNow: number, now: number, waited: number): void {
    if (this.offset - (serverNow - now) > waited + 50) this.fresh();
    else {
      this.at = now;
      this.set = now - performance.now();
    }
    this.heard(serverNow, now);
  }

  /** A fresh connection: its first message is taken as it comes. */
  fresh(): void {
    this.at = null;
  }
}

/**
 * A match's socket to its server, for the 50 v 50, Squads and the 1 v 1 alike (Dec 21; the 1 v 1's own before, Dec 17 and 18): a drop is
 * known at once (`down`), it's tried again with growing waits, each a little different so a restarted server isn't met by everyone in the
 * same moment, and at once when the browser says it's back online or the page is shown. While linked and shown it pings, so a socket that
 * stays open with nothing getting through is dropped too (DUEL_LINK).
 */
export class MatchLink {
  ws: WebSocket | null = null;
  /** No more tries: the match is over for you, or you've left it. */
  closed = false;
  /** The socket is open and the server has welcomed it. */
  private linked = false;
  /** It has been, once: a drop is a reconnect, never the first join. */
  private wasLinked = false;
  private tries = 0;
  /** The next try, while one waits (null once it has run, so coming back to the page never opens a second socket). */
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  /** When the oldest ping nothing has answered went (null: none waiting; anything heard on the socket answers it). */
  private pingAt: number | null = null;
  /** The pings on this socket nothing has answered, oldest first: they're answered in order, after everything sent before them has got there. */
  private waiting: { at: number }[] = [];
  /** How long the last ping answered took, there and back. */
  private trip = 0;
  private beat: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  /** A Leave to this same place that coming in took back: said after all if it's put down before it's let in. */
  private takenBack: (() => void) | undefined;
  /** When the page was hidden, by the device's clock (null: it's shown). */
  private hiddenAt: number | null = null;
  /** When it was last shown again, by the page's own clock. */
  private shownAt = -Infinity;
  /** When the match was asked for afresh as the page was shown (`woke`), by the page's own clock, till its welcome (null: not asked). */
  private askedAt: number | null = null;
  /** The same by the device's clock, once the page was hidden again before that welcome: its own clock may stand still then. */
  private askedDevice: number | null = null;
  private askSlept = false;
  /** The socket being made beside `ws` (`renew`), until its first word. */
  private next: WebSocket | null = null;

  constructor(private readonly host: LinkHost) {}

  /** The socket is open: what's sent now goes. */
  get open(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /** Dropped, and being made again. */
  get down(): boolean {
    return this.wasLinked && !this.linked && !this.closed;
  }

  /** `down`, as the screens say it: a link lost while the page was hidden, or as it's shown, says so only WAKE.quietMs later, so a quick one never flashes. */
  get downShown(): boolean {
    return this.down && (this.saidDown || (this.hiddenAt === null && performance.now() - this.shownAt >= WAKE.quietMs));
  }
  /** It said so already as the page was hidden. */
  private saidDown = false;

  /** How long ago the match was asked for afresh (null: not waiting for it). */
  get asked(): number | null {
    if (this.askedAt === null) return null;
    const waited = performance.now() - this.askedAt;
    return this.askSlept && this.askedDevice !== null ? Math.max(waited, deviceNow() - this.askedDevice) : waited;
  }

  /** A fresh socket is being made beside this one, which is still the match's (`renew`). */
  get renewing(): boolean {
    return this.next !== null;
  }

  /** What's heard now may have waited out a sleep: the page is hidden, only just shown, or its fresh word of the match is still on its way. */
  get late(): boolean {
    return this.hiddenAt !== null || this.askedAt !== null || performance.now() - this.shownAt < WAKE.queueMs;
  }

  connect() {
    if (this.closed) return;
    // (A real match: a tutorial open over it closes, and with it the clock it wore; so do the tutorials' list and the Welcome Chest.)
    if (!this.host.aside) matchStarts(this);
    // (What was asked on the socket before is no longer coming.)
    this.askedAt = null;
    const ws = new WebSocket(this.host.url());
    this.ws = ws;
    this.waiting = [];
    this.startedAt = deviceNow();
    let opened = false;
    ws.onopen = () => {
      opened = true;
      this.host.opened();
    };
    this.listen(ws, () => opened);
    if (this.beat) return;
    // (The first try: you're coming in, so a Leave still on its way to this same place is taken back.)
    this.takenBack = partings.get(this.host.url())?.();
    this.beat = setInterval(this.heartbeat, DUEL_LINK.pingEveryMs);
    document.addEventListener("visibilitychange", this.onVisibility);
    globalThis.addEventListener?.("online", this.onOnline);
    globalThis.addEventListener?.("offline", this.onOffline);
  }

  private listen(ws: WebSocket, opened: () => boolean) {
    ws.onmessage = (e) => {
      this.pingAt = null;
      if (e.data === DUEL_PONG) {
        const ping = this.waiting.shift();
        if (ping) this.trip = deviceNow() - ping.at;
        return;
      }
      if (!this.host.aside) heardNow();
      this.host.message(e.data as string);
    };
    ws.onclose = (e) => {
      if (this.closed || this.host.over?.(e)) return;
      if (opened()) return this.lost();
      void this.host.refused().then((gone) => {
        // (Another try may have begun meanwhile: back online.)
        if (!gone && this.ws === ws) this.lost();
      });
    };
  }

  /**
   * A fresh socket beside this one, taking over at its first word: what's sent and heard goes by the old one until then, so nothing is lost
   * and nothing shows. (A phone that slept can have a socket that lives but delivers late.) One at a time. If it fails: the old one goes on,
   * or, gone meanwhile, a try as ever.
   */
  private renew(hello: object) {
    if (this.next) return;
    const next = new WebSocket(this.host.url());
    this.next = next;
    const failed = () => {
      if (this.next !== next) return;
      this.dropNext();
      this.askedAt = null;
      if (!this.closed && !this.linked) this.again();
    };
    const patience = setTimeout(failed, DUEL_LINK.deadAfterMs);
    next.onopen = () => next.send(JSON.stringify(hello));
    next.onclose = () => {
      clearTimeout(patience);
      failed();
    };
    next.onmessage = (e) => {
      clearTimeout(patience);
      this.next = null;
      this.drop();
      this.ws = next;
      // (The old one's pings are answered by nobody.)
      this.waiting = [];
      next.onopen = null;
      this.listen(next, () => true);
      next.onmessage!(e);
    };
  }

  private dropNext() {
    const next = this.next;
    this.next = null;
    if (next) putDown(next);
  }

  /** The server's welcome: linked from here, and the waits start short again (a socket that opens to be refused doesn't shorten them). */
  welcomed() {
    this.tries = 0;
    this.linked = this.wasLinked = true;
    this.askedAt = null;
    this.saidDown = false;
    this.takenBack = undefined;
  }

  send(msg: object) {
    if (this.open) this.ws!.send(JSON.stringify(msg));
  }

  /**
   * With something that matters just sent, and a clock running on it (a 1 v 1's): a ping of its own goes too. After DUEL_LINK.answerMs, or
   * twice the last ping's trip on a slower line (deadAfterMs at most), the socket is dropped and made again if that ping has no answer, or if `still` says the
   * server hasn't acted on what was sent (the ping can't tell: the runtime answers it by itself). The welcome says it again. `misses`: how many
   * times the same thing got no answer: `still` waits twice as long for each, DUEL_LINK.askMaxMs at most, while a dead line is dropped as fast as ever.
   */
  ask(still?: () => boolean, misses = 0) {
    const ws = this.ws;
    if (!this.linked || !this.open) return;
    const ping = this.sendPing();
    const wait = Math.min(DUEL_LINK.deadAfterMs, Math.max(DUEL_LINK.answerMs, 2 * this.trip));
    const check = (none: () => boolean, ms: number) => {
      const due = deviceNow() + ms;
      const run = () => !this.closed && this.ws === ws && this.linked && none() && this.silent();
      // (Long overdue: the device slept. What came meanwhile is heard first.)
      setTimeout(() => (deviceNow() - due > DUEL_LINK.lateMs ? setTimeout(run, DUEL_LINK.lateMs) : run()), ms);
    };
    check(() => this.waiting.includes(ping), wait);
    if (still) check(still, Math.min(DUEL_LINK.askMaxMs, wait * 2 ** misses));
  }

  /** A ping now if none waits: with something that matters just sent, a link that died is found the sooner. */
  ping() {
    if (this.pingAt === null) this.heartbeat();
  }

  private sendPing(): { at: number } {
    const ping = { at: deviceNow() };
    this.pingAt ??= ping.at;
    this.waiting.push(ping);
    try {
      this.ws!.send(DUEL_PING);
    } catch {
      // Closing already: its close reconnects.
    }
    return ping;
  }

  /** The socket is open with nothing getting through, or no answer coming: put down, and made again. */
  private silent() {
    crumb(`${this.host.label} socket silent or no answer: reconnecting`);
    this.drop();
    this.lost();
  }

  /** The socket is gone (closed, or silent): "Reconnecting…" at once, and a try again. */
  private lost() {
    if (this.closed) return;
    this.pingAt = null;
    // (A fresh one is already being made beside it (`renew`): that's the try.)
    if (!this.next) this.waitForNext();
    if (this.linked) {
      this.linked = false;
      this.host.changed();
    }
  }

  private waitForNext() {
    const wait = Math.min(this.tries < (this.host.quickTries ?? MATCH_LINK.quickTries) ? DUEL_LINK.reconnectMaxMs : MATCH_LINK.slowMs, 500 * 2 ** this.tries++);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.again(), wait * (0.5 + Math.random() / 2));
  }

  /** The next try, now. */
  private again() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.connect();
  }

  /** The socket put down, its handlers first (its late close is never read). */
  private drop() {
    const ws = this.ws;
    this.ws = null;
    this.dropNext();
    if (ws) putDown(ws);
  }

  /**
   * While linked and on screen: a ping when none waits; one with nothing heard back for `deadAfterMs` drops the socket and reconnects, as
   * does a try that hasn't been welcomed in as long (stuck opening, or its hello lost). Hidden, it waits: timers are slowed then, and coming back pings afresh.
   */
  private heartbeat = () => {
    const ws = this.ws;
    if (this.closed || !ws || document.visibilityState !== "visible") return;
    const now = deviceNow();
    if (ws.readyState !== WebSocket.CONNECTING && ws.readyState !== WebSocket.OPEN) return;
    if (!this.linked) {
      if (now - this.startedAt <= DUEL_LINK.deadAfterMs) return;
    } else {
      if (this.pingAt === null) return void this.sendPing();
      if (now - this.pingAt < DUEL_LINK.deadAfterMs) return;
    }
    this.silent();
  };

  private onVisibility = () => {
    this.host.visibility?.();
    if (this.closed) return;
    if (document.visibilityState !== "visible") {
      this.saidDown = this.downShown;
      this.hiddenAt ??= deviceNow();
      this.askSlept = true;
      return;
    }
    const away = this.hiddenAt === null ? 0 : deviceNow() - this.hiddenAt;
    if (this.host.woke && this.hiddenAt !== null) this.quietly();
    this.hiddenAt = null;
    // (Back on the page with the match linked: a ping at once, which gets deadAfterMs from now. A phone's socket is often dead after it slept.)
    if (this.linked) {
      this.pingAt = null;
      this.heartbeat();
      const hello = away > WAKE.awayMs && this.askedAt === null && this.open ? this.host.woke?.() : false;
      if (hello === false || hello === undefined) return;
      this.askedAt = performance.now();
      this.askedDevice = deviceNow();
      this.askSlept = false;
      if (hello) this.renew(hello);
      return;
    }
    // (Not linked: a try now. One already out may have begun as the phone slept, and be stuck.)
    this.drop();
    this.again();
  };

  /** Just shown again: "Reconnecting…" is held back a moment (`downShown`), then said if it's still so. */
  private quietly() {
    this.shownAt = performance.now();
    if (this.quiet) clearTimeout(this.quiet);
    this.quiet = setTimeout(() => {
      this.quiet = null;
      if (this.down) this.host.changed();
    }, WAKE.quietMs);
  }
  private quiet: ReturnType<typeof setTimeout> | null = null;

  /** The browser is back online: a try now, whatever the wait; still linked, a ping says whether it lived. */
  private onOnline = () => {
    if (this.closed) return;
    this.tries = 0;
    if (this.linked) {
      this.pingAt = null;
      return this.heartbeat();
    }
    this.drop();
    this.again();
  };

  /** The browser says it's offline: nothing gets through, so it's dropped now rather than when the browser or the pings notice. */
  private onOffline = () => {
    if (this.closed || !this.linked) return;
    this.drop();
    this.lost();
  };

  /** No more tries. The socket stays open for the server's last word. */
  end() {
    this.closed = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.beat) clearInterval(this.beat);
    this.beat = null;
    if (this.quiet) clearTimeout(this.quiet);
    this.quiet = null;
    this.dropNext();
    document.removeEventListener("visibilitychange", this.onVisibility);
    globalThis.removeEventListener?.("online", this.onOnline);
    globalThis.removeEventListener?.("offline", this.onOffline);
    const leave = this.takenBack;
    this.takenBack = undefined;
    leave?.();
  }

  /** `unheard`: put down with nothing more read from it, so nothing more is said either. */
  dispose(unheard = false) {
    this.end();
    if (unheard) return this.drop();
    try {
      this.ws?.close();
    } catch {
      // Already closed.
    }
  }
}

/** A socket closed, its handlers first (its late close is never read). */
function putDown(ws: WebSocket) {
  ws.onopen = ws.onmessage = ws.onclose = null;
  try {
    ws.close();
  } catch {
    // Already closed.
  }
}

/** Leaves still on their way (`partingWord`), by address: called, it's taken back, and answers how to say it again. */
const partings = new Map<string, () => () => void>();
/** Last words not said yet, each till it's said, taken back or given up. */
const unsaid = new Set<Promise<unknown>>();

/** Something said to a server as you leave, till it's answered: a sign-out waits for it (`partingsSaid`). */
export function saying(word: Promise<unknown>): void {
  const till: Promise<unknown> = word.catch(() => undefined).then(() => unsaid.delete(till));
  unsaid.add(till);
}

/** Once `till` is done: true. At once when the page is hidden or closed, which may be the last thing it does: false. */
export async function whileHere(till: Promise<unknown>): Promise<boolean> {
  let gone!: () => void;
  const left = new Promise<boolean>((done) => (gone = () => done(false)));
  const hidden = () => globalThis.document?.visibilityState === "hidden" && gone();
  hidden();
  globalThis.addEventListener?.("visibilitychange", hidden);
  globalThis.addEventListener?.("pagehide", gone);
  try {
    return await Promise.race([left, till.then(() => true)]);
  } finally {
    globalThis.removeEventListener?.("visibilitychange", hidden);
    globalThis.removeEventListener?.("pagehide", gone);
  }
}

/**
 * Once every last word on its way has been said, or after LEAVING.confirmWaitMs (no way through). `waited`: the words this sign-out has
 * waited for already, not waited for again. False: the page is hidden or closed (`whileHere`).
 */
export async function partingsSaid(waited = new Set<Promise<unknown>>()): Promise<boolean> {
  const words = [...unsaid].filter((w) => !waited.has(w));
  if (!words.length) return true;
  for (const w of words) waited.add(w);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const enough = new Promise<void>((done) => (timer = setTimeout(done, LEAVING.confirmWaitMs)));
  try {
    return await whileHere(Promise.race([Promise.all(words), enough]));
  } finally {
    clearTimeout(timer);
  }
}

/** The match, lobby or party at this socket's address has closed, by the server's word (its status: the same address without the "/ws"). */
async function closedNow(url: string): Promise<boolean> {
  try {
    const res = await fetch(url.replace(/^ws/, "http").replace(/\/ws(\?.*)?$/, ""), { signal: AbortSignal.timeout(5000) });
    return res.status === 404 && ((await res.json()) as { open?: boolean }).open === false;
  } catch {
    return false;
  }
}

/**
 * Resign or Leave pressed with no connection, for a match or party the screen has left: said as soon as there's a way through (`hello`, as
 * the same seat, then `last`), so nobody waits for someone who has gone. After LEAVING.awayMs the server's away rule has done it, and one that
 * has closed has nobody to tell.
 * Back in the same match or party meanwhile (Cancel, then PLAY, can give the same seat again), a Leave is taken back: `MatchLink.connect`.
 * A Resign isn't: you said yes to what it costs, and PLAY goes back into a 1 v 1 still going.
 */
export function partingWord(url: string, hello: object, last: { t: string }): void {
  partings.get(url)?.();
  let settle = () => {};
  saying(new Promise<void>((done) => (settle = done)));
  const link: MatchLink = new MatchLink({
    label: "parting",
    aside: true,
    url: () => url,
    opened: () => link.send(hello),
    message: () => {
      if (link.closed) return;
      link.send(last);
      settle();
      link.end();
      setTimeout(() => link.dispose(), 1000);
    },
    refused: async () => {
      if (!(await closedNow(url)) || link.closed) return false;
      settle();
      link.dispose();
      return true;
    },
    changed: () => undefined,
  });
  link.connect();
  const takeBack = () => {
    partings.delete(url);
    settle();
    link.dispose(true);
    return () => partingWord(url, hello, last);
  };
  if (last.t === "leave") partings.set(url, takeBack);
  setTimeout(() => {
    settle();
    link.dispose();
    if (partings.get(url) === takeBack) partings.delete(url);
  }, LEAVING.awayMs);
}
