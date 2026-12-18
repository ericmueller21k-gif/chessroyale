# Home's ranked card: your rank as the end page's row (Dec 13, 2026)

Eric, Dec 13 (a screenshot of "Your rank: Gold II – 19 / Win to climb, lose to drop" above PLAY): "Win to climb, lose to drop" goes; keep
the white card; the emblem on the left, "Gold II" and the rank bar in the rank's color beside it, like mockup B, the same component as the
end screen's. "If you have a better idea of what could go in that spot… go ahead and run with it."

- One component: `BarRow` in `components/EndScreen.tsx` draws the end page's rows and home's (`RankBarRow`, still), the same classes.
- What the bar says: the division's RP of 80 ("19 / 80 RP"); a top tier, or Radiant I past its 80, the bar full and its RP ("1234 RP");
  placements, "Placement" and the games played of five ("2 of 5 games"). "Your rank:" goes too, since the card is only ever yours.
- The panel keeps its one height (54 px), so nothing on home moves. The leaves line above PLAY is unchanged, as Eric said.
