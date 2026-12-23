import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FORMS, LANGUAGES, fill, loadFolders, loadLang, loadWords, matchLang, num, say, t, wordsHere, type Lang } from "../src/i18n/index.ts";
import { ACTIVITIES, ACTIVITY_LINES, AGE_GATE, AGE_STEP_LINE, GUEST, GUEST_LINES, RANKED_1V1, RANK_PROTECTION_LINE, SIGN_UP_PROMPT, TOO_YOUNG_LINE, TRIAL_ENDED, rankSteps, rankView } from "@chessroyale/core";
import { rankShown, divisionShown } from "../src/rank-words.ts";
import { LONGER_BY, longerKeys } from "../src/i18n/longer.ts";

/**
 * The words' files (docs/areas/languages.md), in every area's folder and the tutorials': each language's file has only English's keys and the
 * same placeholders. A translation may run longer than its English (Eric, Dec 18): what it may never do is move or grow its box, which
 * e2e/languages.spec.ts measures on the screens themselves. So length isn't failed here: a text more than LONGER_BY longer than its English is
 * only listed, as one the layout check should see. A key missing is fine (it shows the English), and is counted in the same list.
 */
const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const dirs = (at: string) => readdirSync(SRC + at, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const AREAS = dirs("i18n");
/** Each folder with words, and what its keys start with. */
const FOLDERS = [
  ...AREAS.map((a) => ({ at: `i18n/${a}/`, prefix: `${a}.` })),
  { at: "tutorial/words/", prefix: "tutorial.kit." },
  ...dirs("tutorial").filter((d) => existsSync(`${SRC}tutorial/${d}/words`)).map((d) => ({ at: `tutorial/${d}/words/`, prefix: "tutorial." })),
];
const read = (f: string) => JSON.parse(readFileSync(SRC + f, "utf8")) as Record<string, string>;
/** A text's placeholders, a counted word's (`{n|player|players}`) as `n|`. */
const holes = (s: string) => [...new Set([...s.matchAll(/\{(\w+\|?)[^{}]*\}/g)].map((m) => m[1]!))].sort();
const forms = (s: string) => [...s.matchAll(/\{\w+\|([^{}]*)\}/g)].map((m) => m[1]!.split("|").length);
const formsOf = (code: string) => FORMS[code as Lang] ?? FORMS.others;

describe("i18n", () => {
  it("reads a browser's or a stored language as one of ours", () => {
    expect(matchLang("es-MX")).toBe("es");
    expect(matchLang("pt-PT")).toBe("pt-BR");
    expect(matchLang("pt-br")).toBe("pt-BR");
    expect(matchLang("de")).toBe("de");
    expect(matchLang("ja")).toBeNull();
    expect(matchLang(null)).toBeNull();
  });

  it("fills placeholders and leaves an unknown one as written", () => {
    expect(fill("Play {name}", { name: "Thud" })).toBe("Play Thud");
    expect(fill("{n} of {m}", { n: 2 })).toBe("2 of {m}");
  });

  it("counts as each language does", () => {
    const en = (n: number) => fill("{n} {n|player|players}", { n });
    expect([0, 1, 2, 21].map(en)).toEqual(["0 players", "1 player", "2 players", "21 players"]);
    const ru = (n: number) => fill("{n} {n|игрок|игрока|игроков}", { n }, "ru");
    expect([0, 1, 2, 5, 11, 21, 22, 1.5].map(ru)).toEqual(["0 игроков", "1 игрок", "2 игрока", "5 игроков", "11 игроков", "21 игрок", "22 игрока", "1.5 игрока"]);
    const fr = (n: number) => fill("{n|joueur|joueurs}", { n }, "fr");
    expect([0, 1, 2, 1_000_000].map(fr)).toEqual(["joueur", "joueur", "joueurs", "joueurs"]);
  });

  it("a rank's English is core's own label, for every rank", () => {
    const views = [rankView(null), rankView({ games: 2, ladder: null }), ...rankSteps().map((r) => rankView({ games: 9, ladder: r.from + 45, place: r.top }))];
    expect(views.map(rankShown)).toEqual(views.map((v) => v.label));
    expect(rankSteps().map((r) => { const [tier, d] = r.emblem.split("-d"); return divisionShown({ tier: tier!, division: d ? Number(d) : null }); })).toEqual(rankSteps().map((r) => r.title));
    expect(views.length).toBe(RANKED_1V1.tiers.length * RANKED_1V1.divisions + RANKED_1V1.topTiers.length + 2);
  });

  it("a bot game's or a town game's side shows its own word, never a rank", () => {
    const side = (tier: string, label: string) => rankShown({ ...rankView(null), placement: null, tier, label });
    expect([side("Bot", "Unranked"), side("Bot", "1200"), side("Casual", "Casual")]).toEqual(["Unranked", "1200", "Casual"]);
  });

  it("a text core keeps too (for the server, or a test) says the same here", () => {
    expect([t("signin.ageStep"), t("signin.tooYoung", { age: AGE_GATE.minAge }), t("signin.promptTitle"), t("signin.promptBody")]).toEqual([AGE_STEP_LINE, TOO_YOUNG_LINE, SIGN_UP_PROMPT.title, SIGN_UP_PROMPT.body]);
    expect([t("signin.trialTitle"), t("signin.trialBody1"), t("signin.trialBody2"), t("signin.trialYoung")]).toEqual([TRIAL_ENDED.title, ...TRIAL_ENDED.body, TRIAL_ENDED.young]);
    const g = GUEST_LINES;
    expect([t("signin.guestMode"), t("signin.guestBoss"), t("signin.guestShop"), t("signin.guestTown"), t("signin.guestProfile")]).toEqual([g.mode, g.boss, g.shop, g.town, g.profile]);
    expect([t("landing.guestNote", { bosses: "three", n: GUEST.trialMinutes }), t("landing.guestTitle"), t("landing.guestBody", { bosses: GUEST.bosses, n: GUEST.trialMinutes }), t("landing.guestOk")]).toEqual([g.landing, g.popup.title, g.popup.body, g.popup.ok]);
    expect(t("common.rankProtectionAbout")).toBe(RANK_PROTECTION_LINE);
    expect(ACTIVITIES.map((a) => t(`friends.doing.${a}`))).toEqual(ACTIVITIES.map((a) => ACTIVITY_LINES[a]));
  });

  it("loads an area's words with its screens, in English and in the language shown, each once", async () => {
    // (Home's are on the first load; Settings' aren't.)
    expect(t("menu.settings")).toBe("Settings");
    expect(wordsHere(["menu"])).toBe(true);
    expect(wordsHere(["settings"])).toBe(false);
    await loadLang("de");
    expect(t("menu.settings")).toBe(read("i18n/menu/de.json")["menu.settings"]);
    await loadWords(["settings"]);
    expect(wordsHere(["settings"])).toBe(true);
    expect(t("settings.theme")).toBe(read("i18n/settings/de.json")["settings.theme"]);
    expect(num(1234)).toBe("1.234");
    // (The tutorials' lines are the same words.)
    await loadFolders(["../tutorial/duel/words"]);
    expect(say("tutorial.duel.stop")).toBe(read("tutorial/duel/words/en.json")["tutorial.duel.stop"]);
    await loadLang("en");
    await loadWords(["settings"]);
    expect(t("settings.theme")).toBe("THEME");
  });

  for (const { at, prefix } of FOLDERS) {
    it(`${at}: each key is named by its folder, and each language has only English's keys with the same placeholders`, () => {
      const en = read(`${at}en.json`);
      expect(Object.keys(en).filter((k) => !k.startsWith(prefix)), `keys that don't start with ${prefix}`).toEqual([]);
      for (const f of readdirSync(SRC + at)) {
        const code = f.replace(/\.json$/, "");
        expect(LANGUAGES.map((l) => l.code as string), `${at}${f} is a language's file`).toContain(code);
        const theirs = read(at + f);
        expect(Object.keys(theirs).filter((k) => !(k in en)), `${f}: keys English doesn't have`).toEqual([]);
        for (const [k, v] of Object.entries(theirs)) {
          expect(v.replace(/\{\w+(\|[^{}|]+)*\}/g, ""), `${f} ${k}: a brace that isn't a placeholder's`).not.toMatch(/[{}]/);
          expect(holes(v), `${f} ${k}: English's placeholders`).toEqual(holes(en[k]!));
          for (const n of forms(v)) expect(n, `${f} ${k}: a counted word has ${formsOf(code)} forms`).toBe(formsOf(code));
        }
        // (Listed, never failed: the layout guard is the check. Eric, Dec 18.)
        const missing = Object.keys(en).filter((k) => !(k in theirs));
        if (missing.length) console.info(`${at}${f}: ${missing.length} shown in English until they're translated: ${missing.join(", ")}`);
        const long = code === "en" ? [] : longerKeys(en, theirs);
        if (long.length) console.info(`${at}${f}: ${long.length} more than ${LONGER_BY * 100}% longer than the English, for the layout check (e2e/languages.spec.ts):\n${long.map((l) => `  ${l.key}: "${l.theirs}" (English "${l.english}")`).join("\n")}`);
      }
    });
  }

  it("lists a translation that runs well past its English, and only that", () => {
    // (Settings: 8 letters, so up to 9 isn't listed and 10 is. A letter with an accent counts once.)
    const en = { a: "Back", b: "Settings", c: "Exit" };
    expect(longerKeys(en, { a: "Retour", b: "Options", c: "Sortir" }).map((l) => l.key)).toEqual(["a", "c"]);
    expect(longerKeys(en, { b: "Réglages" })).toEqual([]);
    expect(longerKeys(en, { b: "Настройки" })).toEqual([]);
    expect(longerKeys(en, { b: "Einstellung" }).map((l) => l.key)).toEqual(["b"]);
  });
});
