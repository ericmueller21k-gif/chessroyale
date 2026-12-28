import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { musicUrl, townFiles, type MusicThemes } from "../src/music.ts";

// Santa's fight music (Eric, Dec 18, to the music helper: "this one's good to go, but it's for Santa, who's the boss in this dungeon"):
// one loop keyed by his roster id, so his battle plays it with no code of its own (music.ts reads themes.json). This checks the entry
// against the file itself: a theme whose file is shorter than its entry says would loop into silence.

const dir = new URL("../public/music/", import.meta.url);
const themes = JSON.parse(readFileSync(new URL("themes.json", dir), "utf8")) as { pad: number; themes: Record<string, { boss: string; intro: string | null; loop: string; introSeconds: number; loopSeconds: number }> };

/** An MP3's first audio frame's header, past any ID3v2 tag: its bitrate (kbps), sample rate (Hz) and channel count (MPEG-1 Layer III). */
function mp3Header(bytes: Uint8Array) {
  let at = 0;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) at = 10 + ((bytes[6]! & 0x7f) << 21) + ((bytes[7]! & 0x7f) << 14) + ((bytes[8]! & 0x7f) << 7) + (bytes[9]! & 0x7f);
  while (at < bytes.length - 4 && !(bytes[at] === 0xff && (bytes[at + 1]! & 0xfe) === 0xfa)) at++;
  const kbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][bytes[at + 2]! >> 4]!;
  const hz = [44100, 48000, 32000][(bytes[at + 2]! >> 2) & 3]!;
  const channels = bytes[at + 3]! >> 6 === 3 ? 1 : 2;
  return { at, kbps, hz, channels };
}

describe("Santa's fight music", () => {
  const santa = themes.themes.santa!;

  it("is one loop with no intro, keyed by his roster id, with the pad every theme has", () => {
    expect(santa).toMatchObject({ boss: "Santa", intro: null, loop: "santa-loop", introSeconds: 0, loopSeconds: 170.1 });
    expect(themes.pad).toBe(0.5);
  });

  it("its file is the game's kind (stereo, 48 kHz, a constant 128 kbps) and as long as its entry says: the pad, the loop, the pad", () => {
    const bytes = new Uint8Array(readFileSync(new URL(`${santa.loop}.mp3`, dir)));
    const h = mp3Header(bytes);
    expect({ kbps: h.kbps, hz: h.hz, channels: h.channels }).toEqual({ kbps: 128, hz: 48000, channels: 2 });
    // (At a constant 128 kbps a second is 16,000 bytes. The file holds a frame or two more than its music: the encoder's own.)
    const seconds = (bytes.length - h.at) / 16000;
    const want = themes.pad + santa.loopSeconds + themes.pad;
    expect(seconds).toBeGreaterThanOrEqual(want);
    expect(seconds).toBeLessThan(want + 0.2);
  });
});

// Bramble's theme (Eric, Dec 28: "add it as bramble's theme"), the same way: keyed by his roster id, its file as long as its entry says.
describe("Bramble's fight music", () => {
  const bramble = themes.themes.bramble!;

  it("is one loop with no intro, its file the game's kind and as long as its entry says", () => {
    expect(bramble).toMatchObject({ boss: "Bramble", intro: null, loop: "bramble-loop", introSeconds: 0, loopSeconds: 162 });
    const bytes = new Uint8Array(readFileSync(new URL(`${bramble.loop}.mp3`, dir)));
    const h = mp3Header(bytes);
    expect({ kbps: h.kbps, hz: h.hz, channels: h.channels }).toEqual({ kbps: 128, hz: 48000, channels: 2 });
    const seconds = (bytes.length - h.at) / 16000;
    const want = themes.pad + bramble.loopSeconds + themes.pad;
    expect(seconds).toBeGreaterThanOrEqual(want);
    expect(seconds).toBeLessThan(want + 0.2);
  });
});

describe("a boss's theme on a device that hasn't met him", () => {
  it("is never fetched by the town: his battle, his door or his challenge brings it (Bramble's 2.6 MB while he's the admins' alone)", () => {
    const town = townFiles(themes as unknown as MusicThemes);
    const bosses = Object.values(themes.themes as Record<string, { intro: string | null; loop: string }>).flatMap((t) => [t.intro, t.loop].filter(Boolean).map((f) => musicUrl(f!)));
    expect(bosses).toContain("/music/bramble-loop.mp3");
    expect(town.length).toBeGreaterThan(0);
    expect(town.filter((f) => bosses.includes(f))).toEqual([]);
  });
});
