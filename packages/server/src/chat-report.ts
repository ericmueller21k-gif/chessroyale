import { FAIRPLAY } from "@chessroyale/core";

/**
 * A chat report's lines (Eric, Dec 3: "add a report button there with chat as an option"): the profile sheet's
 * FAIRPLAY.reports.typedReason. The server attaches the reported player's typed lines it still holds in memory, in the rooms the
 * reporter reads: the global chat, the town square's, and the match the profile was opened in (a lobby's or a 1 v 1's, by its code;
 * only lines that went to the reporter's channel there: everyone's, or the reporter's team's). Never words from the request. Each
 * room holds them apart from its chat log (typed-chat.ts holdTyped: roomHold lines in a match's room, the global chat's whole window),
 * so other players' lines don't push them out. At most FAIRPLAY.reports.typedLines, the match's own first, none older than typedWindowMs, kept with the report (D1
 * `reports.lines`, JSON HeldReport) for a moderator until CHAT_MOD.keepDecisionsDays after the report (chat-mod.ts pruneChatMod).
 * None held: an empty list; a room that couldn't be read is named in `unread`. No chat line is ever written anywhere for this: the
 * rooms hold them.
 * docs/decisions/2026-12-03-chat-report.md, docs/decisions/2026-12-03-chat-report-review.md.
 */

export type Where = "global" | "town" | "match";
const WHERE: readonly Where[] = ["global", "town", "match"];

/** One line a chat report keeps: what was said, when, and where. `n`: a global chat line's number (the review page's Remove). */
export interface HeldLine {
  text: string;
  at: number;
  where: Where;
  n?: number;
}

/** A chat report's lines as stored (`reports.lines`): what the server held, and the rooms it couldn't read when the report was made. */
export interface HeldReport {
  lines: HeldLine[];
  unread?: Where[];
  /** When the rooms were last read for it (the delta review of #1220, Must 1: a repeat reads them at most once a FAIRPLAY.reports.rereadMs). */
  readAt?: number;
}

/** A typed line as a match room hands it over. */
export type RoomLine = { at: number; text: string };

/** The live hub's side of it (live-hub.ts reportLines). */
export interface ReportHub {
  reportLines(target: string, since: number, rooms?: { global?: string | null; town?: string | null }): Promise<{ global: { n: number; at: number; text: string }[]; town: RoomLine[] }>;
}

/** A Durable Object namespace whose rooms can hand over a report's lines (the lobbies, the 1 v 1 games). */
interface Rooms {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): { reportLines(target: string, reporter: string, since: number): Promise<RoomLine[]> };
}
/** The Worker's bindings a report reads a match's lines through (optional: a test or a server without them reads none). */
export interface ChatReportEnv {
  LOBBIES?: Rooms;
  DUELS?: Rooms;
}

/**
 * A match's lines by its code: a lobby's (Crowd, a private lobby, a raid) or a 1 v 1's. The code alone doesn't say which, so both are
 * asked (a report is rare; a room that isn't there answers nothing). Rejects when a room failed and the other had none: the match
 * couldn't be read.
 */
export const matchLinesFrom =
  (env: ChatReportEnv) =>
  async (code: string, target: string, reporter: string, since: number): Promise<RoomLine[]> => {
    const ask = (ns: Rooms | undefined) => (ns ? ns.get(ns.idFromName(code)).reportLines(target, reporter, since) : Promise.resolve([]));
    const got = await Promise.allSettled([ask(env.LOBBIES), ask(env.DUELS)]);
    const lines = got.flatMap((g) => (g.status === "fulfilled" ? g.value : []));
    if (!lines.length && got.some((g) => g.status === "rejected")) throw new Error("the match's room didn't answer");
    return lines;
  };

export interface ReportSources {
  hub?: ReportHub | null;
  /** The test switches' rooms (an e2e's own global chat and town room), else the real ones. */
  rooms?: { global?: string | null; town?: string | null };
  match?: (code: string, target: string, reporter: string, since: number) => Promise<RoomLine[]>;
}

/**
 * The reported player's typed lines the server holds now (`match`: the code of the match the report was made in, already checked),
 * oldest first: the newest FAIRPLAY.reports.typedLines from the last typedWindowMs, the match's own first and the newest from the other
 * rooms filling what's left (the review's S4). A room that can't be read adds nothing and is named in `unread` (S5).
 */
export async function heldLines(src: ReportSources, target: string, reporter: string, match: string | null, now: number): Promise<HeldReport> {
  const r = FAIRPLAY.reports;
  const since = now - r.typedWindowMs;
  const [hub, inMatch] = await Promise.all([
    src.hub ? src.hub.reportLines(target, since, src.rooms).catch(() => null) : null,
    !match ? [] : src.match ? src.match(match, target, reporter, since).catch(() => null) : null,
  ]);
  const fresh = (l: HeldLine) => typeof l.text === "string" && Number.isFinite(l.at) && l.at >= since && l.at <= now;
  const newest = (ls: HeldLine[], k: number) => (k > 0 ? ls.filter(fresh).sort((a, b) => a.at - b.at).slice(-k) : []);
  const own = newest((inMatch ?? []).map((l): HeldLine => ({ text: l.text, at: l.at, where: "match" })), r.typedLines);
  const rest = newest(
    [
      ...(hub?.global ?? []).map((l): HeldLine => ({ text: l.text, at: l.at, where: "global", n: l.n })),
      ...(hub?.town ?? []).map((l): HeldLine => ({ text: l.text, at: l.at, where: "town" })),
    ],
    r.typedLines - own.length,
  );
  const unread: Where[] = [...(hub ? [] : (["global", "town"] as const)), ...(inMatch ? [] : (["match"] as const))];
  const lines = [...own, ...rest].sort((a, b) => a.at - b.at).map((l) => ({ ...l, text: l.text.slice(0, 400) }));
  return { lines, ...(unread.length ? { unread } : {}) };
}

/** What `reports.lines` stores: only the fields a moderator reads. */
export function storedHeld(h: HeldReport): string {
  const lines = h.lines.map((l) => ({ text: l.text, at: l.at, where: l.where, ...(l.n !== undefined ? { n: l.n } : {}) }));
  return JSON.stringify({ lines, ...(h.unread?.length ? { unread: h.unread } : {}), ...(h.readAt !== undefined ? { readAt: h.readAt } : {}) });
}

/**
 * A second chat report about the same player (the review's N3): the lines held now join those kept, each once, oldest first, the newest
 * FAIRPLAY.reports.typedKeep. A room either read couldn't read stays named.
 */
export function mergeHeld(kept: HeldReport | null, now: HeldReport): HeldReport {
  const key = (l: HeldLine) => `${l.where} ${l.at} ${l.n ?? ""} ${l.text}`;
  const all = new Map([...(kept?.lines ?? []), ...now.lines].map((l) => [key(l), l]));
  const lines = [...all.values()].sort((a, b) => a.at - b.at).slice(-FAIRPLAY.reports.typedKeep);
  const unread = WHERE.filter((w) => kept?.unread?.includes(w) || now.unread?.includes(w));
  return { lines, ...(unread.length ? { unread } : {}) };
}

/** A report's kept lines as stored (`reports.lines`), or null for a report that carries none (any other reason, or its words deleted). */
export function parseHeld(raw: string | null | undefined): HeldReport | null {
  if (typeof raw !== "string") return null;
  try {
    const o = JSON.parse(raw) as { lines?: unknown; unread?: unknown; readAt?: unknown } | null;
    if (!o || typeof o !== "object" || !Array.isArray(o.lines)) return null;
    const lines = o.lines.filter((l): l is HeldLine => !!l && typeof l === "object" && typeof (l as HeldLine).text === "string" && typeof (l as HeldLine).at === "number");
    const unread = Array.isArray(o.unread) ? WHERE.filter((w) => (o.unread as unknown[]).includes(w)) : [];
    return { lines, ...(unread.length ? { unread } : {}), ...(typeof o.readAt === "number" ? { readAt: o.readAt } : {}) };
  } catch {
    return null;
  }
}
