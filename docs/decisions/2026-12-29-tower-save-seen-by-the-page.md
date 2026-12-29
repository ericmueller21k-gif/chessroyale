# The tower save's test reads what the dock showed (Dec 29, 2026)

Main's run on 24b71512 needed a retry: "the champion saves you on a floor" never saw him getting up.

- He gets up in 0.86 s, and "is back up" shows for 1.2 s (measured). The test looked about once a second, so it could look before and after.
- The page now keeps each thing the dock showed of him, and the test asks for him getting up with those words in that record. The same two
  things are checked, now in the same moment.
