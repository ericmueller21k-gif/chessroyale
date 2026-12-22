# Layout fixes on the menus and the end pages (Dec 22, 2026)

Eric: "why make boxes bigger instead of just making text smaller?" The director's list from the layout audit, each the smallest fix. My calls:

- **The sign-in page's computer layout starts at 900 px** (was 1024), since the phone's puts the ways in under a tall demo.
- **"Placement 0/5" is "0/5" in a small phone's 1 v 1**, so the names are whole. The queue still says "Placement".
- **The 1 v 1 queue's pawns shrink on short screens** and the puzzle board takes the room; its row of buttons stays in view.
- **The upright tablet's boss result scrolls**, so its board is 320 px (was 260) and its line is whole: the 1 v 1 page's rule (Dec 13).
- **A raid's end page is a little smaller on a computer** than a solo battle's, scaled from its own tallest stack (the Stranger's), with a
  tighter list of dangerous players, so Home is whole at every size.
- **Squads' end page has the gear only where there is no side menu**, as a boss battle's does.
- **Not fixed:** the tower's climb stops if the window crosses 1024 px as you walk to the elevator. The town page is built again there
  (`TownPage.tsx` puts it in another frame), which drops the walk. Keeping one frame at every width, as a match's `GameFrame` does, is a
  bigger change. Continue works again after it.
