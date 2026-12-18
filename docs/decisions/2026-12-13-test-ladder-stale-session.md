# The test ladder tells a stale admin session to sign in again (Dec 13, 2026)

**The find (director, Dec 13; Eric: "it's grayed out in settings ... how do I test it?"):** after `ADMIN.sessionHours` (12) the switch's
route answered "Not found", so Settings' switch stayed greyed with no word why.
**The call:** a stale admin session is answered as every other admin route answers it, `staleAdmin` (401 and its "sign in again" line);
anyone else still gets "Not found". Settings shows the server's line under the greyed switch whenever it can't read where it stands.
