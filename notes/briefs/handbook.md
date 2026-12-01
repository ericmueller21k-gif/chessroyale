# The HunChess Handbook (Opus, high, about 2 hours; the `hub` lane; targeted)

**Eric, Dec 1 (his words, condensed; the screenshot `notes/briefs/eric-wordmark-dec1.jpg`):**
- "combine the how each mode works and put it in the HunChess handbook. That should contain everything. It should even contain the
  legal stuff. There's just way too much bloat in the settings."
- Where: "a link in the settings, but also on the left, and it should be near the top, and then also on desktop, it should be on the
  left menus that are always persistent there."
- First page: our commitment, **Chess first** (the slogan for now): "everything is built within the spirit of chess, the integrity of
  the game. Anything that's fun is outside the scope of the 1v1 ranked mode... we take that very seriously... a ton of things in place
  to protect the integrity of the game, flag cheaters, verify moves." ("world class" can't be claimed: say it in words that are true.)
- Under the **HunChess** wordmark, top left on mobile (desktop too): "a little thing in blue underneath it. It can be small, but just
  says chess first with a little info symbol, and then the whole thing is clickable, and then it brings up the page" (Chess first).
- **™** after HunChess wherever the wordmark shows (no filing needed for ™; never ®).
- "trim down the handbook to just fewer words. I don't want us to explain how we do things, because then people can steal, like the way
  we use Maia and Stockfish together... we can say some basic stuff, like how we have multiple ways of making sure games' integrity is
  protected, and how bosses and our own HunChess bots act like humans but also fall back in place, and server checks" but **not** which
  devices run the engine ("that gives people an edge if they were to cheat"). No exact numbers, no internals. "Somebody could ask another
  Claude to look at our handbook and recreate the game pretty quickly": make it harder. "Condense down, but don't compromise: clear that
  there's a lot that goes into it."
- Copyright page: "remove that... it can just be one line in our legal stuff: is somebody using your likeness or your work, send us an
  email."
- "I still have like mercenary and things in there that we haven't really pushed... we want to hide all of that stuff." Anything not
  live for players (Mercenary, the Auto chess demo, ranks not yet shown, ...) leaves the handbook.

**The job:**
1. **The Handbook** replaces the FAQ screen (`screens/Faq.tsx`, `faq/content.ts`): one screen, sections in order: **Chess first** (first),
   then each live mode, bosses (condensed: what a player needs, no brains or numbers), fair play (what we do, not how), crates and
   items, XP, then **Privacy policy** and **Terms** as its last sections (the full legal text: `screens/Legal.tsx`; /privacy and /terms
   still open those sections directly, they're linked from outside and must keep working), with the copyright line in Terms.
   `/copyright` redirects to that line. Keep the FAQ's deep links working (`onFaq(section)`) by mapping old ids to new sections.
2. **Entry points:** Settings: one row "📖 HunChess Handbook ›" replaces HOW TO PLAY's "How each mode works" and PRIVACY AND TERMS' three
   rows (the walkthrough row stays). The phone's left menu (`FrontMenu.tsx`): Handbook near the top. Desktop's persistent left menu:
   Handbook near the top. The **Chess first ⓘ** line under the wordmark (small, the app's blue/link color, the whole line one tap target
   of at least 44 px tall) opens Handbook → Chess first. Nothing shifts once drawn (CLAUDE.md): the games-played line below keeps its
   own box.
3. **Content (you write it; the director checks it):** Chess first: 120-200 words, plain and confident, true claims only (multi-layered
   protection of ranked games: moves checked, cheating flagged and reviewed by a person, never pay-to-win, ranked kept apart from the
   fun modes). The rest condensed to roughly a third of today's words or less; settings numbers only where a player needs them to play
   (a time control, a cost), never internals (engine depths, thresholds, sample sizes, which device checks what, Maia). The legal
   sections keep every fact the privacy policy must state (what's kept, why, how long, rights): trim wording, not facts.
4. **Admins only:** anything an admin needs that leaves the handbook (test switches, shelved modes) stays where admins see it, never
   for players.

**Prove it:** the Handbook's e2e (open from each entry point; Chess first first; /privacy and /terms land on their sections; an old FAQ
deep link lands on its new section; Mercenary not mentioned); the touched specs (FAQ, settings, legal, home); typecheck and app unit
tests. Stills for Eric: phone home top (wordmark ™ + Chess first ⓘ), the Handbook's Chess first page (phone), Settings (phone), desktop
with the left menu. If a guard in `docs/rules/eric.md` names the FAQ or settings rows, keep its intent and say so in the PR body; stop and
report if it would have to change.

**Finish:** push to `claude/handbook` at each real step; decision note (about ten lines: Eric's words, the calls); `docs/areas/hub.md`
(and any page naming the FAQ) updated. PR body to `notes/pr-body.md` on your branch (under 40 lines). Stills on `stills/handbook`, not
in the repo. Don't open the PR or wait on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English.
Never name the Hidden Boss.
