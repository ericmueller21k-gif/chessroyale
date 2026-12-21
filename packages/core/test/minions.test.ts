import { describe, expect, it } from "vitest";
import {
  BOSS_ROSTER,
  adminFirstBosses,
  adminPlayable,
  bossDef,
  bossInText,
  canPick,
  chooseBoss,
  dropBosses,
  dungeonOnly,
  guestBosses,
  hiddenBosses,
  isDungeonBoss,
  isMinion,
  isPlayable,
  menuBosses,
  minions,
  playableBosses,
  tokenBosses,
  towerPool,
  unlockBosses,
} from "../src/index.ts";

/** A dungeon's minions (Eric's brief, Dec 17): on the roster with no powers, met only where a dungeon asks for one by id. */
describe("a dungeon's minions", () => {
  const ids = minions().map((b) => b.id);

  it("are the holiday dungeon's three, each with no powers", () => {
    // (Its boss, Santa, was one while he had no powers, until Dec 18; its mini boss, the Abominable Snowman, until Dec 21: each is a
    // dungeon's own boss now, `dungeon`, below.)
    expect(ids).toEqual(["gingerbread-man", "little-snowman", "little-reindeer"]);
    for (const b of minions()) expect(b.powers, b.id).toBeNull();
    expect(BOSS_ROSTER.filter((b) => b.minion).every(isMinion)).toBe(true);
    expect(isMinion(bossDef("gingerbread"))).toBe(false);
    expect(isMinion(null)).toBe(false);
  });

  it("are in no list a player picks from or a game deals from", () => {
    const lists: Record<string, readonly string[]> = {
      playable: playableBosses().map((b) => b.id),
      menu: menuBosses({ admin: false, raid: false }).map((b) => b.id),
      "an admin's menu": menuBosses({ admin: true, raid: false }).map((b) => b.id),
      "an admin's raid menu": menuBosses({ admin: true, raid: true }).map((b) => b.id),
      hidden: hiddenBosses().map((b) => b.id),
      "admins first": adminFirstBosses().map((b) => b.id),
      unlocks: unlockBosses(BOSS_ROSTER, true, true).map((b) => b.id),
      "the tower's deal": towerPool(undefined, BOSS_ROSTER, { unfinished: true, admin: true }),
      "a guest's": guestBosses(),
      "token drops": dropBosses().map((b) => b.id),
      tokens: tokenBosses().map((b) => b.id),
    };
    for (const [name, list] of Object.entries(lists)) for (const id of ids) expect(list, name).not.toContain(id);
    for (const b of minions()) {
      expect(isPlayable(b), b.id).toBe(false);
      expect(adminPlayable(b), b.id).toBe(false);
      // (A player's link and a lobby's pick go through canPick, whatever the account has unlocked, a test's unfinished bosses included.)
      expect(canPick(b, ids, true, true), b.id).toBe(false);
    }
  });

  it("are never chosen at random, whatever the roll and whoever is avoided", () => {
    for (let i = 0; i <= 200; i++) {
      expect(ids).not.toContain(chooseBoss(i / 200).id);
      expect(ids).not.toContain(chooseBoss(i / 200, "", "gingerbread", BOSS_ROSTER, true, true).id);
    }
    // (A boss that isn't on the roster, or one with no art and no powers: a random playable one, as ever.)
    expect(isPlayable(chooseBoss(0.3, "golem"))).toBe(true);
    expect(isPlayable(chooseBoss(0.3, "nobody"))).toBe(true);
  });

  it("are met when a match asks for one by id, with none of a test's switches", () => {
    for (const id of ids) {
      expect(chooseBoss(0.5, id).id).toBe(id);
      expect(chooseBoss(0.5, id, id).id).toBe(id);
      // (The battle's own lookup of its boss: runner.ts oneBossView.)
      expect(chooseBoss(0, id, null, undefined, true, true).id).toBe(id);
    }
    // (A roster with the minion switched off: it isn't there to meet, and a playable boss comes instead.)
    expect(isPlayable(chooseBoss(0.5, "little-snowman", null, BOSS_ROSTER.filter((b) => b.id !== "little-snowman")))).toBe(true);
  });

  it("a dungeon's own bosses, Santa and the Abominable Snowman, have their powers and are met the same way: by id, never at random", () => {
    expect(BOSS_ROSTER.filter(isDungeonBoss).map((b) => b.id)).toEqual(["abominable-snowman", "santa"]);
    expect(bossDef("abominable-snowman")!.powers).toEqual({ passive: "snowball", ultimate: "avalanche" });
    for (const id of ["abominable-snowman", "santa"]) {
      const b = bossDef(id)!;
      expect(isDungeonBoss(b) && dungeonOnly(b) && !isMinion(b) && !isPlayable(b), id).toBe(true);
      for (let i = 0; i <= 200; i++) expect(chooseBoss(i / 200).id).not.toBe(id);
      expect(chooseBoss(0.5, id)).toBe(b);
    }
    // (The Snowman is never picked, whatever the account has unlocked.)
    expect(canPick(bossDef("abominable-snowman"), ["abominable-snowman"], true, true)).toBe(false);
    const santa = bossDef("santa")!;
    expect(santa.powers).toEqual({ passive: "naughtynice", ultimate: "sleighride" });
    expect(isDungeonBoss(santa) && dungeonOnly(santa) && !isMinion(santa)).toBe(true);
    expect(minions().every((b) => dungeonOnly(b) && !isDungeonBoss(b))).toBe(true);
    expect(isDungeonBoss(bossDef("gingerbread")) || dungeonOnly(bossDef("gingerbread")) || dungeonOnly(null)).toBe(false);
    expect(isPlayable(santa)).toBe(false);
    // Santa once his dungeon match is won (Dec 21, `unlock` "dungeon"): a card on the Boss Battle picker, picked only by an account whose
    // unlocks name him (the server's `boss_unlocks`), an admin's too.
    expect(santa.unlock).toBe("dungeon");
    expect(unlockBosses().map((b) => b.id)).toContain("santa");
    expect(canPick(santa, ["santa"])).toBe(true);
    expect(canPick(santa, [])).toBe(false);
    expect(canPick(santa, ["stranger"], true, true)).toBe(false);
    const lists: readonly string[][] = [
      playableBosses().map((b) => b.id),
      menuBosses({ admin: true, raid: false }).map((b) => b.id),
      menuBosses({ admin: true, raid: true }).map((b) => b.id),
      hiddenBosses().map((b) => b.id),
      adminFirstBosses().map((b) => b.id),
      towerPool(undefined, BOSS_ROSTER, { unfinished: true, admin: true }),
      guestBosses(),
      dropBosses().map((b) => b.id),
      tokenBosses().map((b) => b.id),
    ];
    for (const list of lists) for (const id of ["abominable-snowman", "santa"]) expect(list).not.toContain(id);
    expect(unlockBosses(BOSS_ROSTER, true, true).map((b) => b.id)).not.toContain("abominable-snowman");
    for (let i = 0; i <= 200; i++) expect(chooseBoss(i / 200).id).not.toBe("santa");
    expect(chooseBoss(0.5, "santa")).toBe(santa);
    expect(chooseBoss(0.5, "santa", "santa")).toBe(santa);
    expect(isPlayable(chooseBoss(0.5, "santa", null, BOSS_ROSTER.filter((b) => b.id !== "santa")))).toBe(true);
  });

  it("take \"the\" in a sentence", () => {
    expect(bossInText("Gingerbread Man")).toBe("the Gingerbread Man");
    expect(bossInText("Little Reindeer", true)).toBe("The Little Reindeer");
    // (Santa is a name: no "the".)
    expect(bossInText("Santa")).toBe("Santa");
  });
});
