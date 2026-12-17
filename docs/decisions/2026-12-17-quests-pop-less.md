# Quests and Events pop up less; a green dot says what's new (Dec 17, 2026)

Eric, Dec 17: "The quest thing seems to pop up more times than I'd like ... it doesn't have to come up again just because you've updated.
Put a little thing next to the icon ... a little green indicator light ... both for mobile and desktop ... every 48 hours it can pop up
again ... And the same thing for the events: the events thing can pop up once a week on its own, but that pop-up should never appear
again unless you click on it."

- **Quests** open by themselves only on the XP day's first home visit, at most once per `QUESTS.autoOpenGapHours` (48, was 12), counted
  from its last close or its last opening by itself (so one left open as you leave home holds too). A game that moves a quest no longer
  opens it: the Quests button gets a green dot (home's `.fd-dot`, on the button's top-right corner, over it) on a phone's top bar, the
  town bar and a computer's Daily Quests icon. Opening it any way slides the moves and clears the dot. The `hunchess.quests.noPop`
  switch went with the opening it guarded.
- **Events** open by themselves at most once per `WEEKLY_CUP.popGapDays` (7) after the last time they did, and never for an event you've
  seen, by itself or by a tap (a tap now marks it seen too, without starting the week). The cause of the repeats: the mark was set only
  by the opening by itself, and a new event's sign-up opens about 6 hours after the last one starts, so two could pop the same Saturday.
- **The Events dot:** the same dot on home's Events card while this week's event is new to you (a few lines). Not on a computer's side
  menu: it would keep the Cup's poll running on every page.
- Home's one pop-up a visit and the Item Forger's wait on `quests.settled` are unchanged: when Quests doesn't open, the Forger's shows.
