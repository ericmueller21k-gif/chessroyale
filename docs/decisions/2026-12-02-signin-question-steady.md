# Sign in's age question keeps Sign in's box (Dec 2, 2026)

The #1130 delta review's Low: when the server asks the age question on Sign in (an email or Google account new to us), the email boxes
under it made the landing's sign-in box taller and pushed the guest button down (+86 px at 390, +102 at 320). eric.md, "nothing shifts".

- **What changed:** in that view Continue joins the month and the year in one row (on its own line where they don't fit), and the
  landing's box keeps unseen room for its two tallest views (Sign up's question, which is Sign in's height, and this question for Google,
  the boxes and "Then pick your Google account again." under it), stacked in the same place (`SignIn`'s `steady`, `Reserve`). Every view
  is then the same size at every width, with no numbers to keep in step with the words.
- **The call:** at 390 px and wider the question fits Sign in's box, so nothing changes there. Narrower, it can't fit without hiding
  something or scrolling inside, so every view gets its room and Sign in has space under its ways in: +15 px at 375, +73 at 360, +89 at
  320. The brief allowed either; a fixed height per width would drift as the words change.
- **Settings and the profile** keep their sign-in box as it was (their question still grows it): they sit in a page that scrolls, and
  the room would leave a blank band under Sign in on a wide computer column. The director's call if they should be `steady` too.
- **For tests:** the unseen copy has no labels and is hidden from roles, but `getByText` finds its words; filter `{ visible: true }`.
