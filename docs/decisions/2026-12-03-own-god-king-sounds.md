# The God King's sounds and START!, ours (Dec 3, 2026)

Eric: "can we see what sounds we still need to pull out that aren't our own creation? So then we can finally say everywhere on the
site that all the sounds were our original creation." Of the code versions, round 2: every God King sound approved ("new" for the
grunts and groan, not the choice cut from his shouts); of START! round 4: "You nailed it… That's perfect."

- Eleven CC0 cuts (Juhani Junkala's 8-bit pack, HaelDB's yells: summon, appear, bolt, hit, cut-in, and the Last Stand's leap, crash,
  slashes, two grunts and groan) and the banners' START! are now made in code: `packages/app/src/characters/god-king-made.ts`,
  played through `madeKing` in `sound.ts` and made ahead in the sound worker as sound turns on (`MADE_KING`). The files, their
  credits, `sounds/banner/` and `scripts/god-king-last-stand-sounds.py` are gone.
- Each copies its old file's measured shape (timing, pitch path, the balance across the range) and is leveled to its A-weighted
  loudest 30 ms as the game played it (`PEAK`). The voices are a buzz through formants with breath and rasp.
- Round 1 cut everything above 6 kHz, as the warning had (Dec 2); Eric heard it as "a muffle … on top of everything". Every sound
  now runs to 18 kHz like the old ones; the game's own gentle 6 kHz softening (`sound.ts`) treats them as it treated the files.
- START! took four rounds. Its hit is smooth noise through falling low-passes (a thick body under 800 Hz, a hiss) with a short
  click, as the old one's was; stepped 8-bit noise made it "an asteroid explosion from an old-school video game".
- Kept: his four shouts (Eric's own voice), `slash.mp3` and `leave.mp3` (made for the game).
