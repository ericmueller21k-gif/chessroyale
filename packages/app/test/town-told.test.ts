import { beforeAll, expect, it } from "vitest";
import { heardAs, loadWords } from "../src/i18n/index.ts";
import { CHAT, CHAT_BACKGROUND_LABEL, CHAT_BACKGROUND_NOTE, CHAT_MODE_CHOICE, CHAT_MODE_LABEL, tooSoonText } from "../src/town/chat.ts";
import { NAMES_CHOICE, NAMES_LABEL, namesNote } from "../src/town/tags.ts";

beforeAll(() => loadWords(["town"]));

/** The town's texts kept in English in the code and found by it (`told`): a reworded one fails here until its key in i18n/town is reworded too. */
it("the chat's and the name tags' words have their keys in i18n/town", () => {
  const texts = [CHAT.hintPhone, CHAT.hintComputer, CHAT_BACKGROUND_LABEL, CHAT_BACKGROUND_NOTE, ...Object.values(CHAT_MODE_LABEL), ...Object.values(CHAT_MODE_CHOICE), NAMES_LABEL, ...Object.values(NAMES_CHOICE), namesNote(), tooSoonText(1000), tooSoonText(12_000)];
  for (const text of texts) expect(heardAs("town", text), `no words for "${text}" in i18n/town`).toBe(text);
});
