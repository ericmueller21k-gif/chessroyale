import type { TowerItemId } from "@chessroyale/core";
import { championName, championVoice, championWords, theChampion } from "../champion-on.ts";

/**
 * The seal's lines that depend on your climb (Dec 8; town/TowerShop.tsx): plain strings, so the e2e reads them too. His stocked shop's lines
 * are the room's (shops.ts `SHOPS.tower.aside.says`).
 */

/**
 * His line as a climb's start tickets are paid (Eric, Dec 7: "he says like, oh, it's your first time. Here's an extra 100 tickets to get you
 * started"; server tower.ts payStartTickets: your first visit once the climb has won a floor).
 */
export const sealStart = (n: number) => `First time at my counter this climb? Here are ${n} tickets to get you started.`;

/**
 * His line with no climb of yours open and no tower party (Eric, Dec 7: "it shouldn't be showing you anything in the shop ... He can just
 * say like, come back when you've started a run."): the page shows nothing else, his own exception to "nothing hidden".
 */
export const SEAL_CLOSED = "Come back once you've started a climb.";

/**
 * The seal's one hint (Eric, Dec 6: "an easy way, but not obnoxious way, to let people know you tap the king to use it"): in his bubble
 * after the first item used from the God King's menu you buy in a run, never again in that run (server tower-shop.ts sealHint).
 */
export const SEAL_HINT = "Tap your king in a match to use it.";
/** The same with another champion in play: by name, as "your queen" would be the piece. */
export const sealHint = () => (championName() === "God King" ? SEAL_HINT : SEAL_HINT.replace("your king", championVoice().proper ? championName() : `your ${championName()}`));

/**
 * His lines as you buy or sell (Eric, Dec 11: "every time you buy something, you should have a different line, probably like 10 different
 * lines ... It could even be relative. If it's like a pawn piece, he could say, enjoy your extra pawn ... And then same when you sell an
 * item, things like happy to take that back from you, or, was there something wrong with this item? Something kind of funny like that.").
 * Each sale or buy picks from the general lines and that item's own, never the line he just said (`sealBuyLine`, `sealSellLine`). Edit
 * freely: a line is one string.
 */
export const SEAL_BUY: readonly string[] = [
  "Thanks for your purchase! Come back anytime.",
  "Great pickup. That one doesn't stay on the shelf long.",
  "Good choice. I'd have bought it myself if I had thumbs.",
  "Pleasure doing business with you.",
  "Hope that helps you up the tower.",
  "Sold! Try not to lose it on the stairs.",
  "Nice. The bosses won't see that one coming.",
  "Every ticket counts, and you spent yours well.",
  "Wrapped and ready. Well, not wrapped, but ready.",
  "That's a good one. Use it wisely up there.",
];
export const SEAL_SELL: readonly string[] = [
  "Happy to take that back from you.",
  "Was there something wrong with this item?",
  "Back on the shelf it goes. Someone else will love it.",
  "No hard feelings. Tickets are tickets.",
  "I'll give it a little polish and put it out again.",
  "Changed your mind? It happens to the best of us.",
  "Thanks. I'll find it a good home.",
  "A sale's a sale. Pleasure as always.",
  "Hmm, barely used. I can tell.",
  "Got it. Spend those tickets on something you'll use.",
];
/** His lines about the item itself, mixed in with the general ones (an item without its own uses those alone). */
export const SEAL_BUY_ITEM: Readonly<Partial<Record<TowerItemId, readonly string[]>>> = {
  "extra-pawn": ["Enjoy your extra pawn. Treat it nicely and it might make it to the other side."],
  "pawn-pair": ["Two pawns for the price of one item. Enjoy your extra pawns.", "Enjoy your extra pawns. They like to stick together."],
  "extra-time": ["Five more minutes. Take a breath up there."],
  "extra-life": ["Another life for the climb. Let's hope you don't need it."],
  "reinforcement-bishop": ["A bishop on call. He'll come running when things get rough."],
  "comeback-knight": ["The knight's saddled up and waiting for the right moment."],
  "reserve-rook": ["A whole rook in reserve. That's a big help when you're behind."],
  "queens-return": ["The queen herself. Don't tell the other items she's my favorite."],
  "dice-block": ["Roll it and see what you get. No refunds on bad rolls, though."],
  "crystal-ball": ["The crystal ball says you'll win. I may have looked first."],
  freeze: ["Keep that one cold. It works better that way."],
  lullaby: ["The bosses do love a lullaby. Sing it when they're riled up."],
  "sleepy-bosses": ["They'll be yawning through their first few moves. You're welcome."],
  hush: ["Shh. That one works best when nobody knows you have it."],
  roadblock: ["Put that in their way and watch them sulk."],
  "slow-start": ["The bosses will take their time warming up. Make the most of it."],
  get "extra-strike"() {
    return [`One more Strike for ${theChampion()}. ${championWords().He}'ll be pleased.`];
  },
};
export const SEAL_SELL_ITEM: Readonly<Partial<Record<TowerItemId, readonly string[]>>> = {
  "extra-pawn": ["Your extra pawn comes back to me. He'll find another board."],
  "pawn-pair": ["Both pawns back? They'll be happy to be together on my shelf."],
  "extra-life": ["Giving back a whole life? You must be feeling confident."],
  "queens-return": ["You're selling the queen? Bold move. I respect it."],
  "dice-block": ["Didn't like your odds? I'll roll it myself later."],
};

const sealPick = (general: readonly string[], own: readonly string[] | undefined, last: string | null, rand: () => number) => {
  const lines = own ? [...general, ...own] : general;
  const pool = lines.length > 1 ? lines.filter((l) => l !== last) : lines;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
};
/** His line as you buy `id`: one of the general lines or the item's own, never `last` (the line in his bubble). */
export const sealBuyLine = (id: TowerItemId, last: string | null, rand: () => number = Math.random) => sealPick(SEAL_BUY, SEAL_BUY_ITEM[id], last, rand);
/** His line as you sell `id`, the same way. */
export const sealSellLine = (id: TowerItemId, last: string | null, rand: () => number = Math.random) => sealPick(SEAL_SELL, SEAL_SELL_ITEM[id], last, rand);
