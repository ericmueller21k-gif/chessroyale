// The soundtrack's files (docs/areas/soundtrack.md): from a folder of finished songs, <id>.wav each, makes packages/app/public/tracks/<id>.mp3
// (128 kbps, with its title, artist, album, number and cover, as a music app reads them) and <id>.jpg (its cover, from the game's own art),
// and writes each song's length, bytes and CRC-32 into packages/server/src/soundtrack-songs.json. Needs ffmpeg.
//   npx tsx scripts/soundtrack.ts <folder of WAVs> [id ...]      (no ids: every WAV in it that the list names)
// Every song committed again stays in the repo's history for good: run it into the repo only once a song is final (OUT=<folder> to try).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { portraitName, portraitOf, portraitPixels } from "../packages/app/src/characters/portraits.ts";
import { renderFrame, type Character } from "../packages/app/src/characters/sprite.ts";
import { HOUSE_TOWER } from "../packages/app/src/town/houses/tower.ts";
import { wallArt } from "../packages/app/src/town/wall.ts";

const APP = new URL("../packages/app/", import.meta.url).pathname;
const LIST = new URL("../packages/server/src/soundtrack-songs.json", import.meta.url).pathname;
const OUT = process.env.OUT ?? join(APP, "public/tracks");
const [from, ...only] = process.argv.slice(2);
if (!from) throw new Error("Which folder of WAVs?");
mkdirSync(OUT, { recursive: true });
const ffmpeg = (args: string[], input?: Uint8Array) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { input });

/** A cover's ground: two colors, the middle's then the edge's. */
const GROUNDS = [["#3d5a80", "#1b2a41"], ["#7a4a2b", "#33200f"], ["#4a6b4f", "#1d2e22"], ["#6a4c7d", "#2a1c36"], ["#8a3b3b", "#371616"], ["#3f7077", "#173036"], ["#8a6d2f", "#372a10"]];
const SIZE = 640;

type Art = { w: number; h: number; data: Uint8ClampedArray };
const drawn = (c: Character): Art => renderFrame(c, Object.values(c.anims)[0]!.frames[0]!);
/** The part of a picture with anything in it, `most` px high at most, from its foot. */
function trimmed(a: Art, most = 999): Art {
  let [x0, y0, x1, y1] = [a.w, a.h, 0, 0];
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.data[(y * a.w + x) * 4 + 3]) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
  y0 = Math.max(y0, y1 - most);
  const out = { w: x1 - x0, h: y1 - y0, data: new Uint8ClampedArray((x1 - x0) * (y1 - y0) * 4) };
  for (let y = 0; y < out.h; y++) out.data.set(a.data.subarray(((y + y0) * a.w + x0) * 4, ((y + y0) * a.w + x1) * 4), y * out.w * 4);
  return out;
}

function cover(id: string, name: string, n: number, to: string) {
  const [mid, edge] = GROUNDS[n % GROUNDS.length]!;
  const ground = `gradients=s=${SIZE}x${SIZE}:c0=${mid}:c1=${edge}:x0=${SIZE / 2}:y0=${SIZE / 2}:x1=${SIZE}:y1=${SIZE}:type=radial:d=1:r=1`;
  const end = ["-frames:v", "1", "-q:v", "3", to];
  // (Chess Town's is the game's own icon, whole.)
  if (id === "town") return ffmpeg(["-i", join(APP, "public/icons/icon-512.png"), "-vf", `scale=${SIZE}:${SIZE}`, ...end]);
  const portrait = portraitName(id === "hidden-boss-prelude" ? { name: "Hidden Boss", form: "child" } : { name }) ?? "";
  const p = portraitOf(portrait);
  const art =
    id === "tower" ? trimmed(drawn(HOUSE_TOWER), 150)
    : id === "dungeon-holiday" ? trimmed(drawn(wallArt({ w: 4, h: 168, gate: null, depth: 0.5, arches: [{ x: 74, w: 92, h: 112 }], crest: true, dress: "holiday" }).front))
    : p ? trimmed({ w: p.w, h: p.h, data: portraitPixels(portrait)! })
    : null;
  if (!art) throw new Error(`${name}: no drawing for its cover`);
  // (Whole pixels, so the pixel art stays sharp.)
  const k = Math.max(1, Math.floor((SIZE * 0.88) / Math.max(art.w, art.h)));
  ffmpeg(["-f", "lavfi", "-i", ground, "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${art.w}x${art.h}`, "-i", "-", "-filter_complex", `[1]scale=iw*${k}:ih*${k}:flags=neighbor[a];[0][a]overlay=(W-w)/2:(H-h)/2`, ...end], new Uint8Array(art.data.buffer));
}

const songs = JSON.parse(readFileSync(LIST, "utf8")) as { id: string; name: string; n: number; seconds: number; bytes: number; crc: number }[];
for (const s of songs) {
  const wav = join(from, `${s.id}.wav`);
  if (only.length ? !only.includes(s.id) : !existsSync(wav)) continue;
  const [mp3, jpg] = [join(OUT, `${s.id}.mp3`), join(OUT, `${s.id}.jpg`)];
  cover(s.id, s.name, s.n, jpg);
  const tags = { title: s.name, artist: "HunChess", album_artist: "HunChess", album: "HunChess Soundtrack", track: String(s.n) };
  // (ID3 2.3 with the cover as its front cover: the tags every player and phone reads.)
  ffmpeg(["-i", wav, "-i", jpg, "-map", "0:a", "-map", "1:v", "-c:a", "libmp3lame", "-b:a", "128k", "-c:v", "copy", "-id3v2_version", "3", "-write_id3v1", "1", ...Object.entries(tags).flatMap(([k, v]) => ["-metadata", `${k}=${v}`]), "-metadata:s:v", "title=Album cover", "-metadata:s:v", "comment=Cover (front)", "-disposition:v", "attached_pic", mp3]);
  const file = readFileSync(mp3);
  s.seconds = Math.round(Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav]).toString()) * 10) / 10;
  s.bytes = file.length;
  s.crc = crc32(file);
  console.log(`${String(s.n).padStart(2)} ${s.name}: ${s.seconds} s, ${(s.bytes / 1e6).toFixed(2)} MB`);
}
writeFileSync(LIST, `[\n${songs.map((s) => `  ${JSON.stringify(s)}`).join(",\n")}\n]\n`);
