import { loadWords } from "../src/i18n/index.ts";

// The boss battles' words, loaded as the match's chunk loads them (lazy-game.ts), so a test reads a boss's banners and dock lines in English.
await loadWords(["boss"]);
