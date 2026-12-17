# The seal's buy and sell lines (Dec 13, 2026)

**Eric (Dec 11):** about 10 lines for buying and 10 for selling, some general and some about the item ("enjoy your extra pawn"), and
funny ones on a sale ("was there something wrong with this item?").
**The call:** 10 general buy lines, 10 general sell lines, and item lines mixed in (`town/seal-lines.ts`, plain data). A buy or sale that
goes through picks from the general lines plus that item's own, never the line he just said; the God King's one-time hint wins over a
buy's line. `SEAL_HINT` moved into the same file so the e2e reads it without the page. (The list called him a penguin; the shopkeeper is
the harbor seal. The clerk is the penguin.)
