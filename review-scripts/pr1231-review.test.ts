// The review of PR #1231: each test PASSES on the PR's head (633209db) and shows a finding of review.md. A fix makes its test fail.
// Run: copy to packages/server/test/ and `npx vitest run packages/server/test/pr1231-review.test.ts`.
import { describe, expect, it } from "vitest";
import { HIDDEN_ROOM, TOWN_CHAT } from "@chessroyale/core";
import { DOOR_LOCKED, HiddenRooms, NOT_ENOUGH } from "../src/hidden-room.ts";
import { TownChat, tidyMessage } from "../src/town-chat.ts";
import { TownHere } from "../src/town-here.ts";
import { readBeat } from "../src/town-here-api.ts";
import { chatRefusal, nameRefusal, rot13 } from "../src/text-filter.ts";

const MIN = 60_000;
const S = 1000;
const at = (k: number) => ({ c: k % 5, r: 1, hidden: false });

/**
 * Three real challengers and a holder, Eve, who never stays in a request. The three are people: each taps Challenge 3, 5 and 8 seconds
 * after coming in or after "Sorry, not enough players.". `holder` is Eve's script, once a second. An hour of it.
 */
function hold(holder: (h: HiddenRooms, t: number, k: number) => void, knocker = false) {
  const h = new HiddenRooms();
  const t0 = 1_000_000;
  let t = t0;
  h.enter("eve", "Eve", "town", t, at(0));
  const real = ["ann", "bo", "cy"];
  const tapAt: Record<string, number> = {};
  real.forEach((id, n) => {
    h.enter(id, id, "town", t, at(0));
    tapAt[id] = t + [3, 5, 8][n]! * S;
  });
  let fights = 0;
  let notEnough = 0;
  let fifthIn = false;
  const seen = new Set<number>();
  for (let k = 0; t < t0 + 60 * MIN && h.has("eve", "town"); t += S, k++) {
    real.forEach((id, n) => {
      const v = h.look(id, "town", t, at(k));
      if (v.outcome && !seen.has(v.outcome.n)) {
        seen.add(v.outcome.n);
        if (v.outcome.kind === "fight") fights++;
        else if (v.outcome.message === NOT_ENOUGH) {
          notEnough++;
          tapAt[id] = t + [3, 5, 8][n]! * S;
        }
      }
      if (!v.in) h.enter(id, id, "town", t, at(k));
      else if (!v.yours && t >= tapAt[id]!) if (h.challenge(id, "town", t).start) fights++;
    });
    // (A fifth real player tries the door every 10 seconds.)
    if (knocker && k % 10 === 5 && h.enter("di", "Di", "town", t, at(k)).in) fifthIn = true;
    holder(h, t, k);
  }
  return { minutes: Math.round((t - t0) / MIN), eveIn: h.has("eve", "town"), fights, notEnough, fifthIn };
}

describe("M3: one scripted account still holds a place in the Hidden Boss's room", () => {
  it("the PR's own script (looks only) is put out at the cap", () => {
    const r = hold((h, t, k) => void h.look("eve", "town", t, at(k)), true);
    expect(r.eveIn).toBe(false);
    expect(r.minutes).toBe(HIDDEN_ROOM.capSec / 60);
  });

  it("M-1a: leaving and walking straight back in every 4 minutes holds the place for the hour: no fight, the fifth never gets in", () => {
    const r = hold((h, t, k) => {
      h.look("eve", "town", t, at(k));
      if (k > 0 && k % 240 === 0) {
        h.leave("eve", t);
        expect(h.enter("eve", "Eve", "town", t, at(k)).in).toBe(true);
      }
    }, true);
    expect(r).toMatchObject({ minutes: 60, eveIn: true, fights: 0, fifthIn: false });
    expect(r.notEnough).toBeGreaterThanOrEqual(30);
  });

  it("M-1b: a Challenge and a Cancel in the same moment, whenever fewer than three others are in the request, does the same", () => {
    const r = hold((h, t, k) => {
      const v = h.look("eve", "town", t, at(k));
      if (v.count < 3 && !v.yours) {
        expect(h.challenge("eve", "town", t).start).toBeNull();
        h.cancel("eve", t);
      }
    }, true);
    expect(r).toMatchObject({ minutes: 60, eveIn: true, fights: 0, fifthIn: false });
    expect(r.notEnough).toBeGreaterThanOrEqual(30);
  });
});

describe("S-1: one tap on the stairs puts four real players out and locks them out", () => {
  it("four friends stand in the room; someone is turned away once and walks off; five minutes later all four are out for 15 minutes", () => {
    const h = new HiddenRooms();
    let t = 5_000_000;
    const four = ["ann", "bo", "cy", "di"];
    for (const id of four) h.enter(id, id, "town", t, at(0));
    expect(h.enter("eve", "Eve", "town", t + S, at(0)).message).toBe(DOOR_LOCKED); // one request; Eve never comes back
    for (let k = 0; k < HIDDEN_ROOM.capSec + 2; k++, t += S) for (const id of four) h.look(id, "town", t, at(k)); // all four walking about
    expect(four.filter((id) => h.has(id, "town"))).toEqual([]);
    expect(four.map((id) => h.enter(id, id, "town", t, at(1)).message)).toEqual([DOOR_LOCKED, DOOR_LOCKED, DOOR_LOCKED, DOOR_LOCKED]);
    // The room is empty, and its door is still locked to them 14 minutes on.
    expect(h.enter("ann", "ann", "town", t + 14 * MIN, at(1)).message).toBe(DOOR_LOCKED);
    expect(h.enter("eve", "Eve", "town", t + 14 * MIN, at(1)).in).toBe(true);
  });
});

describe("S-3: a battle under 5 minutes silences an account's challenge lines", () => {
  it("after one short battle, no start line goes out for the rest of the day, however long the player waits", () => {
    const chat = new TownChat();
    const ann = { id: "a1", name: "Ann" };
    let t = 1_000_000;
    expect(chat.challenge(ann, "Alfil", { kind: "start", boss: "alfil", battle: "b1" }, t)?.text).toBe("Ann challenged Alfil!");
    // Ann loses in 3 minutes. The server didn't count the battle, so api.ts passes no finish on to the room: nothing here.
    t += 3 * MIN;
    // An hour later she challenges again, and again 12 hours later: no line either time.
    expect(chat.challenge(ann, "Alfil", { kind: "start", boss: "alfil", battle: "b2" }, (t += 60 * MIN))).toBeNull();
    expect(chat.challenge(ann, "Rook Rex", { kind: "start", boss: "rex", battle: "b3" }, (t += 12 * 60 * MIN))).toBeNull();
    expect(chat.challengeOpen(ann.id)).toBe(true);
    expect(TOWN_CHAT.challengeOpenMs).toBe(24 * 60 * MIN);
  });
});

describe("S-4: the Hidden Boss's line has no wait and no account", () => {
  it("`fighting` posts every time, with an empty `from`", () => {
    const chat = new TownChat();
    const lines = Array.from({ length: 50 }, (_, i) => chat.fighting("Ann, Bo, Cy and Di are fighting the Hidden Boss.", 1_000_000 + i));
    expect(lines.every((l) => l.from === "" && l.sys === "challenge")).toBe(true);
    expect(chat.snapshot(1_000_100).lines).toHaveLength(50);
  });
});

describe("S-5: 100 accounts still empty the town for everyone, by beating faster", () => {
  it("60 real players beat every 5 s, 100 scripted ones every 1 s: a real player sees almost none of the others", () => {
    const h = new TownHere();
    const beat = (c: number, r: number) => readBeat({ c, r, idleMs: 0, hidden: false })!;
    const real = Array.from({ length: 60 }, (_, i) => `real${i}`);
    const bots = Array.from({ length: 100 }, (_, i) => `bot${i}`);
    let t = 1_000_000;
    let seen = 0;
    let views = 0;
    for (let s = 0; s < 60; s++, t += 1000) {
      real.forEach((id, i) => i % 5 === s % 5 && h.beat(id, id, "town", beat(20 + (i % 10), 20 + Math.floor(i / 10)), t + i));
      bots.forEach((id, i) => h.beat(id, id, "town", beat(1 + (i % 50), 1 + Math.floor(i / 50)), t + 500 + i));
      if (s >= 10) {
        seen += h.view("town", t + 900, "real0").filter((o) => o.id.startsWith("real")).length;
        views++;
      }
    }
    expect(seen / views).toBe(0); // of 59 other real players
  });
});

describe("S-6: letters the filter reads as nothing (on main too)", () => {
  const word = rot13("shpx"); // a swear word on the list
  const as = (s: string, base: number) => [...s].map((c) => String.fromCodePoint(base + c.charCodeAt(0) - 97)).join("");
  it("negative squared, negative circled and regional-indicator letters pass the chat and a name", () => {
    expect(chatRefusal(tidyMessage(`you ${word}`)!)).not.toBeNull();
    expect(chatRefusal(tidyMessage(as(word, 0x1f130))!)).not.toBeNull(); // squared letters decompose: read
    for (const base of [0x1f150, 0x1f170]) {
      expect(chatRefusal(tidyMessage(`you ${as(word, base)}`)!)).toBeNull();
      expect(nameRefusal(as(word, base))).toBeNull();
    }
    expect(chatRefusal(tidyMessage([...as(word, 0x1f1e6)].join(" "))!)).toBeNull();
    expect(chatRefusal(tidyMessage(`visit ${as("example", 0x1f170)}.${as("com", 0x1f170)}`)!)).toBeNull();
  });
});
