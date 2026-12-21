# Brief: the Storm Wizard, made whole (Eric, Dec 21)

Targeted lane. Branch `claude/storm-wizard-2` from `claude/gallant-hamilton-laoi45`. Read rules-common.md, wave-dec21.md, champions-1.md, champion-fx.md, docs/areas/god-king.md,
docs/rules/writing.md; and the Ninja's files (ninja.ts, ninja-lines.ts, ninja-sounds.ts), the pattern for a full champion.

He was the test champion. Eric: "we had a test one, but that's just archaic now." He still has the God King's name, lines and sounds, and simpler animation than the new
ones (stills/champion-reina, -bunny, -baboon show the bar now). Eric likes how he looks: keep his figure and his chromas.

1. **His own name** in the battle (`name: "Storm Wizard"`), so banners and texts say it.
2. **His own lines:** an old battle mage, dry, a little grand, funny now and then. As many for each cue as the God King, the same length limits (no word over 10 letters),
   every one fitting its bubble at all 8 key sizes (`line-fit.mjs`).
3. **His own sounds,** all 16 cues, made in code: thunder, crackle, wind, a deep old voice's grunts with no words. Loudness matched to the Ninja's, cue by cue.
4. **Richer animation:** all 14, each with a move only a storm mage has: his robe and beard in the wind, the staff's crystal gathering a storm, lightning that
   arcs over him, his Last Stand inside a cyclone, his hat knocked off as he falls and put back on as he gets up. The same times, cues, frame and sizes.
5. **His own effects and `cant`,** once the slot is on the base (champion-fx.md): a small storm cloud forms over the square and real branching lightning comes down out
   of it, three times for the strike, with rain and a scorch mark that fades.

**First, the mockup** (GIFs beside the Ninja and the God King, key poses, sounds, lines.md) to `stills/storm-wizard-2`; tell the director the sha.
The same checks as every champion; PR body to notes/pr-body-storm-wizard-2.md. About 3 hours.
