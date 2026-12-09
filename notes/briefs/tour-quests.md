# The walkthrough and the Daily Quests popup open at once; the home page sits scrolled sideways (Eric, Dec 8, 10 p.m.)

Eric's screenshot (Windows, Chrome, his gaming PC, a window about 2000 × 1090 CSS px, a fresh guest on the preview):
`notes/assets/tour-quests/eric-dec8.webp` on this branch (claude/director-notes). He sent it without words; what it shows:
1. **Two overlays at once:** the first-time walkthrough ("PLAY, 1 of 13", "Tap anywhere to continue") and the Daily Quests popup
   opened together. The walkthrough's spotlight on PLAY cuts a bright hole through the quests box ("0/2 +300 XP Resets in 5d").
2. **The page looks scrolled sideways:** the left menu is cut off ("ain menu", "ndbook", the logo's "Chess" only), while the fixed
   overlays sit centered on the screen. Eric's rule: no sideways page scroll, ever, and nothing shifts.

**Eric (Dec 8, 10:05 p.m.):** "It just should take priority. So if you're still on the tutorial, the quest shouldn't pop up at all
until you fully click through it or turned it off."

**Job (Opus, high: home screen logic and layout, the hub's lane; read docs/areas/hub.md, `.claude/LESSONS.md`, docs/rules/eric.md):**
1. Overlays one at a time: the quests popup doesn't open by itself while the walkthrough is up; it opens (if still due) once the
   walkthrough closes. Home.tsx already holds `tourUp` (the Cup's popup and WelcomeNotice wait on it); `useQuests(on, busy)` in
   quests.ts. Check the other popups that open by themselves on the home screen (the Cup, the welcome crate, notices) follow one rule,
   and that the walkthrough itself never opens over one already up.
2. Find what makes the home page scroll sideways at Eric's size with the walkthrough (and quests) up: reproduce at 2000 × 1090 and
   1920 × 1080 (check `document.scrollingElement.scrollLeft` and what is wider than the window: the walkthrough's lifted spots, its
   dim layer, a spot scrolled into view, the quests box). Fix the cause so the page never scrolls sideways.
3. Prove it: one focused check in an existing spec (the walkthrough's or the quests'): a fresh guest at 2000 × 1090: the walkthrough
   shows alone, no quests popup until it's closed, `scrollLeft` 0 and no element wider than the window; it fails before the fix.
   Typecheck, the unit tests you touch. A key-sizes sheet with the walkthrough's first slide (`node scripts/key-sizes.mjs`), one still.
4. About five lines in docs/decisions/; hub.md updated; the PR body in notes/pr-body.md (at most 30 lines, checks changed old → new).

Branch: claude/tour-quests from origin/main. Push work in progress at each real step. Commits end only with the `Claude-Session:`
line, no Co-Authored-By. Stills go to `reports/screenshots/tour-quests/` (I move them off). Don't open a PR; send_message the
director (session_01JuCWRuPpvjpkJLcU3sM3cR) with the head and a short summary, then stop. American English.
