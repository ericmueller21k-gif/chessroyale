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
 * Only an account gets here (index.ts: the gates every request goes through, then 401 to a request with no account).
 * No song is ever read whole into memory: Range, HEAD and lengths come from the list, and a file is sent as it's read.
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

/** `admin`: whether an admin is asking (and not as a player). */
export async function handleSoundtrack(request: Request, path: string, assets: AppFiles, admin: boolean, now: number, songs: readonly Song[] = SONGS as Song[]): Promise<Response> {
  const head = request.method === "HEAD";
  if (request.method !== "GET" && !head) return answer("Not found", 404);
  const mine = admin ? songs : songs.filter((s) => songIsOut(s, now));
  if (path === "/tracks/list.json") {
    const body = { songs: mine.map(({ id, name, n, seconds }) => ({ id, name, n, seconds })), zipBytes: zipBytes(mine) };
    return answer(JSON.stringify(body), 200, { "content-type": "application/json" });
  }
  if (path === "/tracks/all.zip") return zip(mine, assets, request);
  const [, id, kind] = path.match(/^\/tracks\/([a-z-]+)\.(mp3|jpg)$/) ?? [];
  const song = mine.find((s) => s.id === id);
  if (!song) return answer("Not found", 404);
  const headers: Record<string, string> = {
    ...appHeaders([]),
    "content-type": kind === "mp3" ? "audio/mpeg" : "image/jpeg",
    "cache-control": songIsOut(song, now) ? "private, max-age=3600" : "private, no-store",
  };
  if (kind === "jpg") {
    const cover = await fileOf(assets, request, path);
    if (head) await cover?.cancel();
    return cover ? new Response(head ? null : cover, { headers }) : answer("Not found", 404);
  }
  const part = partOf(request.headers.get("range"), song.bytes);
  if (part === "none") return answer("", 416, { "content-range": `bytes */${song.bytes}` });
  const [from, to] = part ?? [0, song.bytes - 1];
  if (part) headers["content-range"] = `bytes ${from}-${to}/${song.bytes}`;
  const init = { status: part ? 206 : 200, headers: { ...headers, "accept-ranges": "bytes", "content-length": String(to - from + 1) } };
  if (head) return new Response(null, init);
  const file = await fileOf(assets, request, path);
  if (!file) return answer("Not found", 404);
  return new Response(to - from + 1 === song.bytes ? file : sent(to - from + 1, (put) => copy(file, put, from, to)), init);
}

/** One of the app's files, as it's read. (A path with no file gets the app's page from the assets, 200: never passed on as a song.) */
async function fileOf(assets: AppFiles, request: Request, path: string): Promise<ReadableStream<Uint8Array> | null> {
  const file = await assets.fetch(new Request(new URL(path, request.url)));
  if (file.ok && file.body && !(file.headers.get("content-type") ?? "").includes("text/html")) return file.body as ReadableStream<Uint8Array>;
  await file.body?.cancel();
  return null;
}

type Put = (bytes: Uint8Array) => Promise<void>;
/** Puts a whole file, handed over as it is: the Worker spends next to nothing on it. */
type Pipe = (file: ReadableStream<Uint8Array>) => Promise<void>;

/** A body of `size` bytes that `write` puts together as it's sent, a piece at a time. A visitor who goes away ends it, and that's no error. */
function sent(size: number, write: (put: Put, pipe: Pipe) => Promise<void>): ReadableStream<Uint8Array> {
  // (Workers sends the length only for a stream made with it: the browser's download bar. Tests run where there's none.)
  const { readable, writable } = typeof FixedLengthStream === "undefined" ? new TransformStream<Uint8Array, Uint8Array>() : new FixedLengthStream(size);
  const put: Put = async (bytes) => {
    const w = writable.getWriter();
    // (It fails when the visitor goes away: caught here, or Workers logs it as an error of ours.)
    w.closed.catch(() => undefined);
    await w.write(bytes);
    w.releaseLock();
  };
  write(put, (file) => file.pipeTo(writable, { preventClose: true }))
    .then(() => writable.close())
    .catch((e) => writable.abort(e).catch(() => undefined));
  return readable;
}

/** Puts a file's bytes `from` to `to` (the last one included), and lets the rest go unread. */
async function copy(file: ReadableStream<Uint8Array>, put: Put, from: number, to: number): Promise<void> {
  const r = file.getReader();
  try {
    for (let at = 0; at <= to; ) {
      const { done, value } = await r.read();
      if (done) return;
      const bytes = value.subarray(Math.max(0, from - at), to + 1 - at);
      if (bytes.length) await put(bytes);
      at += value.length;
    }
  } finally {
    await r.cancel().catch(() => undefined);
  }
}

const answer = (body: string, status: number, headers: Record<string, string> = {}) => new Response(body, { status, headers: { "cache-control": "private, no-store", ...headers } });

/** The first and last byte a Range header asks for; null: the whole file (no Range, or one that's no range, as the standard says); "none": past the end. */
export function partOf(range: string | null, size: number): [number, number] | "none" | null {
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return null;
  if (m[1] && m[2] && Number(m[2]) < Number(m[1])) return null;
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
  const write = async (put: Put, pipe: Pipe) => {
    const text = new TextEncoder();
    const index: Uint8Array[] = [];
    let at = 0;
    for (const s of songs) {
      const name = text.encode(fileName(s));
      for (const bytes of [packed([0x04034b50, 4]), about(s), name]) await put(bytes);
      index.push(packed([0x02014b50, 4], [20, 2]), about(s), packed([0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name);
      const file = await fileOf(assets, request, `/tracks/${s.id}.mp3`);
      if (!file) throw new Error(`no file: ${s.id}`);
      await pipe(file);
      at += 30 + name.length + s.bytes;
    }
    for (const bytes of [...index, packed([0x06054b50, 4], [0, 4], [songs.length, 2], [songs.length, 2], [size - 22 - at, 4], [at, 4], [0, 2])]) await put(bytes);
  };
  return new Response(request.method === "HEAD" ? null : sent(size, write), {
    headers: { "content-type": "application/zip", "content-disposition": 'attachment; filename="HunChess Soundtrack.zip"', "cache-control": "private, no-store", "content-length": String(size) },
  });
}
