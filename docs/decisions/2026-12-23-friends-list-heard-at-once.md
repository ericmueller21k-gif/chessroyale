# The friends list is heard from the first draw (Dec 23, 2026)

The friend bots test showed "Loading…" for 5 s on #1687's run. The list had most likely come: `useFriends` listened only after the paint, so
an answer just before that was never drawn. A player could wait a minute, or longer with no friends.

- `useFriends` listens in a layout effect, as the page is drawn. No timeout changed.
- Other hooks with this gap are unchanged.
