# A tablet held sideways shows the laptop layout, scaled to fit (Opus, effort high)

Effort high: a layout rule for every screen of the app, and the device check behind it.

**Eric, Dec 7 (~7 p.m. Central), on the 1024 x 768 cell of the Battle Tower mockup:** the tablet sideways "is kind of like the phone
issue ... look at how small the bosses are. That's just no good." Either upright only, or "it automatically forces a ... certain width,
so it'll be ... almost like a widescreen view effect ... we can reuse the same dimensions that we do for a normal laptop."
**Director's call:** the laptop layout scaled to fit, since a web page can't lock an iPad upright and an iPad on a keyboard stand is sideways.

**Eric, Dec 7 (~7:15 p.m. Central), on the call:** "I honestly don't care ... we already know that everything works on the wide screen
size, so I don't care about buttons being smaller." **No mockup stop and no tap-target check:** build it straight away. Look at
1024 x 768 and 1180 x 820 (touch on) on the home screen, the town, a solo boss battle, a three-boss tower floor and the shop; one
still of each for Eric.


**The key-sizes sheet (Eric, Dec 7 ~8:20 p.m. Central):** the sheets still show the old sideways-tablet view. Once this lands, every
sheet's "tablet across" cell must show what a sideways tablet really gets: the laptop layout scaled to the tablet. If the app's own
check (touch, no hover, landscape) already fires under the sheet's emulation (`isMobile`, `hasTouch` in `scripts/key-sizes.mjs`),
the cell shows it for free; confirm it does, and if it doesn't, fix the check or the emulation, never fake the picture. Add a second
sideways tablet (1180 x 820) to `KEY_SIZES` only if it costs no other cell. Write the rule on the key-sizes line in CLAUDE.md's
"Every key size" only if the director says; otherwise in the decision note.

**Build:** one place decides it (a touch device with no hover, landscape, at most laptop width); the rest of the app doesn't know.
Upright tablets and phones don't change. Every key size checked; the 1024 x 768 cell now matches the laptop cell. Decision note
under 250 words; the layout rule written where the area pages keep layout rules; `docs/rules/eric.md` untouched unless the director
says. Lane: targeted, plus the specs that run at the tablet size. PR body in `notes/pr-body.md` ON YOUR BRANCH; push and stop.
Commits end with only `Claude-Session: <your session URL>`. American English.
