# Brief: Champions, part 3: the Baboon (Dec 21)

Fresh helper, after the Ninja (champions-2.md) has merged. Opus, effort high (drawing, animation, synthesized sounds). New branch
`claude/champion-baboon` from main. `notes/briefs/rules-common.md` holds. Read champions-1.md and champions-2.md (Eric's words, the
no-breakage rule), docs/areas/god-king.md ("Adding a champion"), the champions decision note, LESSONS.md.

Eric, Dec 21: "Let's add a baboon that goes fucking ape shit no pun intended, doesn't actually use English just gibberish"

**Eric, Dec 21 (next message): "A goose with a long neck and a pilot cap and goggles after him, just quacks, no words, these 2 are part of
our silly champions line".** So give each champion a `line` in the registry (the Baboon and the Goose: `"silly"`; the God King, the
Wizard and the Ninja: `"classic"`), for the shop to group them by later; a contract-test check that every champion names one. The Goose
is the next helper's (champions-4.md).

Do, by the recipe (one file + one registry line; if he needs more, fix the recipe, not around it):
1. **The Baboon**: a wild, wiry baboon with a red-and-blue face, bared fangs, a shaggy mane and a pink rear (keep it tasteful, it's a
   pixel figure), in the house style, 60x60, feet bottom center, top-left light; the black look darkens his fur (both colors, Eric's rule).
   **He goes ape**: every animation is his own and frantic, at the God King's exact timing and cue frames: idle (bouncing in place,
   scratching, a sudden hop and chest-thump now and then), the summon/command beats (leaping up, both fists hammering down: the bolt leaves
   from his raised fist at the frame and spot the God King's sword tip does), the strike (a flurry of wild swipes and a two-fist slam on the
   slashes' beats), the Last Stand (screaming, flailing, pounding the ground as the blows land), falling over, the "can't" (an annoyed
   shrug and a head-scratch shake). Big motion and squash-and-stretch, but he stays inside the box the dock sizes the God King by.
   **All 14 of the God King's animations, each his own** (the contract test fails without any one): idle, appear, raise, raised, point,
   slash, lower, leap, lastStand (the save), lastStandAttacked (hit by the blows), fallen (the death: down and out), rise, portrait,
   portraitHurt. Eric, Dec 21: "They all need death animations too like when they do a save and get attacked".
2. **His sounds**: synthesized like `god-king-sounds.ts` (no samples), same cue names and lengths, loudness matched: hoots, screeches,
   chest thumps, a fast "ooh-ooh-AAH" rise for the shout, ground pounds, a grumpy two-note "can't".
3. **His lines are gibberish, never English** (Eric): every `KING_LINES` key, same count per key, each within 25% of the God King's
   matching line's length, made of monkey sounds only ("Ooh ooh!", "HOO-HAA!", "Eek eek eek!", "Aaah-ah-ah!", "Hrrk."), varied so they
   don't all read the same, with the mood of the God King's line carried by punctuation and caps (a warning sounds urgent, a win
   triumphant). No real words, no names. (docs/rules/writing.md applies to English text; for him only American spelling of any sound
   and no tag-on fragments.) His name where the God King's shows: "Baboon" ("The Baboon has fallen").
   **His ten chromas** (Eric, Dec 21: "add 10 chromas to each champion"): read notes/briefs/champion-chromas.md. Build his cloth or coat
   and his trim as their own palette keys. If claude/champion-chromas has merged, add his ten in this PR (the contract test asks for them) and
   put them on the mockup sheet; if it hasn't yet, merge main again before you report and add them then.
4. The contract test passes for him; the God King's path stays pixel- and timing-identical; the Wizard and the Ninja unchanged.
5. Mockup first: a GIF of each anim beside the God King, the Wizard and the Ninja, his sounds as .wav (plus all-in-order.wav), and
   lines.md beside the God King's, pushed to `stills/champion-baboon`; report to the director, then carry on. Then every mode he appears
   in x every key size, as before, with him on. @perf once.

Prove: typecheck, app unit tests touched, the god-king/boss e2e specs, `node scripts/impact.mjs --diff`. Lane: targeted. Push; PR body
to notes/pr-body-champion-baboon.md on claude/director-notes; report to the director (session_01JuCWRvS8s1R844zXALBNfq) with
send_message. About 2 hours.

Eric, Dec 21, on the two colors of each chroma: "I don't think what color you plan [play] matters [...] when you do have a chroma like that, you
can alternate between, like, we'll just call it like primary and like secondary color, and you can just like tap to swap it or something".
So his own look and each chroma have a primary and a secondary palette, chosen by the player and never by the side he plays. Label his sheets so.
Eric wants to see the mockup (GIFs, sounds, chroma sheet) as soon as it's up: report it to the director the moment it's pushed, then carry on.
Before you push his lines, run notes/tools/line-fit.mjs (if it's there): the Ninja had one word spill out of his bubble at 900 x 700.
