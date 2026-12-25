# What an update does to a page that's already open (December 24, 2026)

We deploy many times a day, so every open page meets a server newer than itself.

- **An item or champion newer than the page** can't be drawn, so its window says to reload, with a **Reload** button in Done's, Buy's or
  Open's place: an app installed on a phone has no reload of its own. A crate's, the Forge Crate's and the Welcome Chest's reveal then
  shows by itself.
- **A 1 v 1 or Auto Chess search** that meets a server error asks again, 10 times in a row at most. If the server stays down, the
  player is told after about 20 seconds. A paused mode still stops the search at once.
- **The app's styles missing** is treated as its script missing: "Couldn't load the game.", and it loads again by itself.

## The story

The server holds a 1 v 1 search's ask for a couple of seconds, over and over. Each deploy restarted the server under it, and the app took
the failed ask for "Couldn't find a match". No test restarted the server under a search.
