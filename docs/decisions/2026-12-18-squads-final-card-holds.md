# The Squads final's vote card holds its height (Dec 18)

`e2e/squads-play.spec.ts:172` flaked on main (run 50246717115): the last Copy was 6 px below an upright tablet's foot. The card grew 13 px with each teammate's pick (a "thinking…" row 17 px, a row with Copy 30), so the fit check passed or failed by how many bots had picked.

- Each teammate's row is a Copy button's height from the start, so Lock in never moves as picks arrive (nothing shifts) and the fit holds with every Copy showing.
- The final's board on a phone or tablet: `--app-h` − 372 px (652 at 1024 upright); with a one-column card (up to 507 px wide) or 650 px tall and under, − 396 (244 at 640, 268 at a 390 phone's 664 with its bars). A Mercenary final's − 436 now covers a one-column card at any height too; at the key sizes it is unchanged.
- The spec checks Lock in holds its place from the vote's open to after the picks; on the old CSS it fails every time (661 → 674).
