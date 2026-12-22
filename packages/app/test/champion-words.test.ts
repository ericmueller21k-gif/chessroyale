import { afterEach, describe, expect, it } from "vitest";
import { bossDef, towerItem } from "@chessroyale/core";
import { TheChampion, championText, championWords, setChampion, theChampion } from "../src/champion-on.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionVoice } from "../src/characters/champion-voices.ts";
import { powersLine } from "../src/power-words.ts";
import { SEAL_BUY_ITEM, sealHint } from "../src/town/seal-lines.ts";
import { TWO_BOARD_LINES } from "../src/two-boards-lines.ts";

const NINJA = { ...CHAMPION_VOICES.ninja };
afterEach(() => {
  Object.assign(CHAMPION_VOICES.ninja, NINJA);
  setChampion(DEFAULT_CHAMPION);
});

/** The game's texts about the champion in play, each asked for now. */
const said = () => [
  `tap to summon ${championWords().him}`,
  TWO_BOARD_LINES.pickMove,
  TWO_BOARD_LINES.pickStrike,
  TWO_BOARD_LINES.kingSaves(),
  championText(towerItem("extra-strike").line),
  championText(powersLine(bossDef("recluse"))),
  ...SEAL_BUY_ITEM["extra-strike"]!,
  sealHint(),
  `${TheChampion()} has fallen`,
  `Roll from ${theChampion()}`,
];

describe("the texts about the champion in play", () => {
  it("the God King's, word for word as they were", () => {
    const powers = powersLine(bossDef("recluse"));
    expect(powers).toContain("no God King help");
    expect(said()).toEqual([
      "tap to summon him",
      "Tap the board he plays on.",
      "Tap the board he strikes.",
      "The God King took your move back.",
      "The God King gets one more Strike this floor.",
      powers,
      "One more Strike for the God King. He'll be pleased.",
      "Tap your king in a match to use it.",
      "The God King has fallen",
      "Roll from the God King",
    ]);
  });

  it("a woman called by her own name (Reina): she and her, and no \"the\"", () => {
    Object.assign(CHAMPION_VOICES.ninja, { name: "Reina", pronoun: "she", proper: true } satisfies Partial<ChampionVoice>);
    setChampion("ninja");
    expect(said()).toEqual([
      "tap to summon her",
      "Tap the board she plays on.",
      "Tap the board she strikes.",
      "Reina took your move back.",
      "Reina gets one more Strike this floor.",
      powersLine(bossDef("recluse")).replace("God King", "Reina"),
      "One more Strike for Reina. She'll be pleased.",
      "Tap Reina in a match to use it.",
      "Reina has fallen",
      "Roll from Reina",
    ]);
  });
});
