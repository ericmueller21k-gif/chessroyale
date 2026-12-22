# Brief: the dungeon's save, one stamp sent twice and landing out of order (Dec 21)

Its own small PR after #1614 and #1610 (both touch the dungeon's saves). Lane: full (`full-e2e`), it's stored data. On main before #1614 too.
Read docs/areas/dungeon-tokens.md (the save), packages/app/src/dungeon-tokens/server-save.ts and `saveDungeonRun` in packages/server/src/dungeon.ts.

**What happens.** You lose what you played since a save. The wall of ice changes the run without a new stamp (`followed`), so one stamp can go up
with two different runs:
1. A save stamped T is sent, its `base` not naming T. It's slow.
2. The wall changes, and T is sent again (another tab, or the same one hidden). That one lands, and its answer is lost.
3. The first lands. The server holds T with the other wall, so it answers `saved: false`. `landed` (#1614) needs T in that send's own `base`, so it misses this.
4. The refusal reads as another device's copy stamped alike: T comes out of `sent`, and the next visit takes the server's copy over the newer play.

**Seen in** 7 of 28,500 seeds of all four setups (#1614 at cbe999e8, `DUNGEON_ORDERS=<seed>:1`): one phone 26138, 28310; one phone with two tabs
7574, 23575, 28334, 31747, 32744. A seed plays out differently once server-save.ts draws random numbers in another order, so on changed code use the direct test.

**The fix I tried** (locally, not pushed): the server ignores the wall when it compares the run it holds with the one sent, as the last line of `saveDungeonRun`:
```ts
const same = (r: DungeonRun) => JSON.stringify({ ...r, wallDown: false });
return { status: 200, body: { saved: held.savedAt === savedAt && !!held.run && same(held.run) === same(run), ...held } };
```
With it the 7 seeds and the direct test pass. It also makes `landed` in server-save.ts unnecessary: with `&& !landed` taken out, dungeon-save.test.ts
and the server's dungeon tests all pass (70), so take `landed` out in the same PR. Another device's copy stamped alike still differs, by its play or its seed.
Check: `wallDown` keeps its place in the text when a run was stored without it (key order); and a device still on the old app is no worse off.
Not run on it: longer random orders and the e2e. Do about 20,000 seeds, in parallel parts.

**The direct test** (fails on main and on #1614: "take", without tinsel). It goes in dungeon-save.test.ts, "two devices against the server's own check":
```ts
  it("one stamp sent twice, the wall of ice changing the run between, the second send's answer lost and the first landing after it: the play since is kept", async () => {
    const c = await cloud();
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    c.slow(true);
    a.checkpoint();
    await settle();
    const opening = visit();
    await settle();
    c.asks[0]!();
    const b = await opening;
    b.follow(true);
    b.hide();
    await settle();
    a.move({ ...a.run(), beaten: ["jingle", "tinsel"] });
    c.cut(true);
    c.landing[1]!();
    await settle();
    c.cut(false);
    c.landing[0]!();
    await settle();
    c.slow(false);
    const next = await visit();
    expect([next.how, next.run().beaten]).toEqual(["keep", ["jingle", "tinsel"]]);
  });
```

## Also in this PR: the save spec's flake (Dec 22)
Main's run at 0af32cb7 (before #1614), desktop, `e2e/dungeon-save.spec.ts:169`: `step()` waits a fixed 300 ms after picking the pawn, then clicks
`__dungeonTile(10, 2)`, which was null ("Cannot read properties of null (reading 'x')"). It passed on the retry. Find out why the tile isn't there yet
(the page is slow, or the pick was lost, which would be the game's bug), and fix that cause. If it's only the page being slow, wait for the tile itself
(`expect.poll`), in every place the dungeon specs click a tile after a fixed wait. Don't just make the wait longer.
