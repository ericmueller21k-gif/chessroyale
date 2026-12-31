# Rush (working name): the design, version 1 (Dec 31, 2026)

Eric's ask (Dec 30-31): a chess-themed take on **Gearheads** (1996, PC: wind-up toys sent across a board in real time), with cards on top made
from our bosses' powers. His second message decides the shape: "build it closer to how the original game was, since it was simple and fun":
you **scroll through the pieces, pick one, and send it**. Cards are for "executing moves", an extra layer. He wants a playable prototype soon,
against the computer; people later. No coins, no account, no server, nothing saved but on the device.

**What we borrow and what we don't.** Ideas of play are fine to borrow (winding, pushing, turning pieces around, points for getting across).
Never use Gearheads' names, art, sounds, text, arenas or numbers, never look for its files, and never write its name in the repo or the game
(this note is the only place). Every piece here is a chess idea of ours.

## How a battle goes
- One 8 x 8 board from above, you at the bottom. Both sides play at once; there are no turns.
- **Your arrow** sits under one file (theirs over one, and you can see it). Move it by tapping or dragging along the bottom, or with ← →.
- **The tray** under the board holds the 12 pieces; it scrolls sideways (wheel, swipe, or A / D), all of them always available.
- **Hold a piece to wind it; let go to send it** up your arrow's file. Holding pours your **bar** into it notch by notch. A quick tap gives
  one notch. More wind means it walks further; a pawn needs about 5 notches to cross alone. Sliding off drops it and gives the bar back.
- **The bar** refills by itself all the time. A piece of yours that gets across also gives some back.
- **Out of wind** a piece stops, fades for about 6 seconds and goes. A Hand can wind it up again, and a friend behind can still push it.
- **Getting across scores its chess value.** First to **21** wins. After 5 minutes the higher score wins; if tied, the next to cross.
- **Pushing:** pieces of one side touching in a file push together, their push added up; the weaker line walks backward. Even lines stand and
  wear each other down. A piece pushed or turned back over its own edge gives the other side its points.
- **Levels:** both sides go to level 2 at 1:00 and level 3 at 2:15, together. Levels open stronger cards; pieces need no level.

## The 12 pieces (starting numbers are the rules helper's to tune; the characters aren't)
| Piece | Points | What it does | Beats | Loses to |
|---|---|---|---|---|
| Pawn | 1 | Straight, steady, cheap. Stacks well. | Hands, brokers, lone knights | Rook, Fork |
| Passed Pawn (`passer`) | 1 | Very fast, very weak, drifts a file now and then. | Slow pieces, an empty file | Anything it touches, Fork |
| Knight | 3 | Fast and light; hops over the first two pieces in its way. | Rooks, lines of pawns | King's stomp, Jester |
| Bishop | 3 | Diagonal, bounces off the sides, slips past files. | Rooks, kings | Pawn lines it runs into |
| Rook | 5 | Slow, heavy, shoves everything back. Can't be turned. Winds down fast. | Pawns, Jester, Clock | Knights, Bishop, running out of wind |
| Queen | 9 | Slow and costly; breaks what she touches. | Almost anything alone | Rook, two or three pawns with a Clock |
| King | 4 | Walks a step, stops and stomps: pieces near him turn around. | Knights, queens' helpers, stacks | Rook, Bishop |
| Jester | 2 | Wanders; whatever it touches turns around. | Queen, Knight, stacks | Rook, Fork |
| Clock (a chess clock) | 2 | Ticks; bursts when it runs out of wind or is beaten, hurting all around it. A little wind is a short fuse. | Stacks, Queen | Rook shoving it home |
| Hand (a player's hand) | 1 | Winds up every friend it touches, and carries on. | (helps stopped pieces) | Anything |
| Fork | 2 | Electric. What it touches is zapped, and so is every piece of the same kind touching that one. | Stacks of one kind, Passed Pawns | Mixed lines, Rook |
| Pawnbroker (`broker`) | 2 | Slow; leaves a tiny pawn in front of it every few seconds. | Hands, time | Queen, Fork |

Every piece must have at least two answers a player can send in time. Fast is always weak. Nothing wins alone.
Combos should come up by themselves: a Rook with Hands behind it, a Clock behind a line of pawns, a Jester guarding your edge.

## Cards (the layer on top)
- A hand of 3 (max 5) beside the tray; a new card every 12 seconds; played from the same bar; on your arrow's file where it aims.
- Kinds: **action** (a boss's power, now), **passive** (an upgrade that stays, such as tougher pawns), **hero** (a boss or champion drops
  onto the board as a big piece with life, does his thing, and can cross for points).
- Three strengths of a card, by level: **Frost, Mega Frost, Omega Frost**. Level 1, 2, 3.
- Legendary cards are gone for the battle once played (the Stranger's Gravity Well pulls every piece to the middle).
- First set: about **75 cards** made so that 200 is only more rows of data. Every one built only from `CardEffect` parts.
- **Packs:** 10 packs of 5 (3 common, 1 uncommon, 1 rare that is sometimes legendary), then a deck of 20, with "Build it for me". Free, on the
  device, "Open new packs" any time. PLAY without packs uses a ready-made deck.

## Look
Our own pixel figures, drawn like the bosses (`packages/app/src/characters/sprite.ts`: parts, frames, chunky outlines), each piece with a
walk, a push, a hurt, a stopped and a going. A wind-up key on the back shows its wind by how fast it turns. White is yours, black is theirs.
The pieces seen from slightly above, facing up or down the board. HunChess colors: dark page, gold, the wooden board.

## Rules that hold as everywhere
Phone first (thumbs at the bottom), all 8 KEY_SIZES, one still page, no scrolling page. Everything around the board 7 px from it. A box says one
sentence at most. No "pay" or odds words: nothing is bought. 60 frames a second with 40 pieces on the board. American English.
