# Dec 5 small fixes

- **The result title cleared the gear only by luck.** At 360 px "You resigned" (264 px wide) ran under the gear: titles were sized by letter count, not by the room the gear leaves. Each now keeps its own size wherever it fits between the gear and its mirror, else the size that fits (19.7 px at 360). It's set from the window's width, so it never changes. Pushing the stack below the gear would have moved every title at 360.
- **The God King's line never covers your pawn.** Beside his head it now stands past your pawn, its tail level with his head (`speech-place.ts`).
- Sawyer's corner box uses the shared variables; Hollow's darkness leaves his nudged box; equip saves use `keepalive`.
