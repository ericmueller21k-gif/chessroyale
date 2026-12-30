import { BOSS_ADMIN_FIRST, HOLIDAY_DUNGEON } from "@chessroyale/core";
import { type AppFiles, appHeaders } from "./security-headers.ts";
import SONGS from "./soundtrack-songs.json" with { type: "json" };

/**
 * The soundtrack (/soundtrack; Eric, Dec 30; docs/areas/soundtrack.md): every song as a whole track, in the app's files under /tracks/.
 * Cloudflare hands every /tracks/ request to the Worker first (wrangler.jsonc, run_worker_first), so a song a player hasn't met yet has
 * no name in the list, no file, no cover and no place in the zip but for an admin; to anyone else its address answers as one that was
 * never there.
 *   GET /tracks/list.json     the songs this visitor may have, in order, and the zip's size
 *   GET /tracks/<id>.mp3      a song (a Range gets its part: an iPhone plays nothing without it), and <id>.jpg its cover
 *   GET /tracks/all.zip       those songs in one file, stored as they are and sent as they're read
 * `?as=player` on any of them: an admin gets a player's answer (the app's "See the game as a player").
 * No sign-in is needed. The database is read only for a visitor with a session, and never for a song everyone may have.
 */
export interface Song {
  /** Its file's name, and its boss's id where it's a boss's. */
  id: string;
  name: string;
  /** Its number on the album: its MP3's own tag, and its file's name in the zip. */
  n: number;
  seconds: number;
  /** Its MP3's length and CRC-32 (scripts/soundtrack.ts), which a zip says before the song itself. */
  bytes: number;
  crc: number;
  /** Who may have it: everyone (none), admins until the Holiday Dungeon first opens, or admins only. */
  only?: "dungeon" | "admins";
}

/** Whether everyone may have a song now. */
export function songIsOut(s: Pick<Song, "id" | "only">, now: number, dungeon: { readonly from: string } = HOLIDAY_DUNGEON, adminFirst: readonly string[] = BOSS_ADMIN_FIRST): boolean {
  if (s.only === "admins" || adminFirst.includes(s.id)) return false;
  // (The dungeon's days are dates in Central time, as its gate reads them. Its songs stay once it has closed.)
  if (s.only === "dungeon") return !!dungeon.from && new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(now) >= dungeon.from;
  return true;
}

/** `admin`: whether an admin is asking (asked only where the answer depends on it). */
export async function handleSoundtrack(request: Request, path: string, assets: AppFiles, admin: () => Promise<boolean>, now: number, songs: readonly Song[] = SONGS as Song[]): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return answer("Not found", 404);
  const mine = async () => ((await admin()) ? songs : songs.filter((s) => songIsOut(s, now)));
  if (path === "/tracks/list.json") {
    const list = await mine();
    const body = { songs: list.map(({ id, name, n, seconds }) => ({ id, name, n, seconds })), zipBytes: zipBytes(list) };
    return answer(JSON.stringify(body), 200, { "content-type": "application/json" });
  }
  if (path === "/tracks/all.zip") return zip(await mine(), assets, request);
  const [, id, kind] = path.match(/^\/tracks\/([a-z-]+)\.(mp3|jpg)$/) ?? [];
  const song = songs.find((s) => s.id === id);
  const out = !!song && songIsOut(song, now);
  if (!song || !(out || (await admin()))) return answer("Not found", 404);
  const file = await assets.fetch(new Request(new URL(path, request.url)));
  // (A path with no file gets the app's page from the assets, 200: never passed on as a song.)
  if (!file.ok || (file.headers.get("content-type") ?? "").includes("text/html")) return answer("Not found", 404);
  const all = await file.arrayBuffer();
  const headers = {
    ...appHeaders([]),
    "content-type": kind === "mp3" ? "audio/mpeg" : "image/jpeg",
    "cache-control": out ? "public, max-age=3600" : "private, no-store",
    "accept-ranges": "bytes",
  };
  const part = kind === "mp3" ? partOf(request.headers.get("range"), all.byteLength) : null;
  if (part === "none") return answer("", 416, { "content-range": `bytes */${all.byteLength}` });
  const [from, to] = part ?? [0, all.byteLength - 1];
  if (part) Object.assign(headers, { "content-range": `bytes ${from}-${to}/${all.byteLength}` });
  return new Response(request.method === "HEAD" ? null : all.slice(from, to + 1), { status: part ? 206 : 200, headers: { ...headers, "content-length": String(to - from + 1) } });
}

const answer = (body: string, status: number, headers: Record<string, string> = {}) => new Response(body, { status, headers: { "cache-control": "private, no-store", ...headers } });

/** The first and last byte a Range header asks for; null: the whole file (no Range, or one we don't read); "none": past the end. */
export function partOf(range: string | null, size: number): [number, number] | "none" | null {
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return null;
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const to = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  return from < size && from <= to ? [from, to] : "none";
}

// ---------------- The zip: each song stored as it is, its length and CRC known ahead, so nothing is held in memory ----------------

const fileName = (s: Song) => `${String(s.n).padStart(2, "0")} ${s.name}.mp3`;
const zipBytes = (songs: readonly Song[]) => songs.reduce((sum, s) => sum + 76 + 2 * fileName(s).length + s.bytes, 22);
/** Numbers as a zip writes them: [value, bytes], low byte first. */
const packed = (...fields: [number, number][]) => Uint8Array.from(fields.flatMap(([v, n]) => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** i) % 256)));
/** Every file's date in it, Jan 1, 2027 (a zip must have one). */
const DATE = (47 << 9) | (1 << 5) | 1;
/** What a song's two headers share: version, flags, stored, time, date, CRC, length twice, its name's length, no extra. */
const about = (s: Song) => packed([20, 2], [0, 2], [0, 2], [0, 2], [DATE, 2], [s.crc, 4], [s.bytes, 4], [s.bytes, 4], [fileName(s).length, 2], [0, 2]);

function zip(songs: readonly Song[], assets: AppFiles, request: Request): Response {
  const size = zipBytes(songs);
  // (Workers sends the length only for a stream made with it: the browser's download bar. Tests run where there's none.)
  const { readable, writable } = typeof FixedLengthStream === "undefined" ? new TransformStream<Uint8Array, Uint8Array>() : new FixedLengthStream(size);
  const send = async () => {
    const text = new TextEncoder();
    const put = async (...parts: Uint8Array[]) => {
      const w = writable.getWriter();
      for (const p of parts) await w.write(p);
      w.releaseLock();
    };
    const index: Uint8Array[] = [];
    let at = 0;
    for (const s of songs) {
      const name = text.encode(fileName(s));
      await put(packed([0x04034b50, 4]), about(s), name);
      index.push(packed([0x02014b50, 4], [20, 2]), about(s), packed([0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name);
      const file = await assets.fetch(new Request(new URL(`/tracks/${s.id}.mp3`, request.url)));
      await file.body!.pipeTo(writable, { preventClose: true });
      at += 30 + name.length + s.bytes;
    }
    await put(...index, packed([0x06054b50, 4], [0, 4], [songs.length, 2], [songs.length, 2], [size - 22 - at, 4], [at, 4], [0, 2]));
    await writable.close();
  };
  if (request.method !== "HEAD") send().catch((e) => writable.abort(e).catch(() => undefined));
  return new Response(request.method === "HEAD" ? null : readable, {
    headers: { "content-type": "application/zip", "content-disposition": 'attachment; filename="HunChess Soundtrack.zip"', "cache-control": "private, no-store", "content-length": String(size) },
  });
}
