# Beta testers get their starting coins from an admin page (Dec 23, 2026)

- Eric: "What's the best way to send this to someone to play test with their own account and 50,000 tokens to start marked internally as a
  beta play tester". (Tokens read as coins.)
- Added: a Testers tab on the admin pages. An admin adds an email, and its account gets the coins once, at once or at its first sign-in.
- **The address matches exactly**, as accounts match theirs, so two "+" addresses are two testers.
- **Paid once per address, ever.** Removing a tester or deleting the account keeps only a hash of the address and that it was paid. The
  ledger op has a random key, so the ledger never leads to the hash.
- **The player isn't told.** Their data download calls the coins an "admin grant" and says, in the same words for everyone, that our notes
  on testing are left out and support will answer about them.
