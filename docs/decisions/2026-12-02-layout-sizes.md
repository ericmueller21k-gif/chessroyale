# The known screen sizes and the layout stills (Dec 2, 2026)

Eric, Dec 2: "we should be able to just fit everything within 4 to 5 different known like ratios." The sizes live in `e2e/viewports.ts`:
small phone 360 × 740, phone 390 × 844, big phone 430 × 932, laptop 1366 × 768 and wide desktop 2048 × 1152 (the director's list, which
replaced the brief's phone on its side because phones are portrait only), plus a tablet at 1024 × 1366 as a sixth, since it cost little.
`npm run stills:layout -- <out>` shoots every main screen at all of them; `reports/layout-audit.md` is the first audit. The file sits in
`e2e/` so specs can import it, and `e2e/areas.json` traces it, so changing a size runs the specs that use it. Nothing uses it yet.
