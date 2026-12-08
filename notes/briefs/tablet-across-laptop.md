# A tablet held sideways shows the laptop layout, scaled to fit (Opus, effort high)

Effort high: a layout rule for every screen of the app, and the device check behind it.

**Eric, Dec 7 (~7 p.m. Central), on the 1024 x 768 cell of the Battle Tower mockup:** the tablet sideways "is kind of like the phone
issue ... look at how small the bosses are. That's just no good." Either upright only, or "it automatically forces a ... certain width,
so it'll be ... almost like a widescreen view effect ... we can reuse the same dimensions that we do for a normal laptop."
**Director's call:** the laptop layout scaled to fit, since a web page can't lock an iPad upright and an iPad on a keyboard stand is sideways.

**Mockup first (stop after it; the director shows Eric):** at 1024 x 768 and 1180 x 820 (an iPad Air sideways), touch on: the home
screen, the town, a solo boss battle, a Battle Tower floor of three bosses, the shop. Each one is the laptop layout (1366 wide) scaled
down to the tablet's width, with bars where it doesn't fill. Beside each, today's look. Say the smallest tap target's size in real
pixels after the scale.

**Then build:** one place decides it (a touch device with no hover, landscape, at most laptop width); the rest of the app doesn't know.
Upright tablets and phones don't change. Every key size checked; the 1024 x 768 cell now matches the laptop cell. Decision note
under 250 words; the layout rule written where the area pages keep layout rules; `docs/rules/eric.md` untouched unless the director
says. Lane: targeted, plus the specs that run at the tablet size. PR body in `notes/pr-body.md` ON YOUR BRANCH; push and stop.
Commits end with only `Claude-Session: <your session URL>`. American English.
