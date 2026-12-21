# Brief: Champions, part 1: the God King's figure as a swappable "champion" + the first new one (Dec 21)

Fresh helper. Opus, effort high (a figure's drawing and animation; the `god-king` + `characters` lanes). New branch `claude/champions`
from main. `notes/briefs/rules-common.md` holds. Read docs/areas/god-king.md, bosses.md ("Your pawn", the dock), shop.md, .claude/LESSONS.md.

Eric, Dec 21: "Let's try something, replacing the god king as a purchasable thing, not sure what the names of these guys should be called,
in theory, we can test it by literally just swapping the bare minimum, can keep text lines, and sounds, and menu etc, just wanna change the
sprite. And then we can adjust the sounds and maybe lines. The code should be done in a way where we should be able to seamlessly add new
guys, if it's not already built like that"

**Eric, Dec 21 (on the plan): "Yes we essentially want for now then to be able to be swapped out with essentially no chance it breaks
anything".** So, above all:
- With the God King on (everyone's default), the game is **pixel- and timing-identical** to main: a test that draws every God King anim
  frame through the new path and compares it with main's drawing (same pixels), and every existing god-king/boss spec passes unchanged.
  No check edited.
- A champion can't break a battle: the contract test (above) gates it, and a champion that fails to load or draw falls back to the God
  King silently, never a blank dock or a thrown error.
- The swap touches only what's drawn: no rules, timings, protocol, server, stored data or sizes change. Keep the diff as small as that allows.

**Eric, Dec 21 (later): "Have a helper build a few new guys lets keep the timings the same but swap the sounds and animation. You can do
the wizard first as is, then try to make one that's a ninja with those stick thingies, you can just come up with his animation and sound
swaps, we can swap his text lines too since it should be super easy just keep the lengths roughly equal".** So the registry built here
must carry, per champion: its Character (own animations, the God King's timings), its **sound pack** (same cue names and lengths as
`god-king-sounds.ts`; default: the God King's), its **lines** (same keys as `KING_LINES` in packages/app/src/godKing.ts; default: his) and
its **name** where his name shows (banners, menu title, Handbook mentions if any; default "God King"). The contract test also checks a
champion's sounds (same cues, each within 10% of his length) and lines (same keys and count per key, each line within 25% of the matching
line's length, since the bubbles are sized for his). The Storm Wizard ships with the God King's sounds, lines and name for now (Eric: "the
wizard first as is"); the next helper adds the Ninja as a second champion with all four swapped (notes/briefs/champions-2.md).

Director's calls (record them in one decision note, docs/decisions/2026-12-21-champions.md):
- **Name:** they're **Champions** (the area page already calls him "the crowd's champion"). The God King is the default champion, free,
  always owned. Only the figure changes: his name in menus/banners, lines, sounds, powers, menu, crowns and timings stay the God King's for
  now (Eric: lines and sounds come later, per champion).
- **Each player sees their own champion** on their own screen (a cosmetic, client-only, like the pawn's look): no protocol or server change
  in this part, no other player affected.
- **First new champion: a Storm Wizard** (his powers are bolts: Play move and Strike throw lightning, so a wizard with a staff fits with no
  rule change): an old battle-mage in deep-blue robes with silver trim, a tall pointed hat, a long white beard, a crackling staff whose
  tip is where the bolt leaves (the God King's sword tip). Same 60x60 square, feet bottom center, light from the top left, the house's
  pixel-art style and outline, and the black look recolors his robes only (Eric's rule: everything he shows comes in both colors). If his
  look reads poorly at the dock's size, adjust it and say why.

Do (part 1 = the swap, no purchase yet):
1. **A champion registry** (`packages/app/src/characters/champions.ts`): `CHAMPIONS: Record<ChampionId, Champion>`, each with its
   `Character` (the God King's animation names and lengths as the contract: every anim he has, the same frame timing, so summonMoment,
   commandMoment, cueLead, Last Stand, the dock's measures and every timing stay the same), its bolt point (`KING_TIP`'s point/raised),
   its box and portrait rects, its black recolor, and its sounds/lines pointer (the God King's for now). A unit test that every champion
   matches the contract (same anim names, same total lengths, cue frames at the same times), so a new champion that breaks it fails `npm test`.
   Adding a champion = one file + one registry line; write that recipe on docs/areas/god-king.md.
2. **Every place that draws him reads the current champion** instead of `GOD_KING` directly (GodKing.tsx, BossDock.tsx, BossCharacter.tsx,
   LastStand.tsx, Cosmetics.tsx, the preview, anything else: grep). The choice is one client value (`championOn()`), stored on the device
   for now; part 2 makes it the shop's equipped slot.
3. **Mockup first:** before wiring, draw the Storm Wizard and make a GIF of each animation side by side with the God King's
   (`npm run preview:characters`), push the stills to a `stills/champions` branch and report them to the director, then carry on (don't
   wait). An admin-only switch to try him in the game (e.g. on `/sizes` or the god-king preview), so Eric can see him in a real raid.
4. **Every mode he appears in x every key size** (memory: check-figure-everywhere): find the modes in code (the raid, the Crowd's boss
   final, solo Boss alone, Battle Tower floors, the Last Stand, the dungeon's fights if he's there, anything else), list them in the PR, and
   make the key-size sheet for each with the Storm Wizard on. He keeps the God King's size against your pawn and the boss everywhere.
5. Frame budget: the @perf specs for the boss screen once (drawing changes).

Prove: typecheck, the app unit tests touched, the god-king/boss e2e specs touched, `node scripts/impact.mjs --diff`. Lane: targeted (no
stored data, no coins). Push; PR body to notes/pr-body-champions.md on claude/director-notes. Report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About 2 hours (the drawing is most of it).

Part 2 (a separate xhigh helper later, full lane): a `champion` slot in the shop (bought with coins at a price in `SHOP` settings,
equipped server-side like the board slot, guarded insert as #1597's `wearCopy`), the locker/shop tab, and then per-champion lines and sounds.

## American lines (Dec 21)
Every line is American English, in words and in rhythm: no "shall", no polite "Do" ("Do be careful"), no "quite", "rather", "cross" for mad, "Splendid", "Off you go". Contractions are
normal. A line that teaches says what to do as clearly as the God King's; a joke never takes the instruction's place.
