/**
 * The God King's own line for one power, said before his kind's lines (godKing.ts `tricked`, `held`…) the first time he answers that power
 * in a battle (Eric, Dec 23, champion-reacts.ts). Only his: another champion answers with the kind's. Each fits the box of his longest
 * line, with no word over 10 characters.
 */
import type { PowerEventKind } from "@chessroyale/core";

export const KING_POWER_LINES: Readonly<Partial<Record<PowerEventKind, readonly string[]>>> = {
  // Ginger
  freeze: ["Frozen by a cookie. We tell no one."],
  superFreeze: ["That cookie has gone too far!"],
  // Boingo
  pie: ["Is that custard? On my good cape?"],
  spin: ["Which way is up? Never mind. Fight!"],
  // Grex
  spark: ["Who gave the lizard fireworks?"],
  fireproof: ["Fireproof? That is hardly fair."],
  // Hollow
  dark: ["I'm not afraid of the dark. Much."],
  darkBlock: ["Someone light a candle."],
  // Big Boy
  block: ["Toys? In the middle of a war?"],
  bounce: ["No jumping while we fight!"],
  // Sawyer
  split: ["Who saws a pawn in half?"],
  boardsaw: ["That board was an antique!"],
  // Wrangler
  drag: ["Unhand that piece, cowboy!"],
  // Alfil
  tusks: ["Those two pawns are up to something."],
  slam: ["Our pieces are in the sky. Of course."],
  // Chub & Chirp
  hop: ["Did a rabbit just ride a bug over us?"],
  carrots: ["We are fighting over carrots now. Fine."],
  // Smudgy
  camouflage: ["One of those pawns is no pawn."],
  repaint: ["One of ours, painted! The nerve!"],
  // Moo & Moon
  moonbeam: ["Struck by the moon. That's a new one."],
  // Puddles
  plantMany: ["Gardening? Now?"],
  bigCheer: ["Did that hippo just grow a queen?"],
  // Babur
  place: ["A balloon. I have faced worse."],
  hoops: ["I do not jump through hoops."],
  // Folio
  fold: ["Folded like a napkin. How rude."],
  revision: ["You can't just cross that out!"],
  // Timber
  gnaw: ["That beaver ate our pawn!"],
  build: ["Built from scraps? I'm not impressed."],
  // Dash
  slap: ["Slap my clock again. I dare you."],
  scramble: ["Three seconds? I sneeze slower."],
  // Don Dough
  doughRise: ["I think that bread is looking at me."],
  goldPlate: ["All that glitters can still fall."],
  // Chandy
  upgrade: ["The rifle got bigger. Of course it did."],
  shields: ["Hiding behind shields? How brave."],
  // Birdie
  trainSmash: ["Flattened by a toy train. Absurd."],
  birdieFall: ["The bird has armor now. Lovely."],
  // The Stranger
  gravity: ["Nobody drags my army around!"],
  cyclone: ["Three of them now? One was enough."],
  // The Abominable Snowman, Santa, the Hidden Boss
  snowball: ["A snowball? At a god?"],
  sleigh: ["And I was on the nice list!"],
  bullet: ["He hurries because he is afraid."],
};
