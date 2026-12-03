import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, GLOBAL_CHAT, QUICK_CHAT, modeSettings, mulberry32 } from "@chessroyale/core";
import { sanLineToUci, type Opening } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";
import { GlobalChat } from "../src/global-chat.ts";

/** Review probes for PR #1220 (chat report). Each states what the decision note or brief expects. */

const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({
  id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 12,
  expected: Object.fromEntries(Array.from({ length: 13 }, (_, n) => [n, 0.5])),
}));

function lobby(start = Date.now()) {
  let now = start;
  const core = new LobbyCore(newLobbyRecord("TYPED", now), { now: () => now, send: () => undefined }, library, mulberry32(3), {
    ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0,
  });
  const join = (name: string, uid: string) => {
    const r = core.connect(undefined, name, "phone", false, null, {}, uid);
    if (!r.ok) throw new Error(r.message);
    core.chatTyping(r.playerId, { may: true, young: false });
    core.message(r.playerId, { t: "chatPrefs", typed: true } as never);
    return r.playerId;
  };
  const type = (id: string, text: string) => {
    core.message(id, { t: "chat", say: "", text } as never);
    now += GLOBAL_CHAT.gapMs;
  };
  return { core, join, type, get now() { return now; } };
}

describe("PR #1220 review probes", () => {
  it("decision note: 'only those that reached the reporter'. A reporter with typed lines off never received the line, yet it's attached", () => {
    const L = lobby();
    const ann = L.join("Ann", "u-ann");
    const troll = L.join("Troll", "u-troll");
    // Ann turns typed lines off (she reads none of them).
    L.core.message(ann, { t: "chatPrefs", typed: false } as never);
    L.type(troll, "a line Ann never saw");
    expect(L.core.typedLinesFor("u-troll", "u-ann", 0).map((l) => l.text)).toEqual([]);
  });

  it("brief: 'their last 10 lines in the last 30 min'. In a busy lobby the match log (QUICK_CHAT.logSize) drops them within minutes", () => {
    const L = lobby();
    const ann = L.join("Ann", "u-ann");
    const troll = L.join("Troll", "u-troll");
    const others = ["a", "b", "c", "d"].map((x) => L.join(`P${x}`, `u-${x}`));
    const t0 = L.now;
    L.type(troll, "the harassing line");
    for (let i = 0; i < QUICK_CHAT.logSize; i++) L.type(others[i % others.length]!, `chatter ${i}`);
    const minutes = (L.now - t0) / 60_000;
    expect({ minutes, held: L.core.typedLinesFor("u-troll", "u-ann", 0).length }).toEqual({ minutes, held: 1 });
    void ann;
  });

  it("Remove on a case's page takes out any global line by number, whoever said it", () => {
    const chat = new GlobalChat({ ...GLOBAL_CHAT, bots: false, typed: true });
    const now = Date.now();
    const s = (id: string) => ({ id, name: id, rating: null, icon: null, owned: [], typed: true });
    const a = chat.postText(s("u-troll"), "reported line", now);
    const b = chat.postText(s("u-innocent"), "an innocent line", now + 10_000);
    expect(a.ok && b.ok).toBe(true);
    // The case is u-troll's; a stale or mistyped number names u-innocent's line.
    const innocentN = b.ok ? b.line.n : -1;
    expect(chat.remove(innocentN)).toBe(false);
  });
});
