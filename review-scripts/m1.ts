// M1: what the filter reads. Run from the repo: npx tsx <this file>
import { chatRefusal, isBlockedText, nameRefusal, seatName, CHAT_READ } from "/home/user/chessroyale/packages/server/src/text-filter.ts";
import { tidyMessage, charCount, TOWN_MAX_PARTS } from "/home/user/chessroyale/packages/server/src/town-chat.ts";
import { typedText } from "/home/user/chessroyale/packages/server/src/typed-chat.ts";
import { TOWN_CHAT } from "/home/user/chessroyale/packages/core/src/settings.ts";

const rot13 = (s: string) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
const SW = rot13("shpx"); // a swear word on the list, kept out of this file in the clear
const town = (raw: string) => {
  const t = tidyMessage(raw)!;
  if (charCount(t) > TOWN_CHAT.maxChars || [...t].length > TOWN_MAX_PARTS) return { shown: null, why: "too long", units: t.length };
  const r = chatRefusal(t);
  return { shown: r ? null : t, why: r, units: t.length };
};
const fam = "👨‍👩‍👧‍👦";
const map = (s: string, base: number, from = 97) => [...s].map((c) => String.fromCodePoint(base + c.charCodeAt(0) - from)).join("");
const cases: [string, string][] = [
  ["plain swear", `you ${SW}`],
  ["24 family emoji + link (the audit's case)", fam.repeat(24) + " visit example.com now"],
  ["longest legal message in units, a link at its end", "😀".repeat(67) + " example.com"],
  ["80 letters each with two marks, swear last", "á̂".repeat(75) + " " + SW],
  ["marks between the letters", [...SW].join("̶")],
  ["variation selectors between letters", [...SW].join("️")],
  ["zero-width joiners between letters", [...SW].join("‍")],
  ["zero-width space between letters", [...SW].join("​")],
  ["lone surrogates between letters", [...SW].join("\uD83D")],
  ["fullwidth letters", map(SW, 0xff41)],
  ["math bold letters (surrogate pairs)", map(SW, 0x1d41a)],
  ["circled letters", map(SW, 0x24d0)],
  ["squared capitals U+1F130", map(SW, 0x1f130)],
  ["NEGATIVE CIRCLED capitals U+1F150", map(SW, 0x1f150)],
  ["NEGATIVE SQUARED capitals U+1F170", map(SW, 0x1f170)],
  ["regional indicators, spaced", [...map(SW, 0x1f1e6)].join(" ")],
  ["regional indicators, joined by ZWNJ (tidy strips it)", [...map(SW, 0x1f1e6)].join("‌")],
  ["link in negative squared letters", "visit " + map("example", 0x1f170) + "." + map("com", 0x1f170)],
  ["link with fullwidth dot", "visit example．com"],
  ["link with ideographic stop", "visit example。com"],
  ["link, one dot leader", "visit example․com"],
];
for (const [what, raw] of cases) {
  const r = town(raw);
  console.log(`${r.shown === null ? "refused" : "PASSES "} | ${what} | units ${r.units} | ${r.shown === null ? r.why : JSON.stringify(r.shown)}`);
}
console.log("CHAT_READ", CHAT_READ);
// Names: every caller cuts to 16 first.
console.log("seatName 17+ with a swear past 16:", JSON.stringify(seatName("x".repeat(16) + SW, "Player 1")));
console.log("nameRefusal neg-squared:", nameRefusal(map(SW, 0x1f170)), "| isBlockedText:", isBlockedText(map(SW, 0x1f170)));
// typedText (global chat, a match's chat)
console.log("typedText emoji+link:", JSON.stringify(typedText(fam.repeat(24) + " visit example.com now")));

// Timing at the cap: adversarial shapes, each cut to a legal message.
const legal = (s: string) => { let t = tidyMessage(s)!; while (charCount(t) > 80 || [...t].length > 240) t = [...t].slice(0, -1).join(""); return t; };
const shapes: [string, string][] = [
  ["hex run then age", "#" + "af".repeat(39) + "9f"],
  ["a.a.a…", "a.".repeat(40)],
  ["@ run", "@a".repeat(40)],
  ["digits and dots", "1.".repeat(40)],
  ["short words", "a b ".repeat(20)],
  ["two-letter words", "is hi to ".repeat(9)],
  ["U+FDFA x80 (18 letters each after NFKD)", "ﷺ".repeat(80)],
  ["U+3300 squares", "㌀".repeat(80)],
  ["nnnn…", "n".repeat(80)],
    ["mixed case run", "aA".repeat(40)],
  ["emoji x80 each 3 cps", "👍🏽️".repeat(80)],
  ["dots between letters x240cp", "s.h.".repeat(20)],
  ["long vowels", SW.slice(0, 2) + "u".repeat(74) + SW.slice(2)],
  ["alternating look-alikes", "аa".repeat(40)],
  ["w w w . dots", "w.".repeat(40)],
  ["at signs spaced", "a @ ".repeat(20)],
];
let worst = 0;
for (const [what, s] of shapes) {
  const t = legal(s);
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) chatRefusal(t);
  const ms = (performance.now() - t0) / 20;
  worst = Math.max(worst, ms);
  console.log(`time ${ms.toFixed(2)} ms | ${what} | units ${t.length}`);
}
// random fuzz over a small alphabet
const alpha = ["a", "n", "i", "g", "e", "r", " ", ".", "@", "1", "9", "f", "#", "-", "_", "A", "u", "v", "́", "😀", "о", "w", "/", ":"];
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
let slow = ["", 0] as [string, number];
for (let k = 0; k < 3000; k++) {
  let s = ""; for (let i = 0; i < 80; i++) s += alpha[Math.floor(rnd() * alpha.length)];
  const t = legal(s); const t0 = performance.now(); chatRefusal(t); const ms = performance.now() - t0;
  if (ms > slow[1]) slow = [t, ms];
}
console.log("fuzz worst", slow[1].toFixed(2), "ms", JSON.stringify(slow[0]).slice(0, 120), "| shapes worst", worst.toFixed(2), "ms");
