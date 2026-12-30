// Focus mode (Eric, Dec 30; docs/areas/ranked.md): its 1 v 1 screen loads none of what it leaves out, everything that pops up by itself
// waits behind the one gate, and only the moves sound.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const IMPORT = /^(?:import|export)\s+(?!type\b)(?:[^"';]*?\sfrom\s+)?"(\.[^"?]+)"/gm;
const importsOf = (file: string): string[] =>
  /\.tsx?$/.test(file) ? [...readFileSync(join(SRC, file), "utf8").matchAll(IMPORT)].map(([, to]) => relative(SRC, join(SRC, dirname(file), to!))).filter((p) => !p.startsWith("..") && existsSync(join(SRC, p))) : [];
function loadedWith(entry: string): Map<string, string> {
  const by = new Map([[entry, ""]]);
  for (const file of by.keys()) for (const to of importsOf(file)) if (!by.has(to)) by.set(to, file);
  return by;
}
/** Pawns and what they wear, champions and bosses, chat, scoresheets, the finisher, the end page. */
const LEFT_OUT = /^(?:components\/(?:Items|FrontDoor|DuelStage|DuelVote|QuickChat|ChatOptIn|BossCharacter|BoardFinisher|Finisher|EndScreen|CountryFlag)\.tsx|chat-emoji\.tsx|speech\.tsx|duel-finisher\.ts|scoresheets\/DuelEtchings\.tsx|screens\/Duel\.tsx|(?:characters|champion-tab|rides|pets|outfits)\/.*)$/;

describe("Focus mode's 1 v 1 screen", () => {
  it("brings none of what it leaves out: nothing the first load hasn't already", () => {
    const first = loadedWith("main.tsx");
    const mine = [...loadedWith("screens/DuelFocus.tsx")].filter(([file]) => !first.has(file));
    expect(mine.map(([file]) => file)).toContain("screens/duel-game.tsx");
    expect(mine.filter(([file]) => LEFT_OUT.test(file)).map(([file, by]) => `${file}, imported by ${by}`)).toEqual([]);
    // (It knows them when it sees them: the normal screen's.)
    const normal = [...loadedWith("screens/Duel.tsx").keys()].filter((f) => LEFT_OUT.test(f));
    for (const f of ["components/Items.tsx", "components/QuickChat.tsx", "components/BoardFinisher.tsx", "scoresheets/DuelEtchings.tsx", "components/DuelVote.tsx"]) expect(normal).toContain(f);
  });
  it("nor do the files it's drawn with use any of it from the first load", () => {
    for (const file of ["screens/DuelFocus.tsx", "screens/duel-game.tsx", "components/VoteFrame.tsx", "components/StageFrame.tsx", "components/BrainLoadingCard.tsx", "components/FocusSwitch.tsx", "components/DuelRankPill.tsx", "components/PlayerName.tsx"])
      expect(importsOf(file).filter((f) => LEFT_OUT.test(f)), file).toEqual([]);
  });
});

describe("the gate", () => {
  it("everything drawn over every screen is behind it, but for the few that aren't a notice", () => {
    const root = readFileSync(join(SRC, "main.tsx"), "utf8");
    const at = root.indexOf("<Popups>");
    const end = root.indexOf("</Popups>");
    expect(at).toBeGreaterThan(0);
    const names = (s: string) => [...s.matchAll(/<([A-Z]\w+)/g)].map((m) => m[1]!);
    const from = root.lastIndexOf("return (", at);
    const to = root.indexOf("\n  );", end);
    expect(names(root.slice(at + 8, end))).toEqual(["MaintenanceBanner", "GameInProgress", "SignUpPrompt", "ClosedCard", "SaidNote"]);
    // The app itself; the sheet you open yourself; the connection's own message; the search (over once a game is found); and two that
    // close by themselves as a match starts. Anything new here goes inside <Popups>, or says why not.
    const outside = names(root.slice(from, at) + root.slice(end + 9, to)).filter((n) => n !== "ErrorBoundary" && n !== "Popups");
    expect(new Set(outside)).toEqual(new Set(["App", "ReportSheet", "SiteGateNotice", "SearchBar", "WelcomeChestLayer", "TutorialLayer"]));
  });
});

describe("its sounds", () => {
  it("while such a game is played: the moves, a check, your low clock, a draw offered or made, and the game just found; nothing else", async () => {
    vi.resetModules();
    vi.doMock("../src/scoresheets/focus.ts", () => ({ quietGame: () => true }));
    const log: string[] = [];
    vi.stubGlobal("__soundLog", log);
    const { play, playFound } = await import("../src/sound.ts");
    for (const s of ["move", "capture", "castle", "check", "duelLow", "duelOffer", "duelDraw", "xpPing", "questDone", "bannerStart"] as const) play(s);
    playFound();
    expect(log.map((s) => s.split(":")[0])).toEqual(["move", "capture", "castle", "check", "duelLow", "duelOffer", "duelDraw", "bannerStart"]);
    vi.doUnmock("../src/scoresheets/focus.ts");
    vi.unstubAllGlobals();
  });
});

describe("the switch", () => {
  let kept: Map<string, string>;
  beforeEach(() => {
    vi.resetModules();
    kept = new Map();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("off to begin with, kept on the device under the name it always had", async () => {
    const { focusMode, setFocusMode } = await import("../src/scoresheets/focus.ts");
    expect(focusMode()).toBe(false);
    setFocusMode(true);
    expect([focusMode(), kept.get("brc.focusMode")]).toEqual([true, "1"]);
    setFocusMode(false);
    expect(focusMode()).toBe(false);
  });
  it("each game keeps the answer it began with; a change is the next one's", async () => {
    const { focusFor, setFocusMode } = await import("../src/scoresheets/focus.ts");
    const [one, two] = [{}, {}];
    expect(focusFor(one)).toBe(false);
    setFocusMode(true);
    expect([focusFor(one), focusFor(two)]).toEqual([false, true]);
    setFocusMode(false);
    expect(focusFor(two)).toBe(true);
  });
});
