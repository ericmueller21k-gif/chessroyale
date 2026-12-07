# Second Stand stays off in the Battle Tower (Dec 7, 2026)

Eric, Dec 7: "I think we could add the God King save to the shop, to be honest. But the problem with it was that when he used it, he dies
and then he can't use any of his moves. So I do think for now we'll just keep it off in the battle tower completely."

What changed: nothing in the game. The Last Stand still never comes on a tower floor (his Nov 19 rule), and the tower shop's Second Stand
stays `ready: false` in `TOWER_SHOP` (settings.ts), so it never shows. Its line in `docs/areas/battle-tower.md` says it's off, not waiting.
