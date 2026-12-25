# What an update does to a page that's already open (December 24, 2026)

We deploy many times a day, so every open page meets a server newer than itself.

- **An item or champion newer than the page** can't be drawn, so its window says to reload, with a **Reload** button in Done's, Buy's or
  Open's place: an app installed on a phone has no reload of its own. A crate's, the Forge Crate's and the Welcome Chest's reveal then
  shows by itself.
- **A 1 v 1 or Auto Chess search** that meets a server error asks again, 10 times in a row at most. A server that stays down is told after
  about 20 seconds, where it was at once. A paused mode still stops the search at once.
- **The app's styles missing** is treated as its script missing: "Couldn't load the game.", and it loads again by itself.

## The story

A 1 v 1 search is an ask the server holds for a couple of seconds, over and over. Each deploy restarted the server under it, and the app
took the failed ask for "Couldn't find a match". A dropped connection was asked again; a server error wasn't. No test restarted the server
under a search.
