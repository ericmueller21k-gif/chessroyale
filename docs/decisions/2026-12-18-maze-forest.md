# The token maze's forest and camera (Dec 18, 2026)

Eric, on stills of /dungeon-tokens: "these trees look horrendous ... bigger trees replacing these, as tall as the eye can see ... it
feels like you're actually running through ... it needs to look more like a forest", and "I don't think it should be kind of the same
as the desktop." Page: [dungeon-tokens.md](../areas/dungeon-tokens.md); stills: branch `claude/maze-forest-stills`, `docs/mockups/maze-forest/` (kept off main).

My calls:
- Tall pixel spruces (6 to 8 tiles) on every woods tile within 4 of a path, in a misty sky. A tree in front of a path tile is graded
  low (a drift, a small pine, then low and mid spruces), so nothing hides you, a glowing tile or a minion. Four rows deep, not ten: the
  deeper ones were hidden but still cost the GPU.
- The maze has its own camera (`DUNGEON_TOKENS.cam`). The phone's is high with a long lens, so a slide's far tiles stay about 22 px
  apart and a room still shows about four tiles each side. A lower camera squeezed them to 10 px.
- While a token is picked, the camera eases (no zoom) to the nearby spot that shows the most glowing tiles no tree hides. A tap within
  26 px of a glowing tile takes it.
- The title "Holiday Dungeon" sits on the line's dark backing, so it reads over the trees (the director, from the computer's stills).
