# Four layout fixes, second batch (Dec 23, 2026)

- **84, the Battle Tower's title in a 900 to 1099 px window:** the item you carry covered the floor's number. Now "Floor N"
  and the hearts share a row, and the item has the row under them. Two or three items have 18 px icons and take no width from the title.
- **85, a computer with touch and no mouse (a Windows tablet without its keyboard):** it ignores the viewport tag that makes a sideways tablet's page 1366 px wide, but took its
  768 px frame, which cut the page. The frame now waits for that width.
- **89, an admin's phone:** in solo and the tower, the panel's words start under the testing buttons.
- **Squads' "Next round" (test lobbies):** on a computer it covered the board's number. It now sits between the board and the column.
