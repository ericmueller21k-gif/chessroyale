# Copy sweep: everything players read, in plain sentences with no bloat (Opus, high; copy lane, but judgment-heavy)

**Eric, Dec 1:** "we're over explaining things to the point where it's just like bloat and it just reeks of AI ... we need to do a sweep
... use your own kind of logic here." His example, the privacy policy's chat entry: "Chat is preset lines and emoji, except in the town
square, the global chat and match chat ... what other chats do you think there are? ... we don't need to go into this level of detail
for the fucking chat." And on tag-on fragments ("…, nothing else.", "…, never cheap."): "the number one way to spot AI".

Read `docs/rules/writing.md` (on main once PR #1123 merges; until then `git show origin/claude/chess-first-plain:docs/rules/writing.md`)
and follow it exactly. Branch `claude/copy-sweep` from origin/main (merge main again before you finish).

**Sweep, in this order** (the player sees all of it):
1. The Handbook: `packages/app/src/handbook/content.ts` (every section; Chess first is done in #1123, leave it). Cut each section to
   what a player needs to play, decide and stay safe. Numbers a player acts on stay (time controls, points, ban lengths); internals go.
   Remove repetition across sections (say it once, link to it). Aim: a third shorter or more, with nothing a player needs lost.
2. The privacy policy and terms (`packages/app/src/screens/Legal.tsx` or wherever they now live, and their Handbook sections): keep what
   the law requires (what we collect, why, who sees it, how long, the player's rights, the company and contact), each said plainly and
   once; drop mechanics the law doesn't ask for (line counts, minutes held in memory, which table). Keep every retention promise TRUE:
   shorten it, never change what it promises without checking the code.
3. Screens' own text: settings rows and their sub-lines, empty states, toasts, banners, the queue and lobby lines, result screens,
   tooltips (`packages/app/src/screens`, `components`, `town`). Fix fragments, slogans and over-explaining; leave labels that are fine.
4. Not in scope: characters' lines (written in character on purpose), the internal handbook (`packages/app/internal/`), docs.

**Rules:** don't change what anything means or promises; where a shorter version would drop a fact a player needs, keep the fact. Update
the tests that quote changed text (list every one old → new in the PR body; never weaken a check, only follow the new words). Run
typecheck, the app unit tests, and the e2e specs whose text you changed (phone and desktop). Before/after word counts per Handbook
section in the PR body, and 5 before/after examples Eric can read in a minute. Light lane, but one PR; push at each real step; PR body to
`notes/pr-body.md` (< 40 lines). Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English.
