# The old town renderer is gone (Dec 31, 2026)

**What:** the renderer the town drew with before the world engine, kept behind `?engine=old` since Dec 7, is taken out: its drawing, its WebGL
painter, its loading by district, its picture service, its grid and sight lines, with their tests and the switches only it read (`engine`,
`ground`, `opaque`, `msaa`, `lighthalf`, `snowcap`, `townreach`, `townpages`).
**Why:** nobody reached it but by the switch, and every visit still loaded and decoded its pictures beside the engine's.
**The same game:** the town looks, plays and sounds as before. Its loading card loses four lines for steps it no longer does.
**Kept:** what the engine, the tutorials and the rooms use of those files, and the baked far copies (nothing loads them now).
