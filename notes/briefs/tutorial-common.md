# The tutorials: one set of instructions for everyone (Eric, Dec 23)

Read `notes/briefs/rules-common.md` first, then this page, then your own page. Every tutorial works from this page, so they all feel like one thing.

## What Eric asked for, in his words
"Big thing we need to build … a master tutorial … when you make a new account after the initial screen intro thing that highlights each part of the main menu, this thing needs to be sharp as fuck … There's a voice that talks to you, you are dropped into the center of the screen and a single light is beaming down on your blank pawn with your [name] above it. Then suddenly it starts to fully light up and the whole screen is revealed to show the normal chessboard, instead of walking through chess it's simply each mode, so the first mode is 50v50 and it starts by shrinking your pawn down like how the 50v50 voting starts. It then kinda walks you through like saying, this mode is 50v50 we'll get into how it works in a moment, but first put your pawn in the lit up square, (the middle one is glowing to show it's the only one you can choose) then other pawns move and select their votes and just make the middle one always win for this, then the voice says something like 'looks like this game will be xyz etc' continue for the other votes … Then the game starts and same idea, slowly one thing at a time explaining each part of the screen, the scoreboard, powerups, he says something about skipping ahead and then suddenly it's the voting round and it shows seamlessly how the voting works and people are eliminated and continues to explain and slowly walk you through the mode and how it's scored and works … each piece is realistically 3-5 min each."
"After onto the next mode 1v1 ranked, same idea, same style of talking, walks through it all, rank, have the enemy play an impossible move, and he stops and it then explains the anti cheat and safety things built into the game … should also walk you through a boss match explaining in detail how they work, slowly and allowing you to sorta interact with the demo. The battle tower should trigger its own tutorial first time an account walks in, but you can tap a skip message that's lightly flashing on this tutorial to skip w a confirm. Same for all tutorials actually make sure this skip tutorial is the exact same on all tutorials. Should mention autochess but simply say it's an experimental mode and not fully built yet."
"I like the idea of an immersive hands on demo but the decisions are chosen for you … Boss explanation, can even be like 'I don't remember if there's a piece there' and then highlight a hidden square so it's the only one you can move your piece to etc, then the voice explains after what's happening … For completing the tutorial players should get another welcome crate that's non tradeable, it can be like a checklist for each mode like part 2 of 5 completed etc."
Then: "**No not a real voice just mumbling style text on the screen like pikmin in the language of their choice.**"

## The five parts
1. 50 v 50 (3 to 5 min, opens with the beam of light). 2. 1 v 1. 3. Boss Battle (the town walk, then Hollow). 4. Squads. 5. Battle Tower (starts the first time an account walks in; the checklist takes you there). 1 to 4 follow on from each other, each ending on "Next: 1 v 1" or "Finish later". Auto Chess is one line at the end of part 4. Each part is 3 to 5 minutes at an ordinary reader's pace.

## The narrator
- **No recorded or computer voice.** His words type out on screen while he mumbles short made-up syllables, in the spirit of small game creatures that babble. Our own sounds, made in code like every boss's; never a copy of any game's.
- **One narrator, the same everywhere:** no name, no figure, one mumble, one text box, one place on each screen size, one type speed. He's warm, a little playful, never sarcastic. He talks like a friend sitting beside you: whole plain sentences, one idea at a time, under about 90 letters a line. `docs/rules/writing.md` in full; no slogans, no hype.
- **In the player's language:** every line goes through `t()` with keys `tutorial.<part>.<name>` in English, Spanish, Brazilian Portuguese, French, German and Russian (`docs/areas/languages.md`). A longer translation gets smaller text, never a bigger box. The English is settled with the director before anyone translates.
- **The player sets the pace.** A line waits for a tap ("Tap to continue"), or for the one thing it asks for. A tap while it types shows it whole. Nothing times out. Sound off: the same tutorial, silent.
- **Say only what's true.** Check every claim and number against the code or the Handbook, and read numbers from settings, never typed in. Example: not voting puts your pawn with the crowd; it isn't random.

## How each screen is taught
- **The real screens, with a scripted match.** Use the game's own components and rules, so the tutorial changes when the game does. The match behind it is a stand-in on the device: fixed bots, fixed picks, fixed results, the clock stopped or moved by the script. No server match, engine, XP, coins, rank, quest, history or saved game.
- **One thing at a time:** the rest dims, the thing being explained is lit, then one or two lines.
- **Hands on, choices made for you:** when the player acts, the one right square or button glows and only it answers a tap. A tap anywhere else gives that glow a small pulse.
- **Skipping ahead** is said out loud ("Let's skip ahead a little") with one short transition, the kit's.
- **Nothing shifts, nothing hidden** (`docs/rules/eric.md`). The narrator's box never covers what it explains. Everything works at every key size and at 1536 x 730, light and dark, reduced motion too. Load first, then show.

## The skip, the same everywhere
Only the kit draws it: a small "Skip tutorial" in one fixed corner, fading gently in and out (still under reduced motion). A tap asks "Skip this tutorial?" with "Keep going" and "Skip", and says "You can play it any time from the bottom of Settings." Skipping goes on to where the part would have ended. A skipped part isn't ticked and gives nothing. Back and Escape ask the same question.

## The checklist and the prize
"Tutorial: 2 of 5" with the five parts, each played or not, each tappable to play or play again. All five finished gives one more Welcome Crate, once per account, not tradeable, by the server's word. Leaving in the middle keeps finished parts; a part begins again from its start. Accounts that exist already see the checklist and can earn it too; only new accounts are taken in by themselves, after the home walkthrough. Guests have no tutorials.

**Always there to play again (Eric, Dec 23: "make it clear that it's available again anytime from the settings at the bottom to play it again"):** a "Tutorials" row at the bottom of Settings opens the checklist, for every account, finished or not. The player is told so in three places: the skip's question, "Finish later", and the last end card. Playing one again gives nothing new and takes nothing away.

## The kit (built by the kit helper; everyone else only uses it)
`packages/app/src/tutorial/`: the kit at the top, each part in its own folder (`crowd/`, `duel/`, `boss/`, `squads/`, `tower/`). Its shape, so you can write against it before it's pushed (the kit helper may refine it and tells you):

```ts
interface TutorialPart<D> { id: "crowd" | "duel" | "boss" | "squads" | "tower"; open(ctx: TutorialContext): D; steps: readonly Step<D>[]; View: (p: { demo: D }) => VNode }
interface Step<D> {
  id: string;
  say?: string | readonly string[];          // t() keys, one box each
  light?: string | readonly string[];        // `data-tut` names of what's lit; nothing: no dimming
  only?: string;                             // the one `data-tut` that answers a tap; it glows, and the step ends on it
  before?: (demo: D) => void | Promise<void>; // set the scene up
  after?: (demo: D) => void | Promise<void>;  // what the tap does; the step ends when it's done
  skipAhead?: boolean;                       // the kit's transition before this step
}
```
Marking a real screen for the light means adding `data-tut="…"` to it and nothing else. If a real screen must change for a demo, keep it to an optional prop with today's behavior as its default.

`TUTORIAL.live` in settings is **false** until Eric has played them all. Until then only admins see them: `/?tutorial=<part>` opens a part, `&at=<step id>` starts at a step.

## Working together
- The kit is on `claude/tutorial-kit`. Until its first push, write your script and your scripted match. Then merge it into your branch (merge, never rebase) and again when the kit helper says so. Only the kit helper changes the kit; ask that helper through the director.
- **Your script first.** Within your first hour push `notes/tutorial/<part>.md` to `claude/director-notes`: a table of step, what's on screen, what's lit, what he says (English), what the player does; and the reading time in total. Send the director a message. Keep building while it's read: words are cheap to change.
- Then pictures: a phone and 1536 x 730, one per key moment, on `stills/tutorial-<part>`, for Eric.
- Tests: one spec per part that plays it from start to end on phone and desktop by tapping only what glows, plus one that skips it; one unit test that each step's `data-tut` names and `t()` keys exist. New files get a place in `e2e/areas.json`.
- Your branch merges on its own behind the switch. Hand back: sha, title, `pr-body-tutorial-<part>.md`, pictures, what's left out. Don't open the PR.

**Eric, Dec 23, later:** the prize is a **Welcome Chest**, not a crate: one random item per slot, never a ride, not tradeable, opened right away and followed by a short walk through the locker. `claude/tutorial-chest` builds it (`eric-dec23-easier.md`, C); the parts only say "Welcome Chest". The champion's save is coming back in the Battle Tower (B).
