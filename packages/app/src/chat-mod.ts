import { clockLocale, t } from "./i18n/index.ts";
import type { ChatBlock } from "@chessroyale/chess";
import { account, onAccountChange } from "./account.ts";

/**
 * Chat moderation, the app's side (the server's is server/src/chat-mod.ts; docs/areas/chat.md):
 *   - mutes: the players you muted, by account, on this device, for every chat (the global chat, lobbies, matches),
 *     until you unmute them. A player without an account (a bot) is muted for one match instead (chat.ts);
 *   - your own chat ban, from your profile or from what a chat's server said since. While it lasts, the chat panels
 *     show why instead of their buttons (and read your profile again, so a lifted ban goes: account.ts).
 */

const MUTE_KEY = "brc.muted";
/** The global chat's own list, from before mutes covered every chat (read once, then folded in). */
const OLD_KEY = "brc.globalChatMuted";
const MUTE_MAX = 300;

const read = (key: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

/** The players muted on this device (account ids), in the order they were muted. */
export class Mutes {
  private list: string[] | null = null;
  private listeners = new Set<() => void>();

  private get ids(): string[] {
    if (!this.list) {
      const old = read(OLD_KEY);
      this.list = [...new Set([...read(MUTE_KEY), ...old])].slice(-MUTE_MAX);
      if (old.length) {
        this.save();
        try {
          localStorage.removeItem(OLD_KEY);
        } catch {
          // (Read again next time.)
        }
      }
    }
    return this.list;
  }

  has(uid: string | undefined | null): boolean {
    return !!uid && this.ids.includes(uid);
  }

  set(uid: string, on: boolean) {
    const rest = this.ids.filter((x) => x !== uid);
    this.list = on ? [...rest, uid].slice(-MUTE_MAX) : rest;
    this.save();
    this.listeners.forEach((l) => l());
  }

  get count(): number {
    return this.ids.length;
  }

  clear() {
    this.list = [];
    this.save();
    this.listeners.forEach((l) => l());
  }

  on(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Forgets what it read (tests, and another tab's change on the next read). */
  reload() {
    this.list = null;
  }

  private save() {
    try {
      if (this.list?.length) localStorage.setItem(MUTE_KEY, JSON.stringify(this.list));
      else localStorage.removeItem(MUTE_KEY);
    } catch {
      // Kept for this visit only.
    }
  }
}

/** The one list of muted players on this device. */
export const mutes = new Mutes();

/** Your chat ban as a chat's server last said it (undefined: nothing since your profile came). */
let said: ChatBlock | null | undefined;
onAccountChange(() => void (said = undefined));

/** A chat's server said your chat is banned (or, null, that a line went). */
export function setChatBlock(block: ChatBlock | null) {
  said = block;
}

/** Your chat ban right now, if any. */
export function chatBlockNow(now = Date.now()): ChatBlock | null {
  const b = said !== undefined ? said : (account().profile?.chatMod?.block ?? null);
  return b && (b.until === null || b.until > now) ? b : null;
}

const day = (t: number) => new Date(t).toLocaleString(clockLocale(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** What the chat panels say while your chat is banned. */
export function chatBlockText(b: ChatBlock): string {
  return b.until ? t("chat.bannedUntil", { date: day(b.until) }) : t("chat.banned");
}
