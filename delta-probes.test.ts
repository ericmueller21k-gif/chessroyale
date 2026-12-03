/**
 * Delta review of #1211 (branch claude/chat-names-delta, review.md): the new contact rule's misses and false positives.
 * On the PR's head (40dbbdbe) every test here fails, each where review.md says.
 */
import { describe, expect, it } from "vitest";
import { CHAT_NO_CONTACT, chatRefusal, seatName } from "../src/text-filter.ts";

describe("delta review of #1211", () => {
  it("D-S1: emoticons with an underscore after 'dc' or 'ig' are not a handle", () => {
    for (const t of ["dc T_T", "i dc T_T", "ig T_T", "ig o_o", "ig u_u", "ig x_x", "snap T_T"]) expect(chatRefusal(t), t).toBeNull();
  });
  it("D-S1: a game word run into a number after 'ig' is not a handle", () => {
    for (const t of ["ig game10 was close", "ig top10 player", "ig round12", "ig move20 was bad", "ig elo1500", "ig im2400 here", "ig mate10", "dc move30"]) {
      expect(chatRefusal(t), t).toBeNull();
    }
  });
  it("D-S2: a mark between the app and the handle doesn't hide it", () => {
    for (const t of ["snap - joey_2011", "snap -> joey_2011", "ig→joey_2011", "ig@joey_2011", "ig - joey99", "snap.joey_2011", "joey_2011 on ig"]) {
      expect(chatRefusal(t), t).toBe(CHAT_NO_CONTACT);
    }
  });
  it("D-N2: a seat name cut at 16 keeps its first emoji, as checkName does", () => {
    expect(seatName("Joanna Smith \u{1F469}‍\u{1F4BB}", "Player 3", false)).toBe("Joanna Smith \u{1F469}");
  });
});
