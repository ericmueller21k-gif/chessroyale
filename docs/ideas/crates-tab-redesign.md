# The Crates tab, redesigned (mockups, Dec 6, 2026)

Eric, Dec 6, on his iPhone: the tab has too much text, a big paragraph at the bottom and about five different fonts. He likes the crate
rows and the coins at the top, and asked for "a simpler but nice, colorful UI ... that matches kind of what we've done", with trimmed
numbers, no explanations and a new background. The admin test grants box stays as it is.

These are mockups only; the app's code is unchanged. Each option is drawn with the app's own stylesheet and pictures (the real crate rows,
key, tokens and coin), at a phone's 390 × 844 and a computer's 1366 × 768, with Eric's crates (Beta Crate × 10, Mythic Crate × 3, Big
Boy's Boss Crate × 1 with 1 bonus) and with nothing to open. Big Boy's row shows his own crate from his shop in the town (the first frame
of its idle), since a separate job is giving each boss crate's row its boss's crate.

Stills are in `mockups/crates-tab/out/` (`<option>-<full|empty>-<phone|computer>.png`, and `A-full-phone-dark.png`). To rebuild them,
run `node mockups/crates-tab/build.mjs`.

## The options

**A, the crate room.** The whole tab is the dark blue room of each crate's own page, so tapping a crate takes you further into the same
room. The numbers sit in three gold-rimmed pills like the purse in the tower shop. The tokens sit in a dark tray. It looks the same in
light and dark mode, as the crate page and the coin pop-up already do.

**B, the arcade card.** The page is a light sky-to-lilac gradient with a faint pixel check. The numbers are on one bright orange-to-purple
scoreboard card, with a picture, a number and a label in each cell. Each section sits on its own white card. Dark mode uses the same
layout in night colors.

**C, the treasure shelf.** The page is warm cream with small pixel confetti. The numbers fit on one slim line. The tokens stand on a
wooden shelf, with each count in a red badge on the coin's corner instead of "× 7" under it.

## My pick: A

A is the style we've already built and Eric already liked: the crate page's room (Dec 2) and the tower shop's gold-on-dark counter. The
tab and the crate page then feel like one place, with no jump from a light page into a dark room. It is also the least new code, because
it reuses the room's colors and the purse's pill and needs no separate dark-mode version. B is the most colorful, but its white cards
around the navy crate rows make a busier page. C is the most compact and playful, but it has the most new pieces to build.

C's count badges on the tokens would also work in A if Eric prefers them there.

## What's removed (in every option)

- The paragraph at the bottom ("Each crate opens with a crate key...").
- The tokens' line ("From boss battles. Spend them on a boss's crate in its shop in the town.").
- "Check Show unowned to see the crates you don't have." The checkbox stays beside "More crates".
- "Crates × 13", because each crate's row already says how many you have.
- The long "Coin boost: off" and "Crate bonus: 15 level-ups left" lines. They become two short pills (or cells) beside the key count,
  each with the picture the Coin Boost Crate and Crate Bonus already use. The coin boost stays visible and greyed while it's off, so
  nothing appears or moves when it turns on.
- Every font but two. The pixel font is used for headings and crate names, and Archivo (the home screen's and the tower shop's font)
  for everything else.

"Nothing to open right now." stays as one line in an empty dashed box, because it tells you what's on the page.

## For Eric to decide

- Which option to build: A, B or C, or a mix (for example A with C's token badges).
- Whether the removed lines need to live somewhere else. The Handbook already covers crates, keys and tokens, so we think nothing is
  lost.
- The tokens shown as "D", "C" and the greyed one in the last row are bosses only admins see; players won't have them.
