import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CAPTURE_SOUNDS, MOVE_SOUNDS, PIECE_SOUND_KEYS, pieceSoundOption } from "../src/piece-sounds.ts";

/** A device's storage holding `stored` (or none at all: every call throws, as in some private modes). */
function device(stored: Record<string, string> = {}, noStorage = false) {
  const m = new Map(Object.entries(stored));
  const fail = () => {
    throw new Error("no storage");
  };
  vi.stubGlobal(
    "localStorage",
    noStorage ? { getItem: fail, setItem: fail, removeItem: fail } : { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)) },
  );
  return m;
}
/** The module fresh, as a page load reads it. */
const load = async () => {
  vi.resetModules();
  return import("../src/piece-sounds.ts");
};

afterEach(() => vi.unstubAllGlobals());

describe("piece sounds: the picks and where they're kept", () => {
  it("defaults to the classic knocks when nothing is stored", async () => {
    device();
    const ps = await load();
    expect(ps.pieceSound("move")).toMatchObject({ id: "wood", label: "Classic knock", file: "/sounds/move.mp3" });
    expect(ps.pieceSound("capture")).toMatchObject({ id: "wood", label: "Classic double knock", file: "/sounds/capture.mp3" });
    expect(ps.CASTLE_SOUND).toBe("/sounds/castle.mp3");
  });

  it("keeps each pick on the device, separately, and reads it back after a reload", async () => {
    const m = device();
    let ps = await load();
    ps.setPieceSound("move", "classic-deep");
    ps.setPieceSound("capture", "classic-deep-double");
    expect(m.get(PIECE_SOUND_KEYS.move)).toBe("classic-deep");
    expect(m.get(PIECE_SOUND_KEYS.capture)).toBe("classic-deep-double");
    ps = await load();
    expect(ps.pieceSound("move").id).toBe("classic-deep");
    expect(ps.pieceSound("capture").id).toBe("classic-deep-double");
  });

  it("falls back to the default for an unknown or old stored id, and picking one stores the default", async () => {
    const m = device({ [PIECE_SOUND_KEYS.move]: "kazoo", [PIECE_SOUND_KEYS.capture]: "" });
    const ps = await load();
    expect(ps.pieceSound("move").id).toBe(MOVE_SOUNDS[0].id);
    expect(ps.pieceSound("capture").id).toBe(CAPTURE_SOUNDS[0].id);
    expect(ps.setPieceSound("move", "nope").id).toBe("wood");
    expect(m.get(PIECE_SOUND_KEYS.move)).toBe("wood");
    // A capture id isn't a move sound.
    expect(pieceSoundOption("move", "short-wood").id).toBe("wood");
    expect(pieceSoundOption("capture", "classic-light").id).toBe("wood");
  });

  it("a device that picked a sound that's gone (the chips, clicks and thuds) hears the classic default", async () => {
    for (const [move, capture] of [
      ["click", "clack"],
      ["soft", "thud"],
      ["poker-chip", "chips"],
    ]) {
      device({ [PIECE_SOUND_KEYS.move]: move!, [PIECE_SOUND_KEYS.capture]: capture! });
      const ps = await load();
      expect(ps.pieceSound("move").file).toBe("/sounds/move.mp3");
      expect(ps.pieceSound("capture").file).toBe("/sounds/capture.mp3");
    }
  });

  it("a pick of the classics from before Oct 12 (id \"wood\") is the classic again, every pick of ours since is kept, and a removed option reads as the default", async () => {
    device({ [PIECE_SOUND_KEYS.move]: "wood", [PIECE_SOUND_KEYS.capture]: "wood" });
    let ps = await load();
    expect(ps.pieceSound("move").label).toBe("Classic knock");
    expect(ps.pieceSound("capture").label).toBe("Classic double knock");
    // Every option since that is still ours is kept; Kenney's nine (removed Dec 1: every chess sound is ours) read as the default.
    const kept = { move: ["classic-light", "classic-deep", "classic-soft", "wood-tap"], capture: ["classic-light-double", "classic-deep-double", "classic-soft-double", "wood"] };
    for (let i = 0; i < 4; i++) {
      device({ [PIECE_SOUND_KEYS.move]: kept.move[i]!, [PIECE_SOUND_KEYS.capture]: kept.capture[i]! });
      ps = await load();
      expect(ps.pieceSound("move").id).toBe(kept.move[i]);
      expect(ps.pieceSound("capture").id).toBe(kept.capture[i]);
    }
    const gone = { move: ["light-wood", "bright-wood", "ringing-wood", "deep-wood", "light-wood"], capture: ["heavy-wood", "double-knock", "short-wood", "wood-block", "big-wood"] };
    for (let i = 0; i < 5; i++) {
      device({ [PIECE_SOUND_KEYS.move]: gone.move[i]!, [PIECE_SOUND_KEYS.capture]: gone.capture[i]! });
      ps = await load();
      expect(ps.pieceSound("move").file).toBe("/sounds/move.mp3");
      expect(ps.pieceSound("capture").file).toBe("/sounds/capture.mp3");
    }
  });

  it("works without storage: the default, and a pick lasts until the page reloads", async () => {
    device({}, true);
    const ps = await load();
    expect(ps.pieceSound("move").id).toBe("wood");
    const heard: string[] = [];
    ps.onPieceSoundChange(() => heard.push(ps.pieceSound("move").id));
    expect(ps.setPieceSound("move", "classic-deep").id).toBe("classic-deep");
    expect(ps.pieceSound("move").id).toBe("classic-deep");
    expect(heard).toEqual(["classic-deep"]);
  });
});

describe("piece sounds: the options", () => {
  it("in order: the classic default, its three variations, then our Wooden tap: every option is ours (Eric, Dec 1)", () => {
    expect(MOVE_SOUNDS.map((o) => o.label)).toEqual([
      "Classic knock",
      "Classic light",
      "Classic deep",
      "Classic soft",
      "Wooden tap",
    ]);
    expect(CAPTURE_SOUNDS.map((o) => o.label)).toEqual([
      "Classic double knock",
      "Classic light double",
      "Classic deep double",
      "Classic soft double",
    ]);
  });
});

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
/** SOURCES.md's table: each file (relative to public/sounds/) and its row. */
const sourceRows = () => {
  const sources = read("../public/sounds/SOURCES.md");
  const rows = new Map<string, string>();
  for (const row of sources.split("\n").filter((l) => l.startsWith("| `"))) rows.set(row.match(/^\| `([^`]+)`/)![1]!, row);
  return rows;
};

describe("piece sounds: the files", () => {
  const rows = sourceRows();
  for (const [kind, list] of [
    ["move", MOVE_SOUNDS],
    ["capture", CAPTURE_SOUNDS],
  ] as const) {
    it(`${kind}: all wood, unique ids and labels, each file small and credited in SOURCES.md with its source, author and license`, () => {
      expect(list.length).toBe(kind === "move" ? 5 : 4);
      // (Eric, Oct 12: wooden sounds, not chips or clicks; the classics are wooden knocks, ours since Dec 1.)
      for (const o of list) expect(`${o.id} ${o.label}`).toMatch(/wood|knock|classic/i);
      expect(new Set(list.map((o) => o.id)).size).toBe(list.length);
      expect(new Set(list.map((o) => o.label)).size).toBe(list.length);
      for (const o of list) {
        const path = new URL(`../public${o.file}`, import.meta.url);
        expect(existsSync(path), o.file).toBe(true);
        expect(statSync(path).size, o.file).toBeLessThan(8 * 1024);
        const row = rows.get(o.file.replace("/sounds/", ""));
        expect(row, `${o.file} in SOURCES.md`).toBeDefined();
        expect(row, o.file).toContain(`**${o.label}**`);
        expect(row).toMatch(/\| Ours, no third-party rights \|$/);
      }
    });
  }
  it("move and capture labels don't repeat across the two pickers (each ▶ is named by its label)", () => {
    const labels = [...MOVE_SOUNDS, ...CAPTURE_SOUNDS].map((o) => o.label);
    expect(new Set(labels).size).toBe(labels.length);
  });
  it("SOURCES.md lists no file that isn't there, and every sound file in the folders is in it", () => {
    for (const file of rows.keys()) expect(existsSync(new URL(`../public/sounds/${file}`, import.meta.url)), file).toBe(true);
    const dir = new URL("../public/sounds/", import.meta.url);
    const shipped = [
      ...readdirSync(dir).filter((f) => f.endsWith(".mp3")),
      ...readdirSync(new URL("pieces/", dir)).map((f) => `pieces/${f}`),
    ];
    expect(shipped.sort()).toEqual([...rows.keys()].sort());
  });
});

describe("piece sounds: the classics are ours (Eric, Dec 1, 2026: \"Do letter A over B. A is the way to go.\")", () => {
  const rows = sourceRows();
  const classics = [MOVE_SOUNDS[0], CAPTURE_SOUNDS[0]];
  const variations = [...MOVE_SOUNDS, ...CAPTURE_SOUNDS].filter((o) => o.id.startsWith("classic-"));

  it("the classic files and castling's are the ones scripts/make-sounds.py makes, each credited as ours", () => {
    // (Their sizes, as made on Dec 1, 2026: the same as the files they replaced.)
    expect(statSync(new URL("../public/sounds/move.mp3", import.meta.url)).size).toBe(1298);
    expect(statSync(new URL("../public/sounds/capture.mp3", import.meta.url)).size).toBe(3806);
    expect(statSync(new URL("../public/sounds/castle.mp3", import.meta.url)).size).toBe(5060);
    const script = read("../../../scripts/make-sounds.py");
    for (const kind of ["move", "capture", "castle"]) {
      const row = rows.get(`${kind}.mp3`)!;
      expect(row, kind).toContain("`scripts/make-sounds.py`");
      expect(row).toContain("| HunChess, Dec 1, 2026 |");
      expect(row).toMatch(/\| Ours, no third-party rights \|$/);
      expect(script, kind).toContain(`def ${kind}_knock():`);
    }
    for (const o of classics) expect(rows.get(o.file.replace("/sounds/", ""))).toContain("(default)");
  });

  it("three variations of each classic, right after it, each made from ours by our script", () => {
    expect(MOVE_SOUNDS.slice(1, 4).map((o) => o.id)).toEqual(["classic-light", "classic-deep", "classic-soft"]);
    expect(CAPTURE_SOUNDS.slice(1, 4).map((o) => o.id)).toEqual(["classic-light-double", "classic-deep-double", "classic-soft-double"]);
    expect(variations).toHaveLength(6);
    for (const o of variations) {
      const row = rows.get(o.file.replace("/sounds/", ""))!;
      expect(row, o.file).toMatch(/A variation of our classic (double )?knock, made by our script \(`scripts\/piece-sounds\.py`\)/);
      expect(row).toContain(o.file.includes("move") ? "`move.mp3`'s samples" : "`capture.mp3`'s samples");
      expect(row).toMatch(/pitched (up|down) [12] semitones?/);
      expect(row).toMatch(/high shelf/);
      expect(row).toMatch(/decay/);
      expect(row).toMatch(/\| HunChess, Dec 1, 2026 \| Ours, no third-party rights \|$/);
    }
  });

  it("the script that makes the variations has each of them, made from make-sounds.py's samples", () => {
    const script = read("../../../scripts/piece-sounds.py");
    for (const o of variations) expect(script, o.file).toContain(`"${o.file.replace("/sounds/pieces/", "").replace(".mp3", "")}": (`);
    expect(script).toContain('os.path.join(HERE, "make-sounds.py")');
  });

  it("no GPL sound is left: no PyChess file, row, notice, credit or source archive", () => {
    expect([...rows.values()].filter((row) => /GPL/.test(row))).toEqual([]);
    for (const row of rows.values()) expect(row).not.toMatch(/pychess|mov2|capture2|kenney|CC0/i);
    for (const row of rows.values()) expect(row).toMatch(/\| Ours, no third-party rights \|$/);
    expect(existsSync(new URL("../public/sounds/pychess-sounds-source.tar.gz", import.meta.url))).toBe(false);
    expect(read("../public/licenses/third-party.txt")).not.toMatch(/pychess|piece sounds/i);
    const faq = read("../internal/faq-content.ts");
    expect(faq).not.toMatch(/pychess/i);
    expect(faq).toContain("- **Classic piece sounds** and their variations: made by HunChess, in code, from nothing ([how each was made](/sounds/SOURCES.md)).");
    expect(read("../../../LICENSES.md")).toContain("Dec 1, 2026: no PyChess audio is left");
  });
});
