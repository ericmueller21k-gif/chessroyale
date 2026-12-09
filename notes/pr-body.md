## The tower lobby: tap only, and the staff walls (Eric, Dec 8)

**What changed**
- In the Battle Tower's lobby, the clerk's card and the seal's shop open only when you tap the clerk, the seal or their counter. A tap from
  across the room walks you there and then opens it. Walking up opens nothing (`ShopDef.tapOnly`, the lobby only). Other shops are unchanged.
- "Go to the tower" from the chat and a reload put you by the clerk with his card closed.
- Two short walls run from each counter's inner end back to the back wall. Each has a closed staff door and a gold-edged post at its front
  end. Nobody can walk behind the counters (before this, you could walk round behind the clerk by the elevator).
- `side-walls.ts`: the side walls' drawing is shared with the new `innerWall`. The side walls draw as before.

**Player-visible:** the walls (stills in `reports/screenshots/tower-tap-only/`). No card on walk-up in the lobby.

**Checks changed (old → new)**
- `e2e/battle-tower.spec.ts` "the seal's shop": new opening check: walked up to each counter, no card (then the taps as before).
- `e2e/battle-tower.spec.ts` "the clerk's Start…": after the reload, "his card open" → his card closed, then a tap opens it.
- `e2e/tower-party.spec.ts` "the clerk's card…": "Go to the tower" lands by the clerk with his card open → his card closed, then a tap.
- `packages/app/test/tower-floor.test.ts`: new "the staff walls" check (the staff squares are solid, the alcove stays open, only the tower is tap only).

Lane: targeted (ShopRoom is a shared foundation, so CI's e2e runs everything). Run locally: those three e2e tests, the free leave's reload
test, the app tests for the tower and the shops, typecheck.
