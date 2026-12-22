# Layout fixes 3: the walkthrough and the windows (Opus, high)

Read first: `notes/briefs/rules-common.md` (branch claude/director-notes), CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, and the
layout audit: branch `claude/layout-audit`, `layout/AUDIT.md` (findings 33 to 37 and 3: each has its cause, a suggested fix and a picture in
`layout/found/`). Branch: `claude/layout-windows`, from main.
Eric's words: "why make boxes bigger instead of just making text smaller?" Smaller or fewer words before bigger boxes. Nothing hidden,
nothing shifts. His worst fear is "an ugly AI slop fest", so every change is looked at in every key size plus 1536 x 730, light and dark.

Do these, smallest fix that works, one commit each, in this order:
1. **33:** the welcome walkthrough's light lands on the button its words are about, on both tablets, in all 13 steps. Every new player sees this.
2. **34:** "Tap anywhere to continue" never over the logo and icons.
3. **35:** the friends and chat column is dimmed, and takes no clicks, under the locker's preview and delete windows. `claude/layout-pages`
   (its point 11, "Turn on chat" over a dimmed shop window) may fix the same cause: read its diff first, and use its way.
4. **36:** Daily Quests' three "Squad Up" pawns stay inside their frame.
5. **37:** the Weekly Cup window's two boxes as wide as the buttons under them on the small phone.
6. **3, find out only:** windows opened on a scrolled tablet across land off the screen. If the fix is a few lines and moves nothing else, do
   it; if not, tell the director what it takes. Eric cares least about this size.

Other branches are changing `styles.css`, the locker and the shop (`claude/champion-shop`, `claude/layout-pages`, `claude/layout-battle`): touch
only the lines your points need. Light lane. Add one check for point 1 to an existing spec (the light covers its button at each key size);
list every check you change (old → new), and change no guard test in `docs/rules/eric.md`.
Send the director: the sha, `notes/pr-body-layout-windows.md` (at most 40 lines) on claude/director-notes, and `scripts/key-sizes.mjs`
sheets for each point on `stills/layout-windows`. No PR, no waiting on CI. The layout watch looks at it before it merges.
