# Brief R2: ranked 50 v 50 and Squads on screen (Dec 5)

Opus, effort high (screens with logic), targeted lane, hub lane. #1252 put both ranks live for players (merged Dec 5); Eric: "Everything's
just ranked by default" (notes/RULES.md). The design: docs/ideas/mode-ranks.md section 4 ("On screen") and PR 5's row; the data is in place
(docs/areas/ranked.md "Mode ranks": `GET /api/xp?game=CODE`'s `rank`, `GET /api/ladder?mode=50v50|squads`, the profile's `crowdRank` and
Squads' equivalent, each recent row's `rp`). Build:
- **The 50 v 50 podium:** "— RP · ranks soon" (`Podium.tsx`) becomes your rank and its change ("Gold II – 45 (+18)", "Placement 2/3",
  "No rank change: no other players"), in the same fixed box (nothing shifts: docs/rules/eric.md). Squads' result card the same.
- **The profile card:** the menu's 50 v 50 and Squads entries show that mode's rank, games, 1st places and peak; Recent rows their RP.
- **Home:** the RANKED row's line reads the picked mode's rank.
- **The ladder:** the same page with the mode picked (`?mode=`), the top tiers per mode.
- **The leave lock's warning** (#1252 left it here): where 1 v 1 warns before its lock, these modes warn the same way; the players'
  Handbook's rank and leaving lines per mode (quoted from settings; docs/rules/writing.md).
Mockup first: a still per screen (phone and computer) to notes/assets/mode-ranks-screens/ on claude/director-notes; the director shows
Eric; build on meanwhile. Every key size (`node scripts/key-sizes.mjs`), the sheet in the PR. One focused check per screen in the
existing specs (home-ranked, crowd, squads, profile/ladder). PR body to notes/pr-body-mode-ranks-screens.md. Report.
