# The Hidden Boss room's players box: four rows, no places (Dec 7, 2026)

Eric, Dec 6, from his iPhone: the box listing the room's four players had "that white space" under them, and "we also don't need ...
1, 2, 3, 4. You're all on the same team." Now, in his room only (`hiddenRoom`; other modes unchanged), the box shows no Pos column in
either phase, on a phone, in its full sheet, in the narrow column beside chat or in a computer's table. The space it frees goes to the
names. On a phone the four rows always share the Players box's height under its header (`partyRowFor`), so no empty strip is left. A
player who left keeps their row, so the box never changes during the fight. The text grows with the rows, from 12 to 16 px. The narrow
column beside chat (about 70 px, at 1024 × 768 and 900 × 700) shows the names only, and a tap opens the full table. A box too short for
four 16 px rows shows the rows that fit, as before.
