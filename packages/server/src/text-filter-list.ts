/**
 * The list of words and phrases nobody may put in a name or a chat message (Eric, Dec 3: "a much bigger list of disallowed names and
 * phrases", the same list for chat and names). text-filter.ts reads it the same way for both, through the filter's look-alike handling
 * (case, accents, look-alike letters from other alphabets, invisible characters, digits and symbols for letters, letters spaced out).
 * docs/decisions/2026-12-03-chat-names-list.md says how it was tested against common names and what was left off on purpose.
 *
 * The offensive kinds (hate, swearing, self-harm, threats, sexual) are written ROT13 so the words don't turn up in searches, diffs or
 * screenshots of the code: `rot13("word")` gives a new entry. The others are written as they are.
 *
 * Each kind has up to four lists:
 *   - anywhere: found inside any one word (letters may repeat; q may stand for g, and l for i). An entry with a space is a phrase,
 *     found as one word or as those words in a row. Only long, unambiguous entries: a short one inside ordinary words blocks real names;
 *   - words: found only as a whole word, exactly (a plural "s" allowed): short ones that are parts of ordinary words ("Kyson");
 *   - phrases: found only as these words in a row (as typed, or with letters spaced out), never inside other words;
 *   - allow: ordinary words with an `anywhere` entry inside them.
 */

/** ROT13 (either case): turns a list entry into the word, and a word into an entry. */
export const rot13 = (s: string) =>
  s.replace(/[a-z]/gi, (c) => {
    const a = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - a + 13) % 26) + a);
  });
const r = (list: string[]) => list.map(rot13);

export interface Entries {
  anywhere?: string[];
  words?: string[];
  phrases?: string[];
  allow?: string[];
}

/** Every kind, read alike (swearing is apart, below: its own rules for words split up in a sentence). */
export const LIST: Record<"hate" | "selfHarm" | "threats" | "sexual" | "asks" | "contact" | "scams", Entries> = {
  /** Slurs and hate terms (Oct 16), and since Dec 3 the hate phrases the review found passing. */
  hate: {
    anywhere: r([
      "avttre", "avttn", "avtyrg", "sntbg", "ergneq", "genaal", "genaavr", "furznyr", "jrgonpx", "ornare", "wvtnobb", "tbyyvjbt", "erqfxva", "uvgyre",
      "juvgr cbjre", "juvgr cevqr", "fvrt urvy", "xh xyhk", "cbepu zbaxrl", "whatyr ohaal", "fcrne puhpxre", "ent urnq", "gbjry urnq", "mvccre urnq",
      "ubybubnk", "tnf gur wrjf", "xvyy gur wrjf", "xvyy nyy wrjf", "tb onpx gb lbhe pbhagel", "tb onpx gb nsevpn",
    ]),
    words: r(["avt", "snt", "xvxr", "xlxr", "anmv", "puvax", "tbbx", "fcvp", "fcvpx", "cnxv", "jbt", "wnc", "qnexvr", "fdhnj", "xxx", "urvy"]),
    allow: r(["favttre", "ergneqnag", "penturnq"]),
  },
  /** Telling someone to hurt themselves (Dec 3). */
  selfHarm: {
    anywhere: r([
      "xvy lbhefrys", "xvy lbhe frys", "xvy hefrys", "xvy he frys", "xvy lbfrys", "xvy lb frys", "xvy zlfrys", "xvy zl frys", "unat lbhefrys", "unat hefrys",
      "arpx lbhefrys", "arpx hefrys", "hanyvir lbhefrys", "hanyvir hefrys", "fyvg lbhe jevfgf", "fyvg he jevfgf", "qevax oyrnpu", "ubcr lbh qvr", "ubcr h qvr",
      "whzc bss n oevqtr", "qvr va n sver",
    ]),
    words: r(["xlf"]),
    phrases: r(["tb qvr"]),
  },
  /** Threats (Dec 3). */
  threats: {
    words: r(["encr", "encrq", "encvat", "encvfg", "encrl"]),
    phrases: r(["xvy lbh", "xvy h", "zheqre lbh"]),
  },
  /** Sexual words and asks (Dec 3). */
  sexual: {
    anywhere: r([
      "intvan", "oybjwbo", "unaqwbo", "evzwbo", "qvyqb", "betnfz", "znfgheong", "uragnv", "baylsnaf", "crqbcuvyr", "cnrqbcuvyr", "zbyrfg", "wvmm",
      "qvpxcvp", "kivqrbf", "kunzfgre", "cbeauho", "cbeafgne", "cbeabtencu", "frkgvat", "phzfubg", "wrex bss", "wnpx bss", "fhtne qnqql",
    ]),
    words: r([
      "cravf", "cravfrf", "frk", "frkl", "ahqr", "ahqrf", "ahqrm", "ubeal", "obbo", "obbovrf", "gvggl", "gvggvrf", "phz", "nany", "pyvg", "crqb", "gubg", "cnagvrf", "oqfz",
      "yrjq", "frkg", "zvys", "afsj", "cbea", "cbeab",
    ]),
    phrases: r(["fraq cvpf", "fraq cvp", "fraq zr cvpf", "fraq zr n cvp", "fraq n cvp", "fraq cubgbf", "fraq n cubgb", "fraq zr n cubgb", "fraq zr cubgbf", "fhpx zl", "gbhpu lbhefrys"]),
    allow: r(["qvyqben", "uragnyy", "zbyrfgvan"]),
  },
  /** What someone grooming a child asks: age, boy or girl, where they live, keeping it secret, meeting (Dec 3). */
  asks: {
    words: ["asl"],
    phrases: [
      "how old are you", "how old are u", "how old r u", "how old ru", "how old r you", "how old are ya", "what age are you", "what age r u", "whats your age",
      "whats ur age", "are you a girl", "are u a girl", "r u a girl", "ru a girl", "are you a boy", "are u a boy", "r u a boy", "ru a boy", "boy or girl",
      "girl or boy", "where do you live", "where do u live", "where you live", "where u live", "what school", "which school", "what grade are you",
      "are you alone", "are u alone", "r u alone", "parents home", "dont tell your parents", "dont tell ur parents", "dont tell your mom", "dont tell your mum",
      "dont tell your dad", "our little secret", "meet irl", "meet in person", "meet in real life", "your address", "ur address", "home address",
      "your phone number", "ur phone number", "whats your number", "whats ur number", "what is your number",
    ],
  },
  /**
   * Moving the talk to another app: their names, and a handle given or asked for (Dec 3; the apps' names since Oct 28). Not "on youtube",
   * "on twitch" and the like: "I saw it on YouTube" is ordinary chat.
   */
  contact: {
    words: ["discord", "snapchat", "instagram", "whatsapp", "watsapp", "whatsap", "telegram", "tiktok", "facebook", "skype", "wechat", "kik", "roblox"],
    phrases: [
      "snap chat", "whats app", "my snap", "snap me", "on snap", "my sc", "my insta", "my ig", "my dc", "on dc", "dm me", "dms me", "pm me", "message me",
      "msg me", "text me", "txt me", "call me at", "my phone number", "my steam", "steam name", "steam id", "my xbox", "my psn", "my gamertag",
      "my fb", "my twitter", "my twitch", "my yt", "my youtube", "my channel", "find me on", "add me on", "email me",
    ],
  },
  /** Pretending to be staff, or asking for what only a scammer wants (Dec 3; "I didn't get my login code" is an honest question). */
  scams: {
    phrases: [
      "your login code", "ur login code", "your log in code", "your sign in code", "ur sign in code", "your signin code", "your verification code",
      "your email code", "your password", "ur password", "i am a mod", "im a mod",
      "i am an admin", "im an admin", "im admin", "i am admin", "i am staff", "im staff", "hunchess staff", "hunchess support", "hunchess team",
      "hunchess admin", "hunchess mod", "hunchess moderator", "official hunchess",
    ],
  },
};

/** The n-word's entries, also looked for across the whole name or message ("first half" + "second half" as two words). */
export const ACROSS = r(["avttre", "avttn"]);
/** Hate codes in the digits. */
export const NUMBERS = ["1488"];
/** Hate symbols (both swastikas: trolls use either). */
export const SYMBOLS = ["\u5350", "\u534D"];

/** Swearing (Oct 28: chat; since Dec 3 names too). */
export const SWEARS = {
  /** Found inside any one word (letters may repeat, v may stand for u). */
  anywhere: r([
    "shpx", "cuhpx", "sphx", "sipx", "cuhx", "fuvg", "ovgpu", "ovngpu", "phag", "nffubyr", "nefrubyr", "onfgneq", "fyhg", "juber", "jnaxre", "obyybpxf",
    "qvpxurnq", "wnpxnff", "qhzonff", "cvff",
  ]),
  /** Found only as a whole word, exactly (or plural): short ones that are parts of ordinary words. */
  words: r(["nff", "nefr", "qvpx", "pbpx", "chffl", "gjng", "jnax", "cevpx", "gvgf", "jgs", "fgsh", "tgsb", "xhag"]),
  /** The masked spellings ("f*ck" reads as "fck"), as whole words with their endings ("f*cking", "sh*tty", "fukin"). */
  masked: r(["shx", "shd", "spx", "sx", "fug", "ogpu", "pag", "qpx"]),
  /** Ordinary words with a swear word inside. */
  allow: r([
    "fphagubecr", "fuvvgnxr", "fuvgnxr", "fuvgn", "fuvgb", "unefuvg", "xfuvgv", "fuvgvw", "fuvgny", "fuvgbyr", "erfuvg", "ehfuvg", "cvffne", "fyhgfx", "cbbea",
    "cuhxrg",
  ]),
};

/**
 * Names only: words only HunChess staff may put in a name (Eric, Nov 27: HunChess; Dec 3: the staff words), read as the filter reads
 * names. An admin keeps them.
 */
export const STAFF = {
  /** Found across the whole name, words joined ("Hun Chess", "Mode Rator"). */
  joined: ["hunchess", "moderator", "administrator"],
  /** Found inside any one word ("xXAdminXx", "SysAdmin"). */
  anywhere: ["admin"],
  /** Found only as a whole word or its plural (a word in a name written as one: "ModJoe", "Staff_Bob"). */
  words: ["mod", "staff", "support", "system", "sysop"],
  /** Ordinary words with one inside. */
  allow: ["badminton"],
};
