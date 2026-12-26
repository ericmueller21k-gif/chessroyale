import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { bossDef, towerItem } from "@chessroyale/core";
import { championWords, setChampion } from "../src/champion-on.ts";
import "../src/characters/champions-all.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionVoice } from "../src/characters/champion-voices.ts";
import { loadWords, t } from "../src/i18n/index.ts";
import { powersLine } from "../src/power-words.ts";
import { SEAL_BUY_ITEM, SEAL_HINT } from "../src/town/seal-lines.ts";
import { TWO_BOARD_LINES } from "../src/two-boards-lines.ts";

beforeAll(() => loadWords(["tower"]));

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
  towerItem("extra-strike").line,
  powersLine(bossDef("recluse")),
  ...SEAL_BUY_ITEM["extra-strike"]!,
  SEAL_HINT,
  t("tower.rollFrom"),
];

describe("the texts about the champion in play", () => {
  it("the God King's: \"your champion\", never his name (Eric, Dec 26)", () => {
    const powers = powersLine(bossDef("recluse"));
    expect(powers).toContain("no champion help");
    expect(said()).toEqual([
      "tap to summon him",
      "Tap the board he plays on.",
      "Tap the board he strikes.",
      "Your champion gets one more Strike this floor.",
      powers,
      "One more Strike for your champion. He'll be pleased.",
      "Tap your champion in a match to use it.",
      "Roll from your champion",
    ]);
  });

  it("a woman called by her own name (Reina): she and her, and no \"the\"", () => {
    Object.assign(CHAMPION_VOICES.ninja, { name: "Reina", pronoun: "she", proper: true } satisfies Partial<ChampionVoice>);
    setChampion("ninja");
    expect(said()).toEqual([
      "tap to summon her",
      "Tap the board she plays on.",
      "Tap the board she strikes.",
      "Your champion gets one more Strike this floor.",
      powersLine(bossDef("recluse")),
      "One more Strike for your champion. She'll be pleased.",
      "Tap your champion in a match to use it.",
      "Roll from your champion",
    ]);
  });
});
