# A beaten boss's ribbon on his platform, and the difficulty's name centered (Dec 4, 2026)

Eric, Dec 4, on the Boss Battle screen: "I don't like those check marks… put it on that little pedestal that they sit on… wrapped almost
like a banner or like a ribbon, and it's just a green like little thing on the corner." Of three mockups (left edge, right edge, a
hanging banner) he picked the left one without its hanging end: "just the 3D on top part is going to look better."

- **The ribbon** (`BossRibbon.tsx`, `.bs-ribbon`): a plain green band across the left of the platform's top face, drawn in the
  platform's own box, so nothing moves. The round marks are gone from the tiles; a tile's title still says "Beaten on Hard".
- **Our call, when it shows** (`ribbonAt`, unlocks.ts; the director's OK): at the picked difficulty when you've beaten him alone on it or on a harder
  one, since the server keeps only the hardest. A win with no difficulty kept (a raid, a party, the tower) shows it on every
  difficulty, so a beaten boss always has his ribbon. The ribbon has no difficulty color: at 12 px it looked muddy in the mockup.
- **Not changed:** Boss alone's menu keeps its round marks until Eric says otherwise.
- **The centering** (Eric: "VERY HARD… not perfectly centered between the two arrows"): the name is 6.07em wide in a 5.6em box, so
  it ran out to the right by 4 px. The box is 6.2em now and centers its line; each arrow sits 5 px further out.
