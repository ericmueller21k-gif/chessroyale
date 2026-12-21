# The Abominable Snowman's name in a phone's boss bar (Dec 21, 2026)

The director, from the key sizes: "Abominable S…" is cut off in the smallest phone's boss bar. It was cut on every phone and the upright
tablet: his name needs about 164 px at 15 px, and the bar's name column stops at 130. My call: his column may grow to 170 px where the
bar has room (kits.ts `barNameRoom`), and a name still too long for its column gets a smaller font, half a pixel at a time, only until it
fits (Boss.tsx `BarName`, measured once and after a resize). Every other boss's name already fits, so nothing else changes. Measured: 11 px
at 360 wide, 14 px at 390, his full 15 px from 430 and on every computer.
