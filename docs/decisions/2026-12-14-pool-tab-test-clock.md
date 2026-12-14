# The pool tab's test reads its own table (Dec 14, 2026)

From Dec 14 at 12:00 UTC every PR's unit check failed on fairplay-bosses' "Pooled by" test: its cases start at a fixed T0 (Nov 30, 12:00),
the admin page renders at today's date, and at 14 days (`personAfterDays`) the page's "Pooled 14 days or more" block lists them above the
pool table, so the test read that row. The test now reads the pool table only; nothing in the app changed. A lesson line covers it.
