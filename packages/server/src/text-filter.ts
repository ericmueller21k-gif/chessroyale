/**
 * The server's filter for the free text players type that others see: display names (a profile's name, and the name a device sends
 * when it joins a lobby or a Squads party) and typed chat (`chatRefusal`). One list for both (Eric, Dec 3), in text-filter-list.ts:
 * slurs and hate terms, swearing, telling someone to hurt themselves, threats, sexual words, the questions someone grooming a child
 * asks, contact details and handles on other apps, and pretending to be staff. A name with any of it is refused (a profile) or
 * replaced (a lobby seat); a chat message with any of it is refused. Names also refuse characters that don't show or that turn the
 * line around (`hiddenCharacters`), and staff's words for anyone but an admin (`isReservedName`). See
 * docs/decisions/2026-10-16-chat-moderation.md, 2026-10-28-town-chat-typing.md and 2026-12-03-chat-names-list.md.
 *
 * Matching folds what people use to get past filters (case, accents, look-alike letters from other alphabets, invisible characters,
 * digits and symbols for letters), and reads the text word by word: symbols inside a word are dropped (letters dotted apart), a run of
 * short words (two letters or fewer each) is one word (letters spaced out, or spaced in pairs), and digits at a word's end are read
 * both as letters and as a number (a year, a "69"). It reads the text a second time with words written together split apart
 * ("KysLoser", "Staff_Bob"). Other words are never read as one ("Jared Skinner" is two names), except that the n-word's entries are
 * also looked for across the words, starting where a word starts (so a surname ending in its first letters, before a given name,
 * isn't read as one: "König Gábor"), and a slur's long entries across a short word and the next ("re tard"). The list's kinds and
 * how each is found: text-filter-list.ts. Words that are also common surnames are left off on purpose (reports and a moderator's
 * reset handle those): "qlxr" and "pbba", in ROT13.
 */
import { GLOBAL_CHAT, TOWN_CHAT } from "@chessroyale/core";
import { ACROSS, LIST, NUMBERS, STAFF, SWEARS, SYMBOLS, rot13, type Entries } from "./text-filter-list.ts";

export { rot13 };

/**
 * The longest name read, in UTF-16 units (a name is kept at 16 at most: `cut16`). A longer one is refused whole, never read in part
 * (the town audit, M1: text past what the filter read went out unread).
 */
export const NAME_READ = 64;
const MAX = NAME_READ;

/** Digits and symbols used for letters. */
const LEET: Record<string, string> = { "0": "o", "1": "i", "!": "i", "|": "i", "3": "e", "€": "e", "4": "a", "@": "a", "5": "s", $: "s", "7": "t", "+": "t", "8": "b", "6": "g", "9": "g" };
/**
 * Letters that look like Latin ones, by the Latin letter they pass for (lower case, as `base` leaves them): Cyrillic,
 * Greek, Armenian, Coptic, Latin's own small capitals and variants (dotless ı, ɡ, ʀ…), from Unicode's confusables for
 * single Latin letters. Accented letters need none: `base` takes the accents off.
 */
const LIKE: Record<string, string> = {
  a: "аαɑᴀ⍺ɐ",
  b: "вьбʙƅɓβᖯ",
  c: "сϲᴄҫςƈꮯ",
  d: "ԁժᴅɗđðдδ",
  e: "еєэɛᴇҽɘεǝə",
  f: "ꜰƒғϝ",
  g: "ɡɢցǥɠԍ",
  h: "нһʜհħɦђћ",
  i: "іιıɪɩ¡ꭵꙇ",
  j: "јʝϳ",
  k: "кκᴋҝқƙⱪ",
  l: "ӏʟłɫɭǀ",
  m: "мᴍɱ",
  n: "ոռпиɴηπƞŋɲɳ",
  o: "оοσᴏօøɵѳⲟθɔ",
  p: "рρᴘⲣ",
  q: "ԛɋ",
  r: "гяʀɾɼɽꭇᴦ",
  s: "ѕꜱʂ",
  t: "тτᴛŧƭʈ",
  u: "υᴜսμʋц",
  v: "νᴠѵ",
  w: "ԝᴡωшѡɯ",
  x: "хχҳ",
  y: "уʏγүɣ",
  z: "ᴢʐƶȥ",
};
/**
 * Capitals that look like a Latin capital, by the letter they pass for, read before lower case: Greek's lower to letters of other shapes
 * (Μ is "m", though its small μ passes for "u"), and Lisu's letters are all capitals. Greek, Armenian, Coptic and Cherokee capitals, the
 * Lisu letters and the Cyrillic palochka, from Unicode's confusables (an I-shaped one as "i").
 */
const CAPS: Record<string, string> = {
  a: "ΑᎪꓮ",
  b: "ΒⲂᏏᏴꓐ",
  c: "ϹⲤᏟꓚ",
  d: "ᎠᏧꓒꓓ",
  e: "ΕᎬꓰ",
  f: "ꓝ",
  g: "ᏀᏳꓖ",
  h: "ΗⲎᎻᏂꓧ",
  i: "ΙⲒᎥꓲӀ",
  j: "ͿᎫꓙ",
  k: "ΚⲔᏦꓗ",
  l: "ⳐᏞꓡ",
  m: "ΜϺⲘᎷꓟ",
  n: "ΝⲚꓠ",
  o: "ΟՕⲞꓳ",
  p: "ΡⲢⳎᏢꓑ",
  r: "ᎡᏒꓣ",
  s: "ՏᏕᏚꓢ",
  t: "ΤⲦᎢꓔ",
  u: "Սꓴ",
  v: "Ꮩꓦ",
  w: "ᎳᏔꓪ",
  x: "ΧⲬꓫ",
  y: "ΥⲨᎩᎽꓬ",
  z: "ΖⲌᏃꓜ",
};
const CAP: Record<string, string> = Object.fromEntries(Object.entries(CAPS).flatMap(([latin, caps]) => [...caps].map((c) => [c, latin])));
const CAPS_RE = new RegExp(`[${Object.keys(CAP).join("")}]`, "gu");
const LOOKALIKE: Record<string, string> = {
  ...Object.fromEntries(Object.entries(LIKE).flatMap(([latin, like]) => [...like].map((c) => [c, latin]))),
  // (Coptic and Cherokee small letters are small capitals of the same shapes.)
  ...Object.fromEntries(Object.entries(CAP).flatMap(([c, latin]) => (/[\p{Script=Coptic}\p{Script=Cherokee}]/u.test(c) && c.toLowerCase() !== c ? [[c.toLowerCase(), latin]] : []))),
  // (Letters that stand for two.)
  ß: "ss", æ: "ae", œ: "oe", þ: "th",
};

/** Fillers that show as nothing (Hangul fillers, the blank braille cell): taken out like invisible characters. */
export const FILLERS = /[\u115F\u1160\u3164\uFFA0\u2800]/gu;
/** No accents, invisible characters or fillers. */
const strip = (text: string) => text.normalize("NFKD").replace(/[\p{M}\p{Cf}]/gu, "").replace(FILLERS, "");
/**
 * Letters in boxes, circles and flags that NFKD leaves as they are, each read as the Latin letter it shows: negative circled (🅐),
 * negative squared (🅰) and regional indicators (🇦, a flag's two letters). The review of #1231, S-6: the filter read them as nothing,
 * so a word or a link written in them passed chat and names.
 */
const BOXED = /[\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}\u{1F1E6}-\u{1F1FF}]/gu;
const unbox = (c: string) => {
  const p = c.codePointAt(0)!;
  return String.fromCharCode(97 + p - (p >= 0x1f1e6 ? 0x1f1e6 : p >= 0x1f170 ? 0x1f170 : 0x1f150));
};
/** Lower case, no accents, invisible characters or fillers, and look-alike capitals (CAPS) and boxed letters (BOXED) as the Latin letter they pass for. */
const base = (text: string) => strip(text).replace(BOXED, unbox).replace(CAPS_RE, (c) => CAP[c]!).toLowerCase();
/** Look-alikes and leetspeak as the letters they stand for; letters only. */
const letters = (word: string) => word.replace(/./gsu, (c) => LOOKALIKE[c] ?? LEET[c] ?? c).replace(/[^a-z]/g, "");

/**
 * The ways a word's last digits are read: as letters ("n4z1"), as a number left out ("Magnus2009" is "magnus", a
 * slur with "69" or "_69" after it is the slur), and as a letter and then a number (leetspeak, then "69").
 */
const READINGS = [(w: string) => w, (w: string) => w.replace(/[_.-]*\d+$/, ""), (w: string) => w.replace(/(?<=\d)\d+$/, "")];

/** For a chat message, how each word was made: where each typed piece starts in it, and whether a piece had two letters. */
interface Pieces {
  starts: number[];
  pair: boolean;
}

/**
 * The name's words, one reading of its digits: letters only within each, and a run of two or more short words (two
 * letters or fewer each) as one word. For a chat message (`pieces` given), a two-letter word that ends a sentence or a
 * clause ("go. ok") ends its run, and `pieces` gets, for each word, where its typed pieces start and whether one had two
 * letters (ordinary short words in a row, "is hi to", rather than letters spaced out, "f u n").
 */
function words(text: string, reading: (word: string) => string, pieces?: Pieces[]): string[] {
  const out: string[] = [];
  let short = false;
  for (const token of base(text).split(/\s+/)) {
    const w = letters(reading(token));
    if (!w) continue;
    if (w.length <= 2 && short) {
      const i = out.length - 1;
      if (pieces) {
        pieces[i]!.starts.push(out[i]!.length);
        if (w.length === 2) pieces[i]!.pair = true;
      }
      out[i] += w;
    } else {
      out.push(w);
      pieces?.push({ starts: [0], pair: w.length === 2 });
    }
    short = w.length <= 2 && !(pieces && w.length === 2 && /[.,!?;:]$/.test(token));
  }
  return out;
}

/**
 * The same text with words written together split apart, read too: a capital after a small letter starts a word, and "_", "-" and
 * "." between two characters part words ("KysLoser", "Staff_Bob", "x.Mod.x"; a sentence's full stop, "go. ok", stays). Letters dotted
 * or underscored apart still run together as short words.
 */
const splitCase = (text: string) => text.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2").replace(/(?<=\S)[_.-]+(?=\S)/g, " ");
/**
 * For a name, any other marks between two characters part words too: a tag glued on ("[Mod]Joe", "(Staff)Bob", "Mod|Joe", "[KKK]Bob").
 * Leetspeak symbols stay in the first reading, as typed ("Adm!n"). (Not chat: "she's hit" isn't two words and a piece.)
 */
const splitName = (text: string) => splitCase(text).replace(/(?<=\S)[^\p{L}\p{M}\p{N}\s]+(?=\S)/gu, " ");
/** The text's words, one reading of its digits, each as letters only, with no short words run together: for phrases ("dm me on dc"). */
const flat = (text: string, reading: (word: string) => string) =>
  base(text)
    .split(/\s+/)
    .map((t) => letters(reading(t)))
    .filter(Boolean)
    .join(" ");

/** Each letter repeated once or more (a letter typed three times still matches; one letter too few doesn't); v may stand for u. */
const repeats = (word: string) => [...word].map((c) => (c === "u" ? "[uv]+" : `${c}+`)).join("");
/**
 * As `repeats`, with q standing for g and l for i too ("nlgger"), for the long entries and phrases only (a short one, as "faq", is an
 * ordinary word), and without v for u.
 */
const loose = (word: string) => [...word].map((c) => (c === "g" ? "[gq]+" : c === "i" ? "[il]+" : `${c}+`)).join("");
/** A pattern that never matches (a kind with no entries of a sort). */
const NEVER = /(?!)/;
const alternatives = (list: string[], flags?: string) => (list.length ? new RegExp(list.join("|"), flags) : NEVER);

/** One group of kinds as patterns: whole words, entries inside a word (with the ordinary words that hold one), and phrases. */
interface Matcher {
  word: RegExp;
  anywhere: RegExp;
  allow: RegExp;
  phrase: RegExp;
}
function matcher(kinds: Entries[]): Matcher {
  const all = (k: keyof Entries) => kinds.flatMap((e) => e[k] ?? []);
  const phrases = [...all("anywhere").filter((w) => w.includes(" ")), ...all("phrases")];
  return {
    word: all("words").length ? new RegExp(`^(?:${all("words").join("|")})s?$`) : NEVER,
    anywhere: alternatives(all("anywhere").map((w) => loose(w.replace(/ /g, "")))),
    allow: alternatives(all("allow").map(repeats), "g"),
    phrase: phrases.length ? new RegExp(` (?:${phrases.map((w) => w.split(" ").map(loose).join(" ")).join("|")})s* `) : NEVER,
  };
}
/** Refused as not allowed: everything but contact details. */
const NOT_ALLOWED = matcher([LIST.hate, LIST.selfHarm, LIST.threats, LIST.sexual, LIST.asks, LIST.scams]);
/** The same for a name, but pretending to be staff, which a name's own rule reads (isReservedName: an admin keeps it). */
const NAME_LIST = matcher([LIST.hate, LIST.selfHarm, LIST.threats, LIST.sexual, LIST.asks]);
/** Refused as contact details. */
const CONTACT = matcher([LIST.contact]);
const ACROSS_RE = new RegExp(`^(?:${ACROSS.map(loose).join("|")})`);
/** The slurs' long entries, for a short word and the next read as one ("re tard"). */
const NEAR_RE = alternatives((LIST.hate.anywhere ?? []).filter((w) => !w.includes(" ")).map(loose));

/** Whether these words (one reading of the text; `flatText`, the same with no short words run together) hold an entry of the group. */
const holds = (m: Matcher, ws: string[], flatText: string) =>
  ws.some((w) => m.word.test(w) || m.anywhere.test(w.replace(m.allow, ""))) || m.phrase.test(` ${ws.join(" ")} `) || m.phrase.test(` ${flatText} `);
/**
 * Whether these words hold a slur written across them: the n-word's entries from where a word starts, through the words after it;
 * or a slur's long entry across a short word (two letters or fewer) and the next, the short one first ("re tard": a short word after
 * a long one is a name's, "Tran Ny").
 */
const across = (ws: string[]) =>
  ws.some((w, i) => ACROSS_RE.test(ws.slice(i).join("").replace(NOT_ALLOWED.allow, "")) || (w.length <= 2 && i + 1 < ws.length && NEAR_RE.test((w + ws[i + 1]).replace(NOT_ALLOWED.allow, ""))));

// ---- Swearing (Eric, Oct 28: "it's family-friendly chat", so a word that isn't allowed just isn't allowed; names too since Dec 3),
// with rules of its own for a swear word split up inside a sentence.

/** Every listed word of three letters or more, but contact details, scams and staff's words. */
const LISTED = [LIST.hate, LIST.selfHarm, LIST.threats, LIST.sexual, SWEARS]
  .flatMap((e: Entries & { masked?: string[] }) => [...(e.anywhere ?? []), ...(e.words ?? []), ...(e.masked ?? [])])
  .map((w) => w.replace(/ /g, ""))
  .filter((w) => w.length >= 3);
/**
 * Whether a name we make ourselves (resident-names.ts) holds a listed word anywhere in its letters read as one run, across its words and
 * inside ordinary ones too: far stricter than a player's own name is read.
 */
export const holdsListed = (name: string): boolean => {
  const run = name.toLowerCase().replace(/[^a-z]/g, "");
  return LISTED.some((w) => run.includes(w));
};

/**
 * The longest chat message read, in UTF-16 units: the longest message any caller lets through. A message is at most `maxChars`
 * characters as people count them and 3 code points a character in all (town-chat.ts TOWN_MAX_PARTS, typed-chat.ts `typedText`), and a
 * code point is at most 2 units: 480 for the town's chat, the global chat and a match's typed chat. A longer one is refused whole,
 * never read in part (the town audit, M1: it read 256 units, and 24 family emoji in front carried a link or a slur past them).
 */
export const CHAT_READ = 2 * 3 * Math.max(TOWN_CHAT.maxChars, GLOBAL_CHAT.maxChars);

const uv = (w: string) => w.replace(/u/g, "[uv]");
const SWEAR_ANY_RE = new RegExp(SWEARS.anywhere.map(repeats).join("|"));
const SWEAR_START_RE = new RegExp(`^(?:${SWEAR_ANY_RE.source})`);
const SWEAR_WORD_RE = new RegExp(`^(?:(?:${SWEARS.words.map(uv).join("|")})s?|(?:${SWEARS.masked.map(uv).join("|")})(?:ing|in|ed|er|s|ty|y)?)$`);
const SWEAR_ALLOW_RE = new RegExp(SWEARS.allow.map(repeats).join("|"), "g");
/** A swear word starting `at` in this word: inside it from there, or as the whole rest of it. */
const swearFrom = (w: string, at: number) => {
  const rest = w.slice(at);
  return SWEAR_WORD_RE.test(rest) || SWEAR_START_RE.test(rest.replace(SWEAR_ALLOW_RE, ""));
};
/**
 * Whether these words (one reading of a message) hold a swear word:
 *   - inside a word as typed, or one made of letters spaced out ("f u c k", "u f u c k");
 *   - in a run of ordinary short words read as one ("is hi to", "go f u c k"), only from where one of its typed pieces
 *     starts, so a sentence's little words don't spell one by chance ("up or no") while one split among them is caught;
 *   - across two neighbors when one is short ("f uck", "fuc k", "bi tch", "go f uck"), from where a piece of the first starts.
 */
function swears(ws: string[], pieces: Pieces[]): boolean {
  return ws.some((w, i) => {
    const p = pieces[i]!;
    if (p.starts.length === 1 || !p.pair ? SWEAR_WORD_RE.test(w) || SWEAR_ANY_RE.test(w.replace(SWEAR_ALLOW_RE, "")) : p.starts.some((at) => swearFrom(w, at))) return true;
    // (Its last typed piece, or the next word, short: "f uck", "go f uck", "fuc k".)
    const next = ws[i + 1];
    return next !== undefined && Math.min(w.length - p.starts.at(-1)!, next.length) <= 2 && p.starts.some((at) => swearFrom(w + next, at));
  });
}

/** Alphabets with letters that pass for Latin ones (and Latin's own extensions: small capitals, IPA letters…). */
const LOOKALIKE_SCRIPTS = /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Armenian}\p{Script=Cherokee}\p{Script=Coptic}\p{Script=Lisu}\p{Script=Latin}]/u;
/** Each look-alike alphabet on its own, to tell how many a word draws from. */
const SCRIPTS = ["Cyrillic", "Greek", "Armenian", "Cherokee", "Coptic", "Lisu", "Latin"].map((name) => new RegExp(`\\p{Script=${name}}`, "u"));
/**
 * A word, as typed, that mixes alphabets with Latin look-alikes and has a letter of theirs the map doesn't know: real
 * Latin letters (a to z) beside one ("sh" + a new look-alike + "t"), or letters from two or more of those alphabets
 * (Cyrillic п, е, г beside a Cherokee letter). In chat it's refused, so a look-alike the list doesn't have yet can't carry
 * a word past the filter. A known look-alike is read as its Latin letter instead (the lists catch the word). Words wholly
 * in one alphabet ("дела", "καλημέρα") and other scripts beside Latin ("gg楽しかった", "ok你好") are left alone. (Names
 * don't get this: real names still work.)
 */
const mixedScript = (text: string) =>
  // (Capitals lowered as typed, not by CAPS: a Greek word in capitals is still wholly Greek.)
  strip(text)
    .toLowerCase()
    .split(/\s+/)
    .some((t) => {
      const chars = [...t];
      if (!chars.some((c) => c > "\x7f" && /\p{L}/u.test(c) && LOOKALIKE_SCRIPTS.test(c) && LOOKALIKE[c] === undefined && CAP[c] === undefined)) return false;
      if (/[a-z]/.test(t)) return true;
      return SCRIPTS.filter((re) => chars.some((c) => /\p{L}/u.test(c) && re.test(c))).length >= 2;
    });

/**
 * A phone number, or any other: seven digits or more in the whole message, any script's (the director's call, after three
 * rounds of shapes opened new holes: "5 5 5 1 2 3 4", "12 34 56 78"). Rating ranges, long score lists and full dates are
 * refused with them; a short message still carries one or two numbers ("I'm 1500", "gg 1-0", "3+2").
 */
const PHONE_DIGITS = 7;
const digitCount = (text: string) => (text.match(/\p{Nd}/gu) ?? []).length;
/** The endings of web addresses people paste (not short ones that start sentences when someone skips a space: "me", "to"). */
const TLDS = "com|net|org|io|co|ly|tv|app|xyz|info|biz|uk|ru|de|fr|ca|au|link|site|online|club|shop|live|top|dev|cc|ws|tk|gl|page|store|chat|gg|me";
/** The same, without the ones that are everyday words ("polka dot top"), for an address spelled with "dot". */
const DOT_TLDS = "com|net|org|io|co|ly|tv|xyz|uk|ru|de|fr|ca|au|gg";
const LINK_RE = new RegExp(
  [
    "https?\\b", // http, https, http://
    "www\\s*[.。｡]",
    "://",
    // example.com, bit.ly (no space after the dot; "me" and "gg" only with a path: "t.me/x", "discord.gg/x")
    `\\b[a-z0-9-]+[.。｡](?:${TLDS.replace("|gg|me", "")})\\b`,
    "\\b[a-z0-9-]+(?:[.。｡][a-z0-9-]+)*[.。｡][a-z]{2,}/\\S", // t.me/someone, example.co.uk/page
    `\\b[a-z0-9-]+\\s+[.。｡]\\s*(?:${TLDS})\\b`, // example . io, bit . ly/x (a space before the dot: never prose)
    `\\b[a-z0-9-]+\\s*[([{]\\s*[.。｡]\\s*[)\\]}]\\s*(?:${TLDS})\\b`, // example(.)com, example [.] com, example{.}net
    "\\b[a-z0-9-]+\\s*[.。｡]\\s*(?:com|net|org)\\b", // example. com
    `\\b[a-z0-9-]+(?:\\s+|\\s*[([{]\\s*)dot\\s*[)\\]}]?\\s*(?:${DOT_TLDS})\\b`, // example dot com, example (dot) io (never inside a word: "OrlandoTTV")
  ].join("|"),
);
/**
 * A name reads only the link shapes no name has: "://", "www.", a ".com", ".net" or ".org", spelled or not, and a path ("x.tv/joe").
 * Initials and name particles are not a site's ending ("P.de Jong", "Jo.Ly", "A.Co").
 */
const NAME_LINK_RE = new RegExp(
  [
    "://",
    "www\\s*[.。｡]",
    "[.。｡]\\s*[)\\]}]?\\s*(?:com|net|org)\\b", // joe.com, joe . com, joe(.)com
    "\\b[a-z0-9-]+(?:\\s+|\\s*[([{]\\s*)dot\\s*[)\\]}]?\\s*(?:com|net|org)\\b", // joe dot com, joe (dot) com
    "\\b[a-z0-9-]+(?:[.。｡][a-z0-9-]+)*[.。｡][a-z]{2,}/\\S", // joe.tv/x
  ].join("|"),
);
/** Mail services. */
const MAIL = "gmail|googlemail|hotmail|outlook|yahoo|ymail|icloud|aol|proton|protonmail|gmx|msn";
/** An email address, a mail service's name ("my gmail"), or one spelled out ("at yahoo", "@ gmail"). */
const EMAIL_RE = new RegExp(`[\\w.+-]+\\s*@\\s*[\\w-]+[.。｡][a-z]{2,}|\\b(?:gmail|googlemail|hotmail|icloud|protonmail|ymail)\\b|(?:\\bat|@)\\s*(?:${MAIL})\\b`);
/**
 * A handle given with a colon or an equals sign after an app's name or short name ("ig: joey_2011", "snap=joey"; not "phone:" or
 * "email:", which people write about other things: the number and the address are caught themselves). The apps' names
 * and "my snap", "add me on" and the like are in the list (text-filter-list.ts, contact).
 */
const APPS = "snap|snapchat|sc|ig|insta|instagram|dc|discord|tiktok|tt|fb|facebook|twitter|steam|psn|xbox|kik|tg|telegram|whatsapp|wa|yt|youtube|twitch|roblox";
const HANDLE_RE = new RegExp(`(?:^|[^a-z0-9])(?:${APPS})\\s*[:=]`);
/**
 * A handle after an app's name or short name with no colon ("ig joey_2011", "snap @joey", "dc joey#1234", "sc bob99", "ig is joey_2011"),
 * also with a dash, an arrow or a dot between ("snap - joey_2011", "ig→joey_2011", "snap.joey_2011") or "@" straight after ("ig@joey"):
 * the next word shaped like a handle (`handleShaped`), so "snap decision", "insta mate" and "ig Nf3 was better" pass.
 */
const HANDLE_AFTER_RE = new RegExp(`(?<![a-z0-9])(?:${APPS})(?:\\s*[-–—>→.]+\\s*|\\s+|(?=@))(?:is\\s+|its\\s+)?(?=(@?[\\w#.]+))`, "g");
/** A handle before " on " and an app's name ("joey_2011 on ig"); "e4 on ig" and "gg on tt" pass (`handleShaped`). */
const HANDLE_BEFORE_RE = new RegExp(`(?<!\\S)(@?[\\w#.]+)\\s+on\\s+(?:${APPS})(?![a-z0-9])`, "g");
/** A chess move ("nf3", "qxf7#", "o-o"), never a handle. */
const MOVE_RE = /^(?:[kqrbn]?[a-h]?[1-8]?x?[a-h][1-8](?:=[qrbn])?[+#]?|o-o(?:-o)?)$/;
/** A game word run into a number ("game10", "move20", "elo1500", "lvl50"): game chat, never a handle. */
const GAME_WORD = /^(?:move|game|round|top|mate|elo|gm|im|fm|cm|nm|lvl|level|rank|rating|blitz|rapid|bullet|ply|depth|season|day|week|best)\d+$/;
/**
 * Shaped like a handle: "@" first, an underscore beside letters in a word of 4 characters or more (not a face: "T_T", "o_o", "T__T"),
 * a tag ("joey#1234"), or letters and then two digits or more ("bob99"; not a game word: "game10").
 */
const handleShaped = (word: string) =>
  !MOVE_RE.test(word) &&
  (/^@[a-z0-9_]/.test(word) ||
    (word.includes("_") && /[a-z]/.test(word) && word.length >= 4 && !/^(.)_+\1$/.test(word)) ||
    /[a-z0-9]#\d/.test(word) ||
    (/^[a-z]{2,}\d{2,}$/.test(word) && !GAME_WORD.test(word)));
const handleNear = (plain: string) =>
  [...plain.matchAll(HANDLE_AFTER_RE), ...plain.matchAll(HANDLE_BEFORE_RE)].some((m) => handleShaped(m[1]!.replace(/\.+$/, "")));
/** Digits written as words ("five five five one two three four"): counted with the digits for a phone number. */
const NUMBER_WORDS = /\b(?:zero|one|two|three|four|five|six|seven|eight|nine)\b/g;
/**
 * An age with "f" or "years old" after it ("13f", "14 yo", "12 years old", "Lily13f"): a child saying how old they are, or someone
 * asking a child to. Ages 8 to 19 (10 to 19 straight after a letter: "B9F", "gr8 f"), never inside a number or a color ("#b2ac9f"); a
 * time control ("15m") and a chess square ("f8") aren't read.
 */
const AGE_RE = /(?<![\p{Nd}#])(?<!#[0-9a-f]+)(?:(?<!\p{L})[89]|1\d)\s?(?:f|yo|y\/o|yrs? old|years? old)(?![a-z0-9])/u;

/** What a refused chat message hears: anything on the list but contact details… */
export const CHAT_NOT_ALLOWED = "That message isn't allowed.";
/** …and a link, an email address, a phone number or a handle on another app. */
export const CHAT_NO_CONTACT = "No links or contact details in chat.";

/**
 * Whether the list refuses this text (a name, or a chat message: `chat`), and why: "list" for anything on it but contact details,
 * "contact" for a link, an email address, a phone number or a handle. All of it is read; a text longer than `max` UTF-16 units is
 * refused unread ("list"), so nothing ever passes that wasn't read (`max` bounds the work for any caller).
 */
function refusal(text: string, max: number, chat: boolean): "list" | "contact" | null {
  if (text.length > max) return "list";
  // ("who're" is "who are", not a word inside it.)
  const said = text.replace(/\bwho['’]re\b/gi, "who are");
  const split = chat ? splitCase(said) : splitName(said);
  let contact = false;
  for (const v of split === said ? [said] : [said, split]) {
    for (const reading of READINGS) {
      const pieces: Pieces[] = [];
      const ws = words(v, reading, pieces);
      const flatText = flat(v, reading);
      if (holds(chat ? NOT_ALLOWED : NAME_LIST, ws, flatText) || across(ws) || swears(ws, pieces)) return "list";
      contact ||= holds(CONTACT, ws, flatText);
    }
  }
  // (Look-alike letters read as Latin ones, so a Cyrillic "о" can't hide a ".com"; digits and symbols stay as typed.)
  const plain = base(said).replace(/./gsu, (c) => LOOKALIKE[c] ?? c);
  const digits = said.normalize("NFKC").replace(/\P{Nd}/gu, "");
  if (NUMBERS.some((n) => digits.includes(n)) || SYMBOLS.some((c) => said.includes(c)) || AGE_RE.test(plain) || (chat && mixedScript(said))) return "list";
  const numberWords = (plain.match(NUMBER_WORDS) ?? []).length;
  if (contact || (chat ? LINK_RE : NAME_LINK_RE).test(plain) || EMAIL_RE.test(plain) || HANDLE_RE.test(plain) || handleNear(plain) || digitCount(said) + numberWords >= PHONE_DIGITS) return "contact";
  return null;
}

/** Why a typed chat message is refused, or null when it may go. */
export function chatRefusal(text: string): string | null {
  if (typeof text !== "string" || !text) return null;
  const why = refusal(text, CHAT_READ, true);
  return why === "list" ? CHAT_NOT_ALLOWED : why === "contact" ? CHAT_NO_CONTACT : null;
}

// ---- Names.

/**
 * A name as people read it, to tell whether two are the same (names.ts): case, accents, spaces and look-alike letters from other alphabets
 * don't count, nor do a small L for a capital I or a zero for an O. Every dash is one mark, and so is every apostrophe. Other digits and
 * symbols count: "Max1" isn't "Maxi", and "Magnus." isn't "Magnus".
 */
export const foldName = (name: string): string =>
  base(name)
    .replace(/./gsu, (c) => LOOKALIKE[c] ?? c)
    .replace(/\s/g, "")
    .replace(/[\p{Pd}\u2212\u2043]/gu, "-")
    .replace(/[\u2018\u2019\u201B\u02BC\u02B9\u02BB\u02BD\u2032\u2035\u0060\u00B4\uA78C]/g, "'")
    .replace(/l/g, "i")
    .replace(/0/g, "o");

/**
 * Characters a name may not have: ones that turn the line around them (direction overrides, embeddings and isolates: "Ann\u202Egnp" shows
 * as "Annpng"), fillers and marks that show as nothing (a name of them looks blank), private-use and broken characters.
 */
const HIDDEN = /[\u202A-\u202E\u2066-\u2069\u115F\u1160\u3164\uFFA0\u2800\u034F\u17B4\u17B5\u{1D159}\p{Co}\p{Cs}]/u;
/**
 * Whether a name has a character that doesn't show or turns the line around (Eric, Dec 3: refused): HIDDEN's, and any invisible
 * format or control character but a joiner inside an emoji sequence (a woman and a laptop as one), a joiner or non-joiner between letters
 * (Persian, Sinhala and Indic scripts write with them: Sinhala's "Sri") and the tags of a flag (🏴 England).
 */
export function hiddenCharacters(text: string): boolean {
  if (HIDDEN.test(text)) return true;
  const rest = text
    .replace(/(?<=\p{Extended_Pictographic}[\p{M}\p{Emoji_Modifier}]*)\u200D(?=\p{Extended_Pictographic})/gu, "")
    .replace(/(?<=\p{L}\p{M}*)[\u200C\u200D](?=\p{L})/gu, "")
    .replace(/(?<=\u{1F3F4})[\u{E0020}-\u{E007F}]+/gu, "");
  return /[\p{Cf}\p{Cc}\u2028\u2029]/u.test(rest);
}
/** A character that shows: a letter, a digit, a symbol or punctuation. */
const VISIBLE = /[\p{L}\p{N}\p{S}\p{P}]/u;

/**
 * Whether a display name may not be shown: the list refuses it, or it has a character that doesn't show or turns the line around.
 * One longer than NAME_READ isn't shown either (no kept name is). (Staff's words are for a name being taken: `isReservedName`.)
 */
export function isBlockedText(text: string): boolean {
  if (typeof text !== "string" || !text) return false;
  return refusal(text, MAX, false) !== null || hiddenCharacters(text);
}

/**
 * A name only HunChess staff may use: "HunChess" (Eric, Nov 27: "hunchess is not allowed in your name anywhere, only I can have that or
 * an admin tagged account") and staff's words (Dec 3: Admin, Moderator, Mod, Staff, Support, System), read as the filter
 * reads names (case, accents, look-alikes, leetspeak; "Hun Chess", "hunch3ss", "ᴀᴅᴍɪɴ", "ModJoe" all count). text-filter-list.ts, STAFF.
 */
export function isReservedName(text: string): boolean {
  if (typeof text !== "string" || !text) return false;
  const name = text.slice(0, MAX);
  if (STAFF_JOINED_RE.test(letters(base(name)).replace(STAFF_ALLOW_RE, ""))) return true;
  const split = splitName(name);
  return [name, split].some((v) => READINGS.some((reading) => words(v, reading).some((w) => STAFF_WORD_RE.test(w) || STAFF_IN_RE.test(w.replace(STAFF_ALLOW_RE, "")))));
}
/** As `repeats`, with l for i too: a small L looks like a capital I ("ADMlN"). */
const staffLetters = (word: string) => [...word].map((c) => (c === "u" ? "[uv]+" : c === "i" ? "[il]+" : `${c}+`)).join("");
const STAFF_JOINED_RE = new RegExp(STAFF.joined.map(staffLetters).join("|"));
const STAFF_IN_RE = new RegExp(STAFF.anywhere.map(staffLetters).join("|"));
const STAFF_ALLOW_RE = new RegExp(STAFF.allow.map(staffLetters).join("|"), "g");
const STAFF_WORD_RE = new RegExp(`^(?:${STAFF.words.join("|")})s?$`);

/** What a profile hears when the name it asked for is refused by the list. */
export const NAME_NOT_ALLOWED = "That name isn't allowed. Pick another one.";
/** …when it asks for a name only HunChess staff may use. */
export const NAME_RESERVED = "That name is kept for HunChess staff. Pick another one.";
/** …when the name has a character that doesn't show or turns the line around (often pasted in by accident). */
export const NAME_HIDDEN = "That name has an invisible character in it. Please type it again.";
/** …when there's no name. */
export const NAME_EMPTY = "Type a name first.";

/**
 * Why a display name can't be taken, or null when it can (Dec 3: one check for every name a player picks). `staff`: an admin, who may
 * use staff's words. The name as it will be kept: accounts.ts `checkName` tidies it first.
 */
export function nameRefusal(name: string, staff = false): string | null {
  if (typeof name !== "string" || !name.trim()) return NAME_EMPTY;
  if (hiddenCharacters(name) || !VISIBLE.test(name)) return NAME_HIDDEN;
  if (refusal(name, MAX, false)) return NAME_NOT_ALLOWED;
  if (!staff && isReservedName(name)) return NAME_RESERVED;
  return null;
}

/** At most 16 characters, never half of an emoji: half a pair and a joiner left at the end go (an emoji sequence keeps its first emoji). */
export const cut16 = (name: string) =>
  name
    .slice(0, 16)
    .replace(/[\uD800-\uDBFF]$/, "")
    .replace(/\u200D$/, "")
    .trim();
/**
 * The name a device asks to sit under in a lobby or a Squads party: spaces tidied, at most 16 characters, else `fallback` ("Player N")
 * when it's empty or can't be taken (nameRefusal).
 */
export function seatName(name: unknown, fallback: string, admin = true): string {
  const typed = cut16((typeof name === "string" ? name : "").replace(/\s+/g, " ").trim());
  // (`admin` false: a device-typed name from someone known not to be staff, so staff's words in it are refused too: isReservedName.)
  return typed && !nameRefusal(typed, admin) ? typed : fallback;
}
