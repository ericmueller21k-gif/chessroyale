import { describe, expect, it } from "vitest";
import { partySub, type PartySlot, type QueueParty } from "../src/screens/Queue.tsx";

const none = () => undefined;
const friend = (name: string, lead = false): PartySlot => ({ kind: "friend", key: name, name, ...(lead ? { lead } : {}) });
const party = (slots: PartySlot[], leading: boolean): QueueParty => ({ slots, leaderName: leading ? "You" : "Gwen", leading, idle: true, live: true, down: false, onInvite: none, onFind: none, onCancel: none, onLeave: none });

describe("the 50 v 50 party's card on a computer: who's in with you", () => {
  it("names the leader first for a member; \"Just you\" only when you lead alone (Dec 24)", () => {
    expect(partySub(party([friend("Gwen", true)], false))).toBe("With Gwen");
    expect(partySub(party([friend("Max"), friend("Gwen", true)], false))).toBe("With Gwen, Max");
    expect(partySub(party([friend("Max")], true))).toBe("With Max");
    expect(partySub(party([], true))).toBe("Just you");
  });
});
