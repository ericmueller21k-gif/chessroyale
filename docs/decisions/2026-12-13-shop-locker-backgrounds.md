# Shop and Locker backgrounds (Dec 13, 2026)

Eric: "add a different background to the shop and the locker that take the same idea [as the Crates tab], but just change the palette." From
five mockups he picked mint to peach for the Shop and sunrise gold for the Locker ("we'll give it a whirl ... I may decide on changing it").
The Crates tab's fade and 16 px checks, recolored (`.crates-bg-mint`, `.crates-bg-gold` in styles.css), each with a darker version in dark
mode; an empty `.area-backdrop` layer in Shop.tsx paints it, taking no room. The Crates tab keeps its own. Light lane: CSS and one line of markup.
