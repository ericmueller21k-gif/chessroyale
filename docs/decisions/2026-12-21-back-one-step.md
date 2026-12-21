# Back goes one screen back (Dec 21, 2026)

Eric, on the shop with a crate open: "This back button should always go one screen back, right now it goes back to homepage."

- Pages were already history steps (Dec 3). The views inside one were not: a crate's page, the boss crate choice, a Welcome Crate's
  page and Friends' "Requests sent and blocked". Each is now a step (`useInnerStep`, `back-steps.ts`) that the top Back and the back
  gesture close first.
- Our call: the shop's tabs are not steps, so Back from any tab leaves the shop. Pop-ups keep their own close.
