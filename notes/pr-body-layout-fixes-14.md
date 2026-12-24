# Layout fixes 14: the champion's words off your row and the newest chat line, and six small ones

Findings 106 to 110 of the layout walk, "Go to inventory" and the weekly's XP.

**What players see**
- **Boss battles with others, phones and the upright tablet:** nothing your champion says covers your row of the players' list, whatever your
  place, or the newest chat line where Chat has room to show one. His box is under your row, else over it. Nothing else moves. On short phones
  the longest tips may lie over Players / Moves / Chat: a tap goes through to the tab (his box is `pointer-events: none`). With Chat open,
  nothing he says rests on the field you type in, its buttons or Send, from the frame you tap Chat. At 320 px wide with teammates, long
  tips touch it by 3 px for 0.1 s as they pop in, and the longest ones are quiet (with Chat open, only the 98-letter one).
- **Welcome window, Go to inventory:** opens the shop's own page, with the side menu on a computer. After a match it is still a layer.
- **The tower's clerk:** his words end as his card opens.
- **Settings:** a link's "›" stays with its last word, in every language.
- **Profile:** Edit name & icon, Open locker and Friends are in one row where the card holds them (not at 360 px and narrower).
- **Boss tokens:** even rows, none left alone.
- **Daily Quests:** the weekly's "+1,500 XP" is 15 px where that leaves 6 px a side, else 13 (12 on a tall 320 to 360 px phone).

No new text. Nothing on record shows Eric asked for any of the seven as they were.

**Checks changed**
- `welcome-crate.spec.ts`: "Go to inventory opens the inventory layer" → "opens the shop's page, and no layer".

**Checks added** (no guard of a rule in eric.md is touched)
- `board-layout.spec.ts`: his longest line and longest tip off your row in places 1 to 3 at three phone sizes, the tabs taking taps.
- `silly-fit.ts`: no line that teaches covers your row, in every battle that spec measures.
- `silly-fit.spec.ts`: Chat tapped mid-line from each tab, then typing: the longest tip off the field and the newest line in every frame,
  at seven phone sizes (seen failing on the code before: 40 px, every frame).
- `welcome-crate.spec.ts`: the last row of tokens at least half as full as the first, at seven widths.

**Tests run here**, with main (45808c1a6) merged in: typecheck, the app's units (4870), and the checks above. On main 324c15459:
`tower-party` (two bots), `hidden-boss-room`, `quests`, 11 of `boss-side` and 12 of the 56 screens of `languages`. All green.

**Looked at:** the eight key sizes, 440 x 786, 1886 x 959 and 1536 x 730, light and dark. Before and after: branch
`stills/layout-fixes-14`. Note: `docs/decisions/2026-12-24-words-off-your-row.md`.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuD6mNxSUbJNmeBCsh
