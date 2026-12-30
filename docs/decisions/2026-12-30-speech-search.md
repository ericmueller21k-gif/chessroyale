# A champion's words find their place with far less work (Dec 30)

**What happened.** #1927 (Dec 30) looks for a place over none of a party's teammates before the old search. It looked up to three times a line,
each time laying the box out again at every width and font. On a phone there is rarely such a place, so every line paid for all three. On main,
`hidden-boss-room.spec.ts:138` on the phone went from 3.1 minutes past its 400 s limit, and `silly-fit.spec.ts` "Boss alone" from 1.6 to about
3 minutes. In one container, both together: 4.4 minutes before #1927, 7.2 on main, 4.4 now.

**The cause.** The box's size at a width doesn't depend on what's around it, yet each look measured it again; and widths were measured where
even the shortest box had no room.

**The fix (`speech-place.ts`).**
- `sizesOf`: each size is laid out once in a search, whatever is looked for.
- `firstFit`: a width with no place even for the box's fewest rows isn't laid out at all.
- The teammates' own edge is looked at first. What finds no place there finds none with a gap, so it isn't tried again.

The places are the same as before. No test's time limit was raised.
