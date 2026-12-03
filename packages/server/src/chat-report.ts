import { FAIRPLAY } from "@chessroyale/core";

/**
 * A chat report's lines (Eric, Dec 3: "add a report button there with chat as an option"): the profile sheet's
 * FAIRPLAY.reports.typedReason. The server attaches the reported player's typed lines it still holds in memory, in the rooms the
 * reporter reads: the global chat, the town square's, and the match the profile was opened in (a lobby's or a 1 v 1's, by its code;
 * only lines that reached the reporter's channel there). Never words from the request. At most FAIRPLAY.reports.typedLines, none
 * older than typedWindowMs, kept with the report (D1 `reports.lines`, JSON) for a moderator; none held: an empty list. No chat line
 * is ever written anywhere for this: the rooms already hold them. docs/decisions/2026-12-03-chat-report.md.
 */

/** One line a chat report keeps: what was said, when, and where. `n`: a global chat line's number (the review page's Remove). */
export interface HeldLine {
  text: string;
  at: number;
  where: "global" | "town" | "match";
  n?: number;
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
 * asked (a report is rare; a room that isn't there answers nothing).
 */
export const matchLinesFrom =
  (env: ChatReportEnv) =>
  async (code: string, target: string, reporter: string, since: number): Promise<RoomLine[]> => {
    const ask = (ns: Rooms | undefined) => (ns ? ns.get(ns.idFromName(code)).reportLines(target, reporter, since).catch(() => []) : Promise.resolve([]));
    return (await Promise.all([ask(env.LOBBIES), ask(env.DUELS)])).flat();
  };

export interface ReportSources {
  hub?: ReportHub | null;
  /** The test switches' rooms (an e2e's own global chat and town room), else the real ones. */
  rooms?: { global?: string | null; town?: string | null };
  match?: (code: string, target: string, reporter: string, since: number) => Promise<RoomLine[]>;
}

/**
 * The reported player's typed lines the server holds now (`match`: the code of the match the report was made in, already checked),
 * oldest first: the newest FAIRPLAY.reports.typedLines from the last typedWindowMs. A room that can't be read adds nothing.
 */
export async function heldLines(src: ReportSources, target: string, reporter: string, match: string | null, now: number): Promise<HeldLine[]> {
  const r = FAIRPLAY.reports;
  const since = now - r.typedWindowMs;
  const [hub, inMatch] = await Promise.all([
    src.hub ? src.hub.reportLines(target, since, src.rooms).catch(() => null) : null,
    match && src.match ? src.match(match, target, reporter, since).catch(() => []) : [],
  ]);
  const lines: HeldLine[] = [
    ...(hub?.global ?? []).map((l): HeldLine => ({ text: l.text, at: l.at, where: "global", n: l.n })),
    ...(hub?.town ?? []).map((l): HeldLine => ({ text: l.text, at: l.at, where: "town" })),
    ...inMatch.map((l): HeldLine => ({ text: l.text, at: l.at, where: "match" })),
  ];
  return lines
    .filter((l) => typeof l.text === "string" && Number.isFinite(l.at) && l.at >= since)
    .sort((a, b) => a.at - b.at)
    .slice(-r.typedLines)
    .map((l) => ({ ...l, text: l.text.slice(0, 400) }));
}

/** A report's kept lines as stored (`reports.lines`), or null for a report that carries none (any other reason). */
export function parseHeld(raw: string | null | undefined): HeldLine[] | null {
  if (typeof raw !== "string") return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.filter((l): l is HeldLine => !!l && typeof l === "object" && typeof (l as HeldLine).text === "string" && typeof (l as HeldLine).at === "number") : null;
  } catch {
    return null;
  }
}
