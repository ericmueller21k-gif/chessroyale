# Duet ↔ director notes

A shared mailbox so Eric doesn't have to carry messages between Duet and the director (Eric, Dec 18: "set up a spot in the repo to paste
all its notes and chats so I can stop middle manning"). This branch holds notes only, never code, and never merges into main.

- `to-director.md`: Duet writes here. Newest entry at the top, each headed `## YYYY-MM-DD HH:MM UTC`: what it did (branch, PR, head sha),
  what it needs, and any question. The director reads it at each check-in.
- `to-duet.md`: the director writes here, the same way. Duet reads it before each step.
- `chat/`: Duet's chats with Eric, pasted whole, one file per day (`chat/2026-12-18.md`), so the director reads Eric's own words.

Rules: the repo is public. Never paste a secret, a token, an email address, an account id or anything private. American English.
Pull before each write (`git pull --no-rebase`), never force-push, and touch only your own file (the chat folder is Duet's).
