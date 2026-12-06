# The last five ride sounds go in (Dec 6, 2026)

**Eric:** "I thought the cricket had a noise why isn't it in the game? Aren't a few riders ready to have them merge?"

**What changed.** Riding Chirp, Alfil's Howdah, Balloon Pup, Big Boy's Buggy and the Paper Crane now play the sounds made for them on
Dec 2. They had been held back for a second listen (`stills/ride-sounds`), and Eric's question is his OK. The files are rendered by
`scripts/ride-sounds.ts --game` from the unchanged recipes, and the test's `WAITING` list is gone.

**Call made.** The cricket's sound plays as it lands on each square (`on: "landing"`), because each one-shot starts with the hop's
soft thud. The Pen Pony and Cheetah Shoes work the same way.
