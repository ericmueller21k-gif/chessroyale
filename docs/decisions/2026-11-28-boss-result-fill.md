# The boss result fills a tall window (Nov 28, 2026)

Eric, Nov 28, on a big desktop monitor: "this is like fucking miserable ... it should just be the full height here."

What changed: a computer's boss result column scales with the window's height up as well as down (`end-screen.css`, the
`.results-top` zoom: `clamp(0.68, height / 870, 2)`, was capped at 1). 870 is the tallest boss's stack with the page's padding, so that
stack fills any window and shorter ones grow with it, still centered; set from the window, never from the column's content, so nothing
moves as it fills. Check: `e2e/boss-result.spec.ts` "resigned", now also at 2560 × 1440.
