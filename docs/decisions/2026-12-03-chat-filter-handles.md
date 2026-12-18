# Handles after an app's name: fewer false refusals, fewer misses (Dec 3, 2026)

From the delta review of #1211 (D-S1, D-S2, D-N2). The call: an underscore handle needs 4 characters or more and isn't a face
("T_T", "o_o", "T__T"), and a game word run into a number ("game10", "move20", "elo1500") isn't a handle, because "ig" and "dc" are
everyday words in game chat. A dash, arrow or dot between the app and the handle, "@" straight after it, and "<handle> on <app>" now
count. Seat names are cut at 16 the way profile names are (`cut16`), so a seat keeps a whole first emoji.
