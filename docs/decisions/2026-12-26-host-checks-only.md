# The residents' host can check games with no resident playing (Dec 26, 2026)

At the public opening the residents stop playing, but fair play's checks run in the same program, so the host stays.
`RESIDENTS_PLAY` in `wrangler.jsonc` decides: "1" today, "0" for the opening.

- **The program asks the server** at its start whether residents play, and each heartbeat's answer says so too, so turning them back on restarts it. The container's image and environment stay the same.
- **The server refuses residents too,** as in a pause, so an old program can't bring them back. The token keeps the check routes.
- **The launch guard changed:** it asked for an empty `RESIDENTS_CLIENT_ID`, which would have stopped the checks. It now asks for `RESIDENTS_PLAY` "0".
- **Access at launch** must let the residents' token reach `api/admin/residents` through the application `ACCESS_AUD` names, set up first (DEPLOY.md has the order).
- **The purge** of the residents' accounts is a separate job.
