# AntiCheat: a pooled ticket in ranked 1 v 1 waits for nobody (Dec 2, 2026)

The #1139 delta review's D3; the director's call: no wait. A resident in range takes a pooled ticket as it would anyone's (core pairUp:
the longest-waiting first, the closest rating), and two pooled players in line meet as any two players do. The 2 to 8 s setting
(`residentAfterMs`) and the ticket-id hash draw (`residentWaitMs`) are gone. Why: any wait is slower than ranked's measured 0 s median,
and a hash of the ticket id is public (the repo is public), so a player could compute their own floor: both are tells.
