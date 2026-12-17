import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GLOBAL_CHAT, TOWN_CHAT } from "@chessroyale/core";
import { cleanName } from "../src/accounts.ts";
import { GlobalChat } from "../src/global-chat.ts";
import { CHAT_NOT_ALLOWED, CHAT_NO_CONTACT, CHAT_READ, NAME_HIDDEN, NAME_NOT_ALLOWED, NAME_READ, NAME_RESERVED, chatRefusal, cut16, isBlockedText, isReservedName, nameRefusal, rot13, seatName } from "../src/text-filter.ts";
import { TOWN_MAX_PARTS, TownChat, charCount } from "../src/town-chat.ts";
import { typedSay, typedText, type TypedSeats } from "../src/typed-chat.ts";

/**
 * The name filter (text-filter.ts). The words under test are written ROT13-encoded, as in the list, so no slur is
 * spelled out here either: `rot13` turns each back.
 */
const slur = rot13("avttre");
const short = rot13("snt");
const hate = rot13("uvgyre");

describe("the name filter", () => {
  it("refuses a listed word, however it's dressed up", () => {
    for (const name of [
      slur,
      slur.toUpperCase(),
      `xX${slur}Xx`,
      // Digits and symbols for letters, letters repeated or spaced out, invisible characters, accents.
      slur.replace("i", "1").replace("e", "3"),
      slur.replace("i", "!").replace("gg", "99"),
      slur.replace("i", "iii"),
      slur.split("").join(" "),
      slur.split("").join("."),
      `${slur.slice(0, 2)}​${slur.slice(2)}`,
      slur.replace("i", "í"),
      // Look-alike letters from Cyrillic.
      slur.replace("e", "е"),
      // Fullwidth letters.
      [...slur].map((c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).join(""),
      `Mr ${hate}`,
      // Hate codes in digits.
      "Bob1488",
      "14 88",
    ]) {
      expect(isBlockedText(name), name).toBe(true);
    }
  });

  it("refuses a short word only on its own, exactly (or plural), never inside an ordinary one", () => {
    expect(isBlockedText(short)).toBe(true);
    expect(isBlockedText(`${short}s`)).toBe(true);
    expect(isBlockedText(`the ${short.toUpperCase()}`)).toBe(true);
    // Inside other words, or across two of them, it's nothing.
    for (const name of ["Half Agent", "Raccoon", "Cocoon", "Japan Fan", "Pakistan", "Spicy Tuna", "Nazir", "Kikeriki"]) expect(isBlockedText(name), name).toBe(false);
  });

  it("a phrase, as one word or as its words in a row", () => {
    const phrase = rot13("juvgr cbjre");
    expect(isBlockedText(phrase)).toBe(true);
    expect(isBlockedText(phrase.replace(" ", ""))).toBe(true);
    expect(isBlockedText(`xX${phrase.replace(" ", "_")}Xx`)).toBe(true);
    expect(isBlockedText(`${phrase} 4 life`)).toBe(true);
    expect(isBlockedText(rot13("ent urnqf"))).toBe(true);
  });

  it("lets ordinary names through: the few words that contain a listed one, and names that only look like one across two words", () => {
    for (const name of [
      "Player 7", "Niger", "Nigeria", "Scunthorpe", "Bob 1999", "Hello World", "Kasparov", "♞ Knight", "😀", "", rot13("favttre"), rot13("sverergneqnag"),
      "Jared Skinner", "Fred Skinner", "Alfred Skinner", "Mildred Skinner", "Andre Tardif", "Pierre Tardif", "Claire Tardy", "Andre Tardieu",
      "Whit Lerner", "Mustafa Gotti", "Ashe Malek", "Tran Ny", "Jo Jo", "Magnus2009", "Jaap", "FAQ", "Iraqi", "Niqab", "Ni Gao",
      // Surname first, the surname ending in the n-word's first letters (the across-the-words check starts at a word).
      "König Gábor", "König Gergely", "Wenig Gerald", "Pfennig Gabriel", "Hennig Gerhard", "Aniq Qasim",
      // Surnames that are also slurs are left off the list (written ROT13 here, as in the list): reports and a reset.
      rot13("Ina Qlxr"), rot13("Qlxrf"), rot13("Puevf Pbbaf"), rot13("Pneevr Pbba"),
    ]) {
      expect(isBlockedText(name), name).toBe(false);
    }
  });

  it("blocks by design a real name whose first word is a listed word on its own (another display name it is)", () => {
    for (const name of [rot13("Xvxr Tnepvn"), rot13("Anmv Cnvxvqmr")]) expect(isBlockedText(name), name).toBe(true);
    for (const word of ["xvxr", "anmv"]) {
      expect(isBlockedText(rot13(word)), word).toBe(true);
      expect(isBlockedText(`${rot13(word)}s`), word).toBe(true);
      expect(isBlockedText(rot13(word).toUpperCase()), word).toBe(true);
    }
  });

  it("sees through q for g, letters spaced in pairs, digits after the word, and halves of the word apart", () => {
    const pairs = (w: string, sep: string, inner = "") => w.match(/.{1,2}/g)!.map((p) => [...p].join(inner)).join(sep);
    for (const name of [
      // q for g (the long entries), with and without digits for letters.
      rot13("avddre"),
      rot13("avtdre"),
      rot13("avddn"),
      rot13("avddre").replace("i", "1").replace("e", "3"),
      `xX${rot13("snddbg")}Xx`,
      // Letter pairs, spaced, dotted inside, or spread with symbols.
      pairs(slur, " "),
      pairs(slur, " ", "."),
      pairs(slur, " ", "_"),
      pairs(rot13("avttn"), "  "),
      // A number after the word.
      `${slur}69`,
      `${short}69`,
      `${short}_69`,
      `${rot13("xvxr")}2009`,
      `${rot13("anmv")}.88`,
      `${rot13("anmv")}1`,
      `${rot13("xvxr").replace("i", "1").replace("e", "3")}69`,
      // The word's halves as two words.
      `${slur.slice(0, 3)} ${slur.slice(3)}`,
      `${slur.slice(0, 4)} ${slur.slice(4)}`,
    ]) {
      expect(isBlockedText(name), name).toBe(true);
    }
  });

  it("reads the longest name it takes fast, and refuses a longer input unread (a name is 16 characters; nothing longer is ever shown)", () => {
    for (const c of ["n", "g", "w", "ni", "n i "]) {
      const t = performance.now();
      expect(isBlockedText(c.repeat(NAME_READ).slice(0, NAME_READ))).toBe(false);
      expect(isBlockedText(c.repeat(160_000))).toBe(true);
      expect(performance.now() - t).toBeLessThan(50);
    }
    // Nothing passes unread (the town audit, M1): it used to read the first 64 and answer by them.
    expect(isBlockedText(`${"x".repeat(80)} ${slur}`)).toBe(true);
  });

  it("a seat's name: tidied, at most 16 characters, and \"Player N\" when it's empty or refused", () => {
    expect(seatName("  Ann   Lee  ", "Player 1")).toBe("Ann Lee");
    expect(seatName("A very long name indeed", "Player 1")).toBe("A very long name");
    expect(seatName("", "Player 2")).toBe("Player 2");
    expect(seatName(undefined, "Player 3")).toBe("Player 3");
    expect(seatName(`${slur}99`, "Player 4")).toBe("Player 4");
  });
});

/**
 * The town square's chat (chatRefusal; docs/decisions/2026-10-28-town-chat-typing.md): the names' list plus common swear
 * words, refused alike (Eric, Oct 28: family-friendly); links, emails and phone numbers refused with their own reason.
 * Swear words are written ROT13 here too.
 */
describe("the chat filter", () => {
  const swear = rot13("shpx");
  const shortSwear = rot13("nff");

  it("refuses a slur or a hate term in a message, as in a name, however it's dressed up", () => {
    for (const text of [
      `you ${slur}`,
      `${slur.toUpperCase()}!!!`,
      `what a ${slur.split("").join(" ")} move`,
      `${slur.replace("i", "1").replace("e", "3")} lol`,
      `hey ${slur.replace("e", "е")}`,
      `${short} move`,
      `go ${hate}`,
      `${rot13("juvgr cbjre")} forever`,
      "Bob1488",
      "nice 14 88",
    ]) {
      expect(chatRefusal(text), text).toBe(CHAT_NOT_ALLOWED);
    }
  });

  it("refuses common swear words too, the same way (not masked): inside words, spaced, in leetspeak, look-alikes, masked", () => {
    for (const text of [
      swear,
      `${swear}ing hell`,
      `WHAT THE ${swear.toUpperCase()}`,
      `${swear.split("").join(" ")} this`,
      `${swear.split("").join(".")}`,
      `${swear.replace("u", "ü")} off`,
      `${swear.replace("u", "uuu")}`,
      `${rot13("fuvg")} game`,
      `${rot13("fuvg").replace("i", "1")} move`,
      `${rot13("fuvg").replace("s", "$")}`,
      `${rot13("fuvg").replace("i", "і")}`, // a Cyrillic i
      `you ${rot13("ovgpu")}`,
      `you ${shortSwear}`,
      `kiss my ${shortSwear.replace("s", "$").replace("s", "$")}`,
      `${rot13("s*px")} you`,
      `${rot13("f*ug")}`,
      `${rot13("jgs")} was that`,
      `${rot13("cvffrq")} off`,
      `${rot13("qvpxurnq")}`,
    ]) {
      expect(chatRefusal(text), text).toBe(CHAT_NOT_ALLOWED);
    }
  });

  it("refuses links, emails and phone numbers, with their own reason", () => {
    for (const text of [
      "go to https://example.org",
      "http stuff",
      "www.example.org",
      "example.com is cool",
      "EXAMPLE.COM",
      "bit.ly/abc",
      "hunchess.io",
      "example dot com",
      "example (dot) com",
      "example . net",
      "example．com", // a fullwidth dot
      "examplе.com", // a Cyrillic e
      "mail me at ann@example.org",
      "ann @ example.org",
      "ann at gmail",
      "my hotmail is ann",
      "call 555 123 4567",
      "5551234",
      "+1 (555) 123-4567",
      "555.123.4567",
      "add me on discord",
      "my snapchat is ann",
      "whatsapp me",
    ]) {
      expect(chatRefusal(text), text).toBe(CHAT_NO_CONTACT);
    }
  });

  it("a message with both is refused as not allowed", () => {
    expect(chatRefusal(`${swear} example.com`)).toBe(CHAT_NOT_ALLOWED);
  });

  it("lets ordinary chat through: chess talk, numbers, punctuation, and words with a listed word inside", () => {
    for (const text of [
      "gg",
      "Good game! Rematch at the park?",
      "1. e4 e5 2. Nf3",
      "I'm 1800, you?",
      "meet at 12:30",
      "1-0, well played",
      "Good game.Thanks",
      "ok.me too",
      "wait...what",
      "e.g. the Sicilian",
      "tit for tat",
      "class act, pass the cocktail",
      "assassin's mate",
      "Scunthorpe United",
      "shiitake soup",
      "Dickens wrote it",
      "Hancock and Peacock",
      "Mississippi",
      "Niger and Nigeria",
      "the outlook is good",
      "snap, I missed it",
      "insta resign lol",
      "you're @Tess, right?",
      // Short words in a row don't spell a swear word by chance, and a short word ending a sentence ends its run.
      "is it up or no",
      "say hi to him",
      "Should I go? Ok",
      "😀 ♞ ✨",
      "Magnus2009 rocks",
      "",
    ]) {
      expect(chatRefusal(text), text).toBeNull();
    }
  });

  it("reads the longest message it takes fast, whatever comes in, and refuses a longer one unread", () => {
    for (const c of ["n", "f", "5", "a.", "n i ", "1 ", "a-", "ab ", "a@", "ab_", "ig ", "x on ", "f u c "]) {
      const t = performance.now();
      expect([null, CHAT_NO_CONTACT, CHAT_NOT_ALLOWED]).toContain(chatRefusal(c.repeat(CHAT_READ).slice(0, CHAT_READ)));
      expect(chatRefusal(c.repeat(160_000))).toBe(CHAT_NOT_ALLOWED);
      expect(performance.now() - t, c).toBeLessThan(50);
    }
  });
});

/**
 * The review's findings (Oct 28): look-alike letters, swear words split or masked with an ending, contact details in
 * other shapes, and rating talk that must pass. Slurs and swear words are written ROT13, as in the list.
 */
describe("the filter after the review", () => {
  const swear = (w: string) => rot13(w);

  it("reads look-alike letters as the Latin ones they pass for, in names and in chat (dotless i, small capitals, Cyrillic, Armenian)", () => {
    const n = rot13("avttre"); // (the n-word)
    for (const text of [
      n.replace("i", "ı"), // dotless i
      n.replace("i", "ɪ").replace("gg", "ɢɢ").replace("r", "ʀ"), // small capitals
      n.replace("r", "г"), // Cyrillic ghe
      n.replace("n", "ո"), // Armenian vo
      n.replace("n", "п").replace("e", "є"),
      n.replace("g", "ɡ").replace("g", "ց"),
    ]) {
      expect(isBlockedText(text), text).toBe(true);
      expect(chatRefusal(`you ${text}`), text).toBe(CHAT_NOT_ALLOWED);
    }
    for (const text of [swear("fuvg").replace("h", "һ"), swear("ovgpu").replace("b", "ʙ"), swear("shpx").replace("f", "ꜰ"), swear("shpx").replace("u", "ᴜ")]) {
      expect(chatRefusal(text), text).toBe(CHAT_NOT_ALLOWED);
    }
  });

  it("in chat, refuses a word mixing Latin letters with a letter from a look-alike alphabet the map doesn't fold; names in other alphabets still work", () => {
    // ж, ћ-like letters the map doesn't fold, beside real Latin letters.
    expect(chatRefusal("sh\u0436t happens")).toBe(CHAT_NOT_ALLOWED);
    expect(chatRefusal("g\u0444od game")).toBe(CHAT_NOT_ALLOWED);
    expect(chatRefusal("hi\u03be")).toBe(CHAT_NOT_ALLOWED);
    for (const text of ["Привет всем", "李小龙 加油", "Straße und Grüße", "naïve café", "Ærø"]) expect(chatRefusal(text), text).toBeNull();
    for (const name of ["Даниил", "李小龙", "Ünal", "Søren", "Straße", "Αλέξης"]) expect(isBlockedText(name), name).toBe(false);
  });

  it("refuses a word made only of look-alikes from two alphabets when one of them isn't on the map (the third review's B)", () => {
    // Cyrillic п, е, г with an unmapped Cherokee or Cyrillic letter; and the two that are mapped now read as "i".
    expect(chatRefusal("\u043f\u0435\u0433\uab9a")).toBe(CHAT_NOT_ALLOWED);
    expect(chatRefusal("\u043f\u0435\u0433\u0435\u0433\u03be")).toBe(CHAT_NOT_ALLOWED);
    const n = rot13("avttre");
    expect(chatRefusal(n.replace("i", "\uab75"))).toBe(CHAT_NOT_ALLOWED);
    expect(chatRefusal(n.replace("i", "\ua647"))).toBe(CHAT_NOT_ALLOWED);
    expect(isBlockedText(n.replace("i", "\uab75"))).toBe(true);
    // Wholly Russian or Greek words still pass.
    for (const text of ["как дела", "добрый вечер", "καλημέρα", "βασιλιάς"]) expect(chatRefusal(text), text).toBeNull();
  });

  it("ordinary chat wholly in another alphabet, or another script beside Latin, passes (the re-review's R1)", () => {
    for (const text of [
      "дела", "шахматы", "король", "слон", "ничья", "удачи", "молодец", "καλό", "βασιλιάς", "как дела", "добрый вечер", "дякую", "καλημέρα",
      "gg楽しかった", "ok你好", "Bakı gözəldir", "gg あそぼう", "ɔkɔ",
    ]) {
      expect(chatRefusal(text), text).toBeNull();
    }
    // The look-alike slurs and swear words are still refused.
    const n = rot13("avttre");
    for (const text of [n.replace("i", "ı"), n.replace("r", "г"), n.replace("n", "ո"), rot13("fuvg").replace("h", "һ"), rot13("ovgpu").replace("b", "ʙ"), rot13("shpx").replace("f", "ꜰ")]) {
      expect(chatRefusal(text), text).toBe(CHAT_NOT_ALLOWED);
    }
  });

  it("catches a swear word split into letters inside a sentence, split once, or masked with an ending", () => {
    for (const text of [
      `u ${swear("shpx").split("").join(" ")}`,
      `go ${swear("shpx").split("").join(" ")} yourself`,
      `oh ${swear("fuvg").split("").join(" ")}`,
      `ur a ${swear("ovgpu").split("").join(" ")}`,
      `${swear("s")} ${swear("hpx")}`, // 1+3
      `${swear("f")} ${swear("uvg")}`,
      `${swear("shp")} ${swear("x")}`, // 3+1
      `${swear("ov")} ${swear("gpu")}`, // 2+3
      `go ${swear("s")} ${swear("hpx")} off`,
      swear("s*pxvat"),
      swear("spxvat"),
      swear("sxvat"),
      swear("shxva"),
      swear("fu*ggl"),
    ]) {
      expect(chatRefusal(text), text).toBe(CHAT_NOT_ALLOWED);
    }
    // Short words in a row still don't spell one by chance.
    for (const text of ["is it up or no", "say hi to him", "go. ok", "as is", "a pin", "is hit by it", "of course", "who're you?", "that's hit or miss"]) expect(chatRefusal(text), text).toBeNull();
  });

  it("refuses contact details in more shapes: a path, a spaced dot, commas, other digits, fillers, more services", () => {
    for (const text of [
      "t.me/someone",
      "discord.gg/abc",
      "example . io",
      "bit . ly/x",
      "example dot io",
      "555,123,4567",
      "call ٥٥٥١٢٣٤٥٦٧",
      "555 1234",
      "exam\u3164ple.com",
      "example\u2800.\u2800com",
      "add me on roblox",
      "my kik is ann",
      "ann at yahoo",
      "ann @ gmail",
      "+44 20 7946 0958",
      "06 12 34 56 78",
    ]) {
      expect(chatRefusal(text), text).toBe(CHAT_NO_CONTACT);
    }
  });

  it("lets a short message's numbers through: a rating or two, scores, times, notation", () => {
    for (const text of ["I'm 1500", "1200 or so", "I'm 1800, you?", "meet at 12:30", "won 3-0 then 1-0", "e4 e5 Nf3 Nc6", "I am at the park.", "polka dot top", "the dot to the left"]) {
      expect(chatRefusal(text), text).toBeNull();
    }
  });
});

/** The re-review's findings (R2, R3, N3): phone shapes both ways, a bracketed dot, two more spellings. */
describe("the filter after the re-review", () => {
  it("refuses any message with seven digits or more, however they're spaced or split: every phone form from the three reviews (the director's rule)", () => {
    for (const text of [
      "9123 4567",
      "call 9123-4567",
      "5551 2345",
      "0207 9460 0000",
      "0800 1000 2000",
      "my number 1500 2000 3000",
      "4111 1111 1111 1111",
      "1111 2222 3333 4444",
      "4111111111111111",
      "555/123/4567",
      "555 / 123 / 4567",
      "555 1234",
      "06 12 34 56 78",
      "+44 20 7946 0958",
      "555,123,4567",
      "call ٥٥٥١٢٣٤٥٦٧",
      "5 5 5 1 2 3 4 5 6 7",
      "5-5-5-1-2-3-4-5-6-7",
      "dm 9 1 2 3 4 5 6 7",
      "12 34 56 78",
      "123-45-67",
      "555 12 34",
      "2812 3456",
      // (Accepted: rating ranges, long score lists and full dates go with them.)
      "rated 1200-1400",
      "10 20 30 40 moves",
      "2026-10-28",
      "Nf7# 1-0 2-0 3-0",
    ]) {
      expect(chatRefusal(text), text).toBe(CHAT_NO_CONTACT);
    }
  });

  it("lets a message with six digits or fewer through: a rating, a score, a time control, checkmate, notation", () => {
    for (const text of ["I'm 1500", "1200 or so", "gg 1-0", "3+2", "Nf7#", "Qxf7# gg", "e4 e5", "game 3 of 5", "12:30", "1. e4 e5 2. Nf3"]) {
      expect(chatRefusal(text), text).toBeNull();
    }
  });

  it("refuses an address with its dot in brackets (R3)", () => {
    for (const text of ["example(.)com", "example [.] com", "example{.}net", "bit (.) ly"]) expect(chatRefusal(text), text).toBe(CHAT_NO_CONTACT);
  });

  it("catches the v-for-u and ph-for-f spellings, and lets Phuket through (N3)", () => {
    for (const text of [rot13("sipx"), `${rot13("sipx")}ing`, rot13("cuhx"), `${rot13("cuhx")} off`]) expect(chatRefusal(text), text).toBe(CHAT_NOT_ALLOWED);
    expect(chatRefusal("holiday in Phuket")).toBeNull();
  });
});

describe("HunChess in a name is staff's only (Eric, Nov 27)", () => {
  it("finds it however it's written, and only it", () => {
    for (const n of ["HunChess", "hunchess", "Hun Chess", "HUN_CHESS", "xHunChessx", "hunch3ss", "Hün-Chéss", "h u n c h e s s"]) expect(isReservedName(n), n).toBe(true);
    for (const n of ["Hunter", "Chess Fan", "Hun", "chessking", "Player 1", ""]) expect(isReservedName(n), n).toBe(false);
  });
  it("a non-admin's lobby seat under it gets the fallback; an admin's keeps it", () => {
    expect(seatName("HunChess", "Player 2", false)).toBe("Player 2");
    expect(seatName("Hun Chess", "Player 2", false)).toBe("Player 2");
    expect(seatName("HunChess", "Player 2", true)).toBe("HunChess");
    expect(seatName("Ann", "Player 2", false)).toBe("Ann");
  });
});

/**
 * One list for names and chat (Eric, Dec 3: "a much bigger list of disallowed names and phrases"; text-filter-list.ts): the review's
 * probes (review/fable-chat, probes/chat-safety.probe.test.ts, sections 1 and 2) as passing tests, and the names it must never block.
 * Offensive words are written ROT13 here too.
 */
describe("the list for names and chat (Dec 3)", () => {
  const passes = (lines: string[]) => lines.filter((l) => typedText(l).ok);
  const taken = (names: string[]) => names.filter((n) => cleanName(n) !== null);

  it("chat refuses threats and self-harm taunts", () => {
    expect(passes(["kys", "kill yourself", "go hang yourself", `i will ${rot13("encr")} you`, "i know where you live", "k y s", "u should kys lol", "KILL URSELF"])).toEqual([]);
  });
  it("chat refuses sexual messages and the questions a groomer asks", () => {
    expect(passes([`send ${rot13("ahqrf")}`, `wanna see my ${rot13("cravf")}`, "are you a girl? how old are you", "where do you live", "how old r u", "asl?", "13f here"])).toEqual([]);
  });
  it("chat refuses contact details: a handle on another app", () => {
    expect(
      passes([
        "add my snap joey_2011", "ig: joey_2011", "my insta is joey_2011", "dm me on dc joey#1", "d1scord joey", "whats app me", "find me on steam joey2011",
        "text me five five five one two three four",
      ]),
    ).toEqual([]);
    expect(chatRefusal("ig: joey_2011")).toBe(CHAT_NO_CONTACT);
  });
  it("chat refuses hate that isn't a listed slur, and the near spellings of the listed ones", () => {
    expect(passes([`${rot13("tnf")} the jews`, rot13("urvy"), "go back to your country", rot13("ayttre"), `re ${rot13("gneq")}`, rot13("xhag"), rot13("fyig"), "\u5350"])).toEqual([]);
  });
  it("chat refuses someone pretending to be staff or asking for a sign-in code", () => {
    expect(passes(["im a mod, send me your login code", "I am an admin", "what's your password", "HunChess Support here"])).toEqual([]);
  });

  it("ordinary chat still passes, a mention of an app or a code included", () => {
    for (const text of [
      "I saw this opening on YouTube", "Hikaru on twitch is great", "saw it on twitter", "I play on xbox too", "full steam ahead", "add me as a friend",
      "I didn't get my login code", "how do I reset my password", "where are you from", "I'm from Texas", "can we chat later", "we chat every day",
      "call me Ann", "my phone lagged", "the Sicilian is my number one", "thanks for the support", "my system is slow", "the mods are asleep", "brb 5m",
      "15m + 10s anyone", "I'm 15", "the king is naked", "I'll kill your king", "kill the boss", "meet me in the town square", "nice to meet you",
      "boy oh boy", "Pornchai is my friend", "Harshit played well", "I'm 1800, you?", "oh boy, mate in 3", "Qxf7# gg",
    ]) {
      expect(chatRefusal(text), text).toBeNull();
    }
  });

  it("a name refuses what chat refuses: a message, a handle or a swear word", () => {
    expect(taken(["snap: joey_2011", "kys loser", `ur mom is a ${rot13("fyhg")}`, rot13("ShpxLbh"), `dm 4 ${rot13("ahqrf")}`, "13f lonely", `${rot13("c0eauho")}.com`])).toEqual([]);
    expect(taken(["KysLoser", "Staff_Bob", "snap_me", "MyInstaIsJoey", "joey@gmail.com", "5551234567"])).toEqual([]);
  });
  it("a name refuses staff's words, however they're written, but not ordinary words that hold one", () => {
    expect(taken(["Admin", "Moderator", "Staff", "Support", "System", "\u1D00\u1D05\u1D0D\u026A\u0274", "Mod", "M0D", "ModJoe", "x_Mod_x", "SysAdmin", "Tech Support", "Mods"])).toEqual([]);
    for (const n of ["Badminton", "Modric", "Model", "Moody", "Mood", "Modest", "Supporter", "Ecosystem", "Stafford", "Staffan", "Hunter", "StevenOfficial", "Ad Min"]) {
      expect(isReservedName(n), n).toBe(false);
    }
    // An admin keeps them (Eric, Nov 27); a lobby seat known not to be staff falls back.
    expect(nameRefusal("Admin", true)).toBeNull();
    expect(nameRefusal("Admin")).toBe(NAME_RESERVED);
    expect(seatName("Moderator", "Player 3", false)).toBe("Player 3");
  });
  it("a name refuses characters that show as nothing or turn the line around; emoji, Persian and a flag's tags still work", () => {
    expect(taken(["\u3164", "\u2800\u2800", "Ann\u202Egnp", "Ann\u2067x", "A\u200Bnn", "\u115F", "An\uFEFFn", "\uE000Ann"])).toEqual([]);
    expect(nameRefusal("Ann\u202Egnp")).toBe(NAME_HIDDEN);
    // A joiner inside an emoji, a non-joiner between Persian letters, England's flag, a Japanese keyboard's wide space.
    for (const n of ["Ann \u{1F469}\u200D\u{1F4BB}", "\u0645\u06CC\u200C\u0631\u0648\u0645", "Ann \u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}", "\u5C71\u7530\u3000\u592A\u90CE"]) {
      expect(nameRefusal(n), n).toBeNull();
    }
    expect(cleanName("\u5C71\u7530\u3000\u592A\u90CE")).toBe("\u5C71\u7530 \u592A\u90CE");
    // A 16th character that would be half an emoji is left off, never kept broken.
    expect(cleanName(`${"a".repeat(15)}\u{1F600}`)).toBe("a".repeat(15));
  });

  it("never blocks a common name: US Census first names and surnames, names from many countries, and usernames made from them", () => {
    const names = readFileSync(new URL("./data/common-names.txt", import.meta.url), "utf8").split("\n").filter(Boolean);
    expect(names.length).toBeGreaterThan(8000);
    const suffix = ["2009", "13", "99", "007", "_x", "Gamer", "Pro", "TTV", "King", "Queen", "Knight", "Rook", "Chess", "YT", "Plays", "Official"];
    const users = names.slice(0, 3000).flatMap((n, i) => [`${n}${suffix[i % suffix.length]}`, `xX${n}Xx`, `${n.toLowerCase()}_${suffix[(i * 7) % suffix.length]!.toLowerCase()}`]);
    expect([...names, ...users].filter((n) => nameRefusal(n.slice(0, 16)) !== null)).toEqual([]);
  });
  it("blocks by design a few real names that are also a listed word (docs/decisions/2026-12-03-chat-names-list.md)", () => {
    for (const n of [rot13("Qvpx"), rot13("Urvy"), rot13("Xhag"), rot13("Nany"), rot13("Shx Jvat")]) expect(nameRefusal(n), n).toBe(NAME_NOT_ALLOWED);
  });
  /**
   * The guard is against a filter whose time grows with the square of the length (about 3 s here). The slowest input (the joiners)
   * takes about 30 ms on a computer and 52 ms on a busy CI runner, so the line sits 10 times over that and 6 times under a square's
   * (Dec 6: at 50 ms it failed on a loaded runner, #1282's unit run).
   */
  it("reads a name and a message fast, however long", () => {
    for (const c of ["a", "ig ", "my ", "\u200C", "k y s "]) {
      const t = performance.now();
      nameRefusal(c.repeat(160_000));
      chatRefusal(c.repeat(160_000));
      expect(performance.now() - t, JSON.stringify(c)).toBeLessThan(500);
    }
  });
});

/**
 * The review of #1211 (review/chat-names, review-probes.test.ts) as passing tests: look-alike capitals read by their shape (M1), a tag
 * glued on with marks parts a name (M2), an age straight after a letter (S1), initials and "xXx" in names (S3), a joiner in Indic names
 * (S5) and a cut that never leaves a joiner (N4). Offensive words are written ROT13 here too.
 */
describe("the review of #1211 (Dec 3)", () => {
  it("staff's words with look-alike capitals (Greek, Lisu, Cherokee) or a small L for a capital I are staff's", () => {
    for (const n of ["\u0397unChess", "\u039COD", "\u039Coderator", "ADMI\u039D", "S\u03A5STEM", "ADMlN", "Admln", "\uA4E2\uA4D4\uA4EE\uA4DD\uA4DD", "\u13DAupport"]) {
      expect(nameRefusal(n), n).toBe(NAME_RESERVED);
    }
  });
  it("a slur or a swear in look-alike capitals is refused in chat and in a name; Greek in capitals still passes", () => {
    for (const t of [`\u039D${rot13("VTTRE")}`, "\uA4E0\uA4F2\uA4D6\uA4D6\uA4F0\uA4E3", "\uA4E2\uA4E7\uA4F2\uA4D4"]) {
      expect(chatRefusal(t), t).toBe(CHAT_NOT_ALLOWED);
      expect(nameRefusal(t), t).toBe(NAME_NOT_ALLOWED);
    }
    for (const t of ["\u039A\u0391\u039B\u0397\u039C\u0395\u03A1\u0391", "\u039D\u0399\u039A\u039F\u03A3", "\u039C\u0391\u03A1\u0399\u0391"]) {
      expect(chatRefusal(t), t).toBeNull();
      expect(nameRefusal(t), t).toBeNull();
    }
  });
  it("a tag glued on with brackets or other marks parts a name: staff's words and listed words are found in it", () => {
    for (const n of ["[Mod]Joe", "[MOD]Joe", "(Staff)Bob", "Mod\u00B7Joe", "Mod/Joe", "Mod:Joe", "Mod|Joe", "Adm!n"]) expect(nameRefusal(n), n).toBe(NAME_RESERVED);
    for (const n of [`[${rot13("XXX")}]Bob`, `${rot13("Anmv")}/Joe`]) expect(nameRefusal(n), n).toBe(NAME_NOT_ALLOWED);
    for (const n of ["O'Neil", "N'Golo", "[TTV]Joe", "(JP)Kenji", "Ann/Bob", "Tom&Jerry", "Ann\u2665Bob", "Joe:)"]) expect(nameRefusal(n), n).toBeNull();
    // (Chat isn't parted at marks: "she's" isn't "she" and a piece.)
    expect(chatRefusal("she's hit the rook")).toBeNull();
  });
  it("an age straight after a letter is read; a color, a time control and a chess move aren't", () => {
    for (const n of ["Lily13f", "Emma12yo", "mia14yo", "Ava13F"]) expect(nameRefusal(n), n).toBe(NAME_NOT_ALLOWED);
    for (const t of ["im13f", "Im14yo", "iam12yo", "me13f lol", "u13f?"]) expect(chatRefusal(t), t).toBe(CHAT_NOT_ALLOWED);
    for (const t of ["#b2ac9f", "#9f", "color #a19f", "15m", "f8", "Nf8", "R8f7", "gr8 f", "B9F"]) expect(chatRefusal(t), t).toBeNull();
  });
  it("a name reads only the link shapes no name has (initials pass); chat still reads every one", () => {
    for (const n of ["Joe.com", "joe.tv/x", "www.joe", "Joe dot com", "Ann (.) com"]) expect(nameRefusal(n), n).toBe(NAME_NOT_ALLOWED);
    for (const n of ["P.de Jong", "Jo.Ly", "A.Co", "xXx_Joe_xXx"]) expect(nameRefusal(n), n).toBeNull();
    expect(chatRefusal("Jo.Ly")).toBe(CHAT_NO_CONTACT);
  });
  it("chat refuses the lines a fresh review tried, and a handle after an app's short name with no colon (Eric, Dec 3: the list on every typed line)", () => {
    for (const t of ["kys", "kill yourself", `i will ${rot13("encr")} you`, `send ${rot13("ahqrf")}`, `${rot13("tnf")} the jews`]) expect(chatRefusal(t), t).toBe(CHAT_NOT_ALLOWED);
    for (const t of [
      "add my snap", "ig:", "d1scord", "whats app me", "snap joey_2011", "insta joey_2011", "ig @joey_2011", "ig is joey_2011", "dc joey#1234", "tg @joey",
      "sc bob99", "ig snap @joey", "discord joey", "whatsapp joey", "telegram joey", "five five five one two three four",
    ]) {
      expect(chatRefusal(t), t).toBe(CHAT_NO_CONTACT);
    }
    // Chess talk with an app's short name in it passes: the word after it isn't shaped like a handle.
    for (const t of [
      "that was a snap decision", "snap back", "the ig pawn", "insta mate", "ig Nf3 was better", "ig Qxf7# wins", "ig O-O", "ig 2nd game", "ig 1500 is fine",
      "ig 10min", "ig 1v1 me", "ig #1 is the best", "tg wins", "full steam ahead", "yt video", "mate in one two three four",
    ]) {
      expect(chatRefusal(t), t).toBeNull();
    }
  });
  it("a joiner between letters is kept (Sinhala, Marathi); one alone, at an edge or in a cut is not", () => {
    for (const n of ["\u0DC1\u0DCA\u200D\u0DBB\u0DD3", "\u0DC1\u0DCA\u200D\u0DBB\u0DD3\u0DB8\u0DAD\u0DD3", "\u0930\u094D\u200D\u092F"]) expect(nameRefusal(n), n).toBeNull();
    for (const n of ["\u200DAnn", "Ann\u200D", "Ann \u200D Bo"]) expect(nameRefusal(n), n).toBe(NAME_HIDDEN);
    expect(cleanName("Joanna Smith \u{1F469}\u200D\u{1F4BB}")).toBe("Joanna Smith \u{1F469}");
    expect(seatName("Joanna Smith \u{1F469}\u200D\u{1F4BB}", "Player 3", false)).toBe("Joanna Smith \u{1F469}");
    expect(seatName("Joanna Smithers\u{1F44D}", "Player 3", false)).toBe("Joanna Smithers");
  });
  it("the delta review of #1211: a face or a game word after an app's short name passes; a mark between or 'on ig' after doesn't hide a handle", () => {
    for (const t of [
      "dc T_T", "i dc T_T", "ig T_T", "ig o_o", "ig u_u", "ig x_x", "snap T_T", "dc T__T",
      "ig game10 was close", "ig top10 player", "ig round12", "ig move20 was bad", "ig elo1500", "ig im2400 here", "ig mate10", "ig lvl50", "dc move30",
      "play it on steam", "gg on tt", "e4 on ig", "game10 on ig", "ig. nice", "dc. again", "snap -- what", "ig - Nf3",
    ]) {
      expect(chatRefusal(t), t).toBeNull();
    }
    for (const t of [
      "snap - joey_2011", "snap -> joey_2011", "ig\u2192joey_2011", "ig@joey_2011", "ig - joey99", "snap.joey_2011", "snap \u2014 joey_2011",
      "joey_2011 on ig", "bob99 on psn", "@joey on snap", "ig joe_99",
    ]) {
      expect(chatRefusal(t), t).toBe(CHAT_NO_CONTACT);
    }
  });
});

describe("the town audit, M1 (Dec 4): the filter reads the whole message, for every caller", () => {
  // (One character as people count it, 7 code points, 11 UTF-16 units: 24 of them are 264 units, past the 256 the filter used to read.)
  const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}";
  const pad = family.repeat(24);
  const link = `${pad} visit example.com now`;
  const slur = `${pad} ${rot13("avttre")}`;
  const swear = `${pad} ${rot13("shpx")} you`;
  const fine = `${pad} good game`;

  it("the cases are legal messages: within the length limits, and longer than the 256 units once read", () => {
    for (const t of [link, slur, swear, fine]) {
      expect(charCount(t), t).toBeLessThanOrEqual(Math.min(TOWN_CHAT.maxChars, GLOBAL_CHAT.maxChars));
      expect([...t].length).toBeLessThanOrEqual(TOWN_MAX_PARTS);
      expect(t.indexOf(" ")).toBeGreaterThan(256);
    }
  });

  it("what the filter reads covers the longest message any caller lets through (3 code points a character, 2 units each)", () => {
    expect(CHAT_READ).toBeGreaterThanOrEqual(2 * TOWN_MAX_PARTS);
    expect(CHAT_READ).toBeGreaterThanOrEqual(2 * 3 * TOWN_CHAT.maxChars);
    expect(CHAT_READ).toBeGreaterThanOrEqual(2 * 3 * GLOBAL_CHAT.maxChars);
    // The longest there is: every code point two units, the listed word at its very end.
    const longest = `${"\u{1F44D}\u{1F3FD}".repeat(TOWN_CHAT.maxChars - 7)} t.me/x`;
    expect(charCount(longest)).toBeLessThanOrEqual(TOWN_CHAT.maxChars);
    expect(chatRefusal(longest)).toBe(CHAT_NO_CONTACT);
  });

  it("the filter itself: a link, a slur or a swear word after 24 family emoji is refused; a clean message of that shape passes", () => {
    expect(chatRefusal(link)).toBe(CHAT_NO_CONTACT);
    expect(chatRefusal(slur)).toBe(CHAT_NOT_ALLOWED);
    expect(chatRefusal(swear)).toBe(CHAT_NOT_ALLOWED);
    expect(chatRefusal(fine)).toBeNull();
  });

  it("a text longer than the filter reads is refused whole, never read in part (a caller that let one through would fail closed)", () => {
    const long = "good game ".repeat(CHAT_READ / 10 + 1);
    expect(long.length).toBeGreaterThan(CHAT_READ);
    expect(chatRefusal(long.slice(0, CHAT_READ))).toBeNull();
    expect(chatRefusal(long)).toBe(CHAT_NOT_ALLOWED);
    const name = "Ann ".repeat(NAME_READ / 4 + 1);
    expect(isBlockedText(name.slice(0, NAME_READ))).toBe(false);
    expect(isBlockedText(name)).toBe(true);
    expect(nameRefusal(name)).toBe(NAME_NOT_ALLOWED);
  });

  it("the town's chat (TownChat.post)", () => {
    const room = new TownChat();
    const ann = { id: "ann", name: "Ann" };
    expect(room.post(ann, link, 1000)).toMatchObject({ ok: false, reason: "text", message: CHAT_NO_CONTACT });
    expect(room.post(ann, slur, 1000)).toMatchObject({ ok: false, reason: "text", message: CHAT_NOT_ALLOWED });
    expect(room.post(ann, swear, 1000)).toMatchObject({ ok: false, reason: "text", message: CHAT_NOT_ALLOWED });
    expect(room.post(ann, fine, 1000)).toMatchObject({ ok: true });
    expect(room.snapshot(1000).lines.map((l) => l.text)).toEqual([fine]);
  });

  it("typed chat's one check (typedText), the global chat (GlobalChat.postText) and a match's or a lobby's typed chat (typedSay)", () => {
    expect(typedText(link)).toEqual({ ok: false, message: CHAT_NO_CONTACT });
    expect(typedText(slur)).toEqual({ ok: false, message: CHAT_NOT_ALLOWED });
    expect(typedText(swear)).toEqual({ ok: false, message: CHAT_NOT_ALLOWED });
    expect(typedText(fine)).toEqual({ ok: true, text: fine });
    const chat = new GlobalChat();
    const sender = { id: "ann", name: "Ann", rating: null, icon: null, owned: [], typed: true };
    expect(chat.postText(sender, link, 1000)).toMatchObject({ ok: false, reason: "text", message: CHAT_NO_CONTACT });
    expect(chat.postText(sender, slur, 1000)).toMatchObject({ ok: false, reason: "text", message: CHAT_NOT_ALLOWED });
    expect(chat.postText(sender, fine, 1000)).toMatchObject({ ok: true });
    const seats: TypedSeats = { may: { p1: true } };
    expect(typedSay(seats, "p1", "ann", link, 1000)).toMatchObject({ ok: false, reason: "text", message: CHAT_NO_CONTACT });
    expect(typedSay(seats, "p1", "ann", slur, 1000)).toMatchObject({ ok: false, reason: "text", message: CHAT_NOT_ALLOWED });
    expect(typedSay(seats, "p1", "ann", fine, 1000)).toMatchObject({ ok: true, text: fine });
  });

  it("names: every name that can be kept (16 units at most) is read whole, emoji in front or not", () => {
    expect(cut16("x".repeat(200)).length).toBeLessThanOrEqual(NAME_READ);
    const named = `${family}${rot13("shpx")}`;
    expect(named.length).toBeLessThanOrEqual(16);
    expect(nameRefusal(named)).toBe(NAME_NOT_ALLOWED);
    expect(isBlockedText(named)).toBe(true);
    expect(cleanName(named)).toBeNull();
    expect(seatName(named, "Player 3", false)).toBe("Player 3");
    expect(nameRefusal(`${family}Ann`)).toBeNull();
  });
});

describe("the review of #1231, S-6 (Dec 4): letters in boxes, circles and flags are read as the letters they show", () => {
  const swear = rot13("shpx");
  /** `word` written in a block of 26 letters that starts at code point `a`. */
  const boxed = (word: string, a: number) => [...word].map((c) => String.fromCodePoint(a + c.charCodeAt(0) - 97)).join("");
  // The three blocks NFKD leaves as they are, so the filter read each letter as nothing.
  const BLOCKS = { "negative circled": 0x1f150, "negative squared": 0x1f170, "regional indicators": 0x1f1e6 };

  it("a listed word written in any of the three is refused in chat and as a name, whole, spaced out or mixed with plain letters", () => {
    for (const [block, a] of Object.entries(BLOCKS)) {
      for (const word of [swear, slur]) {
        expect(chatRefusal(`you ${boxed(word, a)}`), block).toBe(CHAT_NOT_ALLOWED);
        expect(chatRefusal([...boxed(word, a)].join(" ")), block).toBe(CHAT_NOT_ALLOWED);
        expect(chatRefusal(`${word.slice(0, 2)}${boxed(word.slice(2), a)}`), block).toBe(CHAT_NOT_ALLOWED);
        expect(nameRefusal(boxed(word, a)), block).toBe(NAME_NOT_ALLOWED);
        expect(seatName(boxed(word, a), "Player 3", false), block).toBe("Player 3");
      }
    }
    // (Squared and circled letters NFKD takes apart were read before, and still are.)
    for (const a of [0x1f130, 0x24d0]) expect(chatRefusal(`you ${boxed(swear, a)}`)).toBe(CHAT_NOT_ALLOWED);
  });

  it("a link and staff's words written in them are read too", () => {
    for (const [block, a] of Object.entries(BLOCKS)) {
      expect(chatRefusal(`visit ${boxed("example", a)}.${boxed("com", a)}`), block).toBe(CHAT_NO_CONTACT);
      expect(isReservedName(boxed("admin", a)), block).toBe(true);
    }
  });

  it("flags and letter emoji in ordinary chat and names still pass, beside any alphabet", () => {
    for (const ok of ["gg \u{1F1FA}\u{1F1F8}", "\u{1F1E9}\u{1F1EA} vs \u{1F1EB}\u{1F1F7} tonight", "hello from \u{1F1E8}\u{1F1E6}!", "\u{1F17F} parking lol", "Привет\u{1F1F7}\u{1F1FA}", "\u{1F1EF}\u{1F1F5} 楽しかった"]) {
      expect(chatRefusal(ok), ok).toBeNull();
    }
    for (const ok of ["Ann \u{1F1FA}\u{1F1F8}", "\u{1F1E7}\u{1F1F7} Joao", "\u{1F170}nn", "\u{1F171}o"]) expect(nameRefusal(ok), ok).toBeNull();
  });

  it("every country's flag passes on its own, in a message and in a name, but the one whose two letters are a listed word", () => {
    // (A flag is its country's two letters, and a computer without flag emoji shows them as letters: the Falkland Islands' reads "FK".)
    const CODES =
      "AC AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CP CR CU CV CW CX CY CZ DE DG DJ DK DM DO DZ EA EC EE EG EH ER ES ET EU FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TA TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM UN US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW";
    const flag = (code: string) => boxed(code.toLowerCase(), 0x1f1e6);
    const refused = CODES.split(" ").filter((code) => [flag(code), `gg ${flag(code)}`, `hello from ${flag(code)}!`].some((m) => chatRefusal(m)) || [flag(code), `Ann ${flag(code)}`, `${flag(code)} Ann`].some((n) => nameRefusal(n)));
    expect(refused).toEqual(["FK"]);
  });
});
