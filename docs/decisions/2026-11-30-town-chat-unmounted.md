# Town chat's scroll handlers after the town has gone (Nov 30, 2026)

/admin/ops listed a client TypeError reading 'scrollHeight' (2 in 7 days, last Nov 28; its row not expanded). The one place that
reads it without checking is TownChat.tsx's `scrolled` and `toFoot` (`scroller.current!`); the chat box is always rendered while
the town is, so it can be missing only once the town has unmounted, from a scroll event already on its way. Both now return when
there's no box. If the error comes back, its row (page, first stack line) names the real place.
