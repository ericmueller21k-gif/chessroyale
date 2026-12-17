# Email choices at sign-up (Dec 2, 2026)

Eric asked for a ticked box for account emails and an unticked one for the rest. The director's legal call, with the #1130 review's
fixes (2, 3, 5):

- Two boxes: account, fair play and game updates; events, sponsors and offers. They show wherever the next step can make an account:
  under the ways in once the age question is answered, and with the question a sign-in waits on (a new email or Google account from
  the Sign in view), which every new account passes. They go with the request that makes the account (the code's check, Google's
  start); the account keeps them (`users.email_updates`, `email_offers`) if it never chose.
- Sign-in codes, security notices and fair-play decisions about your account are the service: always sent.
- **The first box starts ticked only in the US** (Cloudflare's country for the request: `/api/auth/config`'s `updatesTicked`), and
  unticked everywhere else. The second never starts ticked.
  - US, CAN-SPAM: opt-out is allowed. Every commercial email needs an unsubscribe link honored within 10 business days and a valid
    physical postal address (a street address, a USPS PO box or a registered private mailbox): Eric gives one before the first.
    While a yes may be a box we ticked, each promotional email says plainly that it's a promotion.
  - Canada, CASL: game updates and offers are commercial messages and need express consent, and the CRTC says a pre-checked box
    isn't express consent (Bulletin 2012-548), so the box starts unticked. Each message to Canada names us with a mailing address
    and a contact and has the unsubscribe link. Before the first, the request under the boxes also says who's asking and that they
    can withdraw, or those players are asked again.
  - The EU and UK: we aren't offered there; an unticked box is what they'd need.
- A choice never made (NULL: accounts from before, a lost request) reads as no. Only a recorded yes gets an email.
- Settings' two rows work for a signed-in account (the PATCH), so the privacy policy's "you can change both in Settings" is true; a
  guest sees them greyed. Its note: we don't send these yet.
- We never share or sell addresses; sponsors' offers come from us.
