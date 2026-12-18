# Squads clock line: names and clocks never move (Dec 4, 2026)

Eric (Dec 4, two phone stills): "They really shouldn't ever move once they've established their position on the screen... better
we just have empty space between."

The call: the line becomes a three-column grid. Each squad sits outward of a free-seconds pill that keeps one fixed box, and the
drain arrows and Mercenary's Time chip keep their boxes whether shown or not. CSS and markup only, plus one `merc` class on the line.

Why: the line was centered and its children changed width (the pill's text, the arrows), so everything re-centered.

Follow-up (the director, same day, after the PR's run): the arrows' box was a guessed 1.5em, narrower than "▼▼" (20.6 px in a
15.8 px box), and with boxes kept on both sides the line no longer fit a 320 px phone, nor names at 375 to 429 px (it overflowed
there before whenever arrows showed). Now the arrows sit over a hidden "▼▼" in their own column, so the box is the glyphs' own
width in any font. On phones (up to 440 px) the pill is 52 px, the arrows a size smaller, and each squad is its color dot under
the board (its name is in the score line above, as on narrow phones before); under 375 px the clocks are 14 px.
