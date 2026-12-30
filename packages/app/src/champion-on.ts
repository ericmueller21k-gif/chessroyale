import { isChroma, type ChampionColors, type ChampionWorn, type ChromaId } from "@chessroyale/core";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, isChampion, type ChampionId, type ChampionVoice } from "./characters/champion-voices.ts";
import { sayCalled } from "./characters/called.ts";
import { lang } from "./i18n/index.ts";
import { CHAMPION_ASKED, CHROMA_ASKED, COLORS_ASKED, testSwitchesAllowed } from "./test-switches.ts";

/**
 * Which champion this player sees in the God King's place (characters/champions.ts): a look on their own screen, nobody else's (but a ranked 1 v 1's winner's, which the server names to both: duel-finisher.ts).
 * The one worn on the account (bought in the Shop: account.ts `championWorn`), so it follows them between devices; else the God King.
 * A tester's choice wins on its device: kept there (Settings, Testing) or asked for by the address (`?champion=storm-wizard`), counting
 * only where the test switches do.
 */
const KEY = "hunchess.test.champion";

const read = (from: () => string | null | undefined): ChampionId | null => {
  try {
    const id = from();
    return isChampion(id) ? id : null;
  } catch {
    return null;
  }
};
const asked = isChampion(CHAMPION_ASKED) ? CHAMPION_ASKED : null;
let kept = read(() => globalThis.localStorage?.getItem(KEY));
/** Champions whose drawing or sound failed on this page: the God King stands in for the rest of it. */
const failed = new Set<ChampionId>();

/** The champions whose files are in (characters/champions.ts `addChampion`); the God King's is on the first load. */
const inNow = new Set<ChampionId>([DEFAULT_CHAMPION]);
export const championIn = (id: ChampionId) => void inNow.add(id);
export const isChampionIn = (id: ChampionId): boolean => inNow.has(id);
/**
 * The champion in the battle on screen, his colors with him, kept from its first picture to its result (champion-load.ts `useBattleChampion`):
 * nothing that comes meanwhile, his own file or a change on another device, changes him. Null: no battle.
 */
let held: { id: ChampionId; chroma: ChromaId | null; colors: ChampionColors } | null = null;
export const isHeld = (): boolean => !!held;
export const holdChampion = () => void (held ??= { id: championId(), chroma: championChroma(), colors: championColors() });
export const letChampionGo = () => void (held = null);

/**
 * The account's, set as it loads and changes (main.tsx). Kept on the device, so a page that opens into a match has him before the account
 * answers (Dec 24); a sign-out clears it with the rest (account.ts).
 */
const WORN_KEY = "hunchess.championWorn";
let worn: ChampionWorn | null = ((): ChampionWorn | null => {
  try {
    const on = JSON.parse(globalThis.localStorage?.getItem(WORN_KEY) ?? "null") as ChampionWorn | null;
    return on && isChampion(on.champion) ? { champion: on.champion, chroma: isChroma(on.chroma) ? on.chroma : null, colors: on.colors === "secondary" ? "secondary" : "primary" } : null;
  } catch {
    return null;
  }
})();
export function setAccountChampion(on: ChampionWorn | null) {
  worn = on;
  try {
    if (on) globalThis.localStorage?.setItem(WORN_KEY, JSON.stringify(on));
    else globalThis.localStorage?.removeItem(WORN_KEY);
  } catch {
    // Not important.
  }
}
/** A tester's choice, where the test switches count. (Asked only when there is one: the champions' words are read in Node too, where there's no page to ask.) */
const tested = (): ChampionId | null => {
  const id = asked ?? kept;
  return id && testSwitchesAllowed() ? id : null;
};
/** Wearing a champion lets go of the tester's choice kept on this device, so the latest pick shows. */
export function forgetTestChampion() {
  kept = keptChroma = keptColors = null;
  try {
    for (const k of [KEY, CHROMA_KEY, COLORS_KEY]) localStorage.removeItem(k);
  } catch {
    // Not important.
  }
}

/** The champion a tutorial's battle has for everyone, in his own look, in place of yours while it's open: nothing is kept, and yours is as it was after it. */
let lent: ChampionId | null = null;
export const lendChampion = (id: ChampionId | null) => void (lent = id);

/** The champion picked, whether or not his file is in yet. */
export function championPicked(): ChampionId {
  const id = lent ?? tested() ?? worn?.champion;
  return isChampion(id) && !failed.has(id) ? id : DEFAULT_CHAMPION;
}
/** The champion in play: the one picked, once his file is in (a match waits for it: champion-load.ts); until then the God King, in name and figure alike. */
export function championId(): ChampionId {
  const id = held?.id ?? championPicked();
  return isChampionIn(id) && !failed.has(id) ? id : DEFAULT_CHAMPION;
}
export function setChampion(id: ChampionId) {
  kept = isChampion(id) ? id : null;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Not important.
  }
}

/**
 * His chroma (core `CHROMAS`; characters/champion-chromas.ts), the account's, or a tester's choice kept and asked for (`?chroma=opal`), as the champion is.
 * Null: his own look, which an id the game doesn't know gives too, and the God King always has.
 */
const CHROMA_KEY = "hunchess.test.chroma";
const knownChroma = (id: string | null | undefined): ChromaId | null => (isChroma(id) ? id : null);
let keptChroma = ((): ChromaId | null => {
  try {
    return knownChroma(globalThis.localStorage?.getItem(CHROMA_KEY));
  } catch {
    return null;
  }
})();
export const championChroma = (): ChromaId | null => (held ? (championId() === DEFAULT_CHAMPION ? null : held.chroma) : lent || championPicked() === DEFAULT_CHAMPION ? null : tested() ? (knownChroma(CHROMA_ASKED) ?? keptChroma) : (worn?.chroma ?? null));
export function setChampionChroma(id: ChromaId | null) {
  keptChroma = knownChroma(id);
  try {
    localStorage.setItem(CHROMA_KEY, keptChroma ?? "");
  } catch {
    // Not important.
  }
}

/**
 * Which of his look's two colorings shows, his own look's or his chroma's: the player's choice, whichever side they play (Eric, Dec 21),
 * the account's or a tester's (`?colors=secondary`), as the champion is. The God King has none: his armor follows the side.
 */
const COLORS_KEY = "hunchess.test.championColors";
const knownColors = (v: string | null | undefined): ChampionColors | null => (v === "primary" || v === "secondary" ? v : null);
let keptColors = ((): ChampionColors | null => {
  try {
    return knownColors(globalThis.localStorage?.getItem(COLORS_KEY));
  } catch {
    return null;
  }
})();
export const championColors = (): ChampionColors => (held ? (championId() === DEFAULT_CHAMPION ? "primary" : held.colors) : lent || championPicked() === DEFAULT_CHAMPION ? "primary" : ((tested() ? (knownColors(COLORS_ASKED) ?? keptColors) : worn?.colors) ?? "primary"));
export function setChampionColors(v: ChampionColors) {
  keptColors = v;
  try {
    localStorage.setItem(COLORS_KEY, v);
  } catch {
    // Not important.
  }
}

export function retireChampion(id: ChampionId) {
  failed.add(id);
}
export const isRetired = (id: ChampionId): boolean => failed.has(id);

export const championVoice = (): ChampionVoice => CHAMPION_VOICES[championId()];
/** What the battle calls the crowd's champion: "God King" for the God King. */
export const championName = (): string => championVoice().name;
/** Their pronouns, for a text about the champion in play ("tap to summon him"). A champion's is `pronoun` in `CHAMPION_VOICES`. */
const PRONOUNS = {
  he: { He: "He", he: "he", him: "him", His: "His" },
  she: { He: "She", he: "she", him: "her", His: "Her" },
} as const;
export const championWords = (): (typeof PRONOUNS)["he" | "she"] => PRONOUNS[championVoice().pronoun];
/** The same for a text in the language shown, which has its own forms for him and her: `t("boss.kingTap", { champion: championWho() })`. */
export const championWho = (): "he" | "she" => championVoice().pronoun;
/** (The "the" is English's: another language's sentence takes the name alone, and has its own article around it.) */
const bare = (v: ChampionVoice): boolean => !!v.proper || lang() !== "en";
const the = (name: string, v: ChampionVoice): string => (bare(v) ? name : `the ${name}`);
/** The champion in play inside a sentence and at its start: "the God King", "The God King"; one named as a person goes without "the" (`proper`). */
export const theChampion = (): string => the(championName(), championVoice());
/** Any champion by his title, the same way: "the Ninja", "Reina". */
export const theTitle = (id: ChampionId): string => the(CHAMPION_VOICES[id].title, CHAMPION_VOICES[id]);
export const TheChampion = (): string => (bare(championVoice()) ? championName() : `The ${championName()}`);
/** A text written about the God King (an item's line, a boss's rule, a refusal) in the name of the champion in play. */
export const championText = (text: string): string => text.replace("The God King", TheChampion()).replace("the God King", theChampion()).replace("God King", championName());
/**
 * A line of the Hidden Boss's about the God King at your side ("a king in armor", "your golden friend", "him"), said about the champion in
 * play ("a Ninja", "your friend", "her"); about the God King, as written.
 */
export function hisHelper(line: string): string {
  if (championId() === DEFAULT_CHAMPION) return line;
  const { proper } = championVoice();
  const { He, him } = championWords();
  const name = championName();
  return championText(line.replace("your God King", proper ? name : `your ${name}`))
    .replace(/\b(a) king in armor/i, (_, a: string) => (proper ? name : `${a} ${name}`))
    .replace("your golden friend", "your friend")
    .replace("looking over at him", `looking over at ${him}`)
    .replace("He's feeding", `${He}'s feeding`);
}
sayCalled(() => (championId() === DEFAULT_CHAMPION ? "king" : championVoice().majesty ? "majesty" : "other"));
