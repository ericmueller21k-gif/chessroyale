# Audit: the engine (Eric, Dec 23: "is there stuff with the engine")

Read-only first: `docs/areas/engine.md`, `reports/engine-budget-plan.md`, `reports/judge-accuracy.md`, `reports/deep-checks.md`, ROADMAP "The known blockers". Findings to `review/engine-dec23` (`review.md`), a fair-play weakness by message only.
1. **Stockfish 17.1 on our server, 19 in the browsers.** Do they judge the same move differently, how often, and by how many points (the judge's own settings, a few hundred real positions from the repo's data)? What would moving the server to 19 take: speed per search, memory, the image,
   the determinism tests? Recommend yes or no. Don't build or push an image.
2. **Is the judging fair today?** What a phone's numbers and a computer's do to the same pick, devices that disagree, one device alone, a host that drops mid-turn: run the real code with bad devices, not only the tests.
3. **Is it as cheap as it can be without costing fairness?** Eric's order: the game first, players' devices next, the server only when needed. Searches done twice, or thrown away.
4. **The bosses' strength after the Dec 23 change:** are the levels still in order, easy to hard, for every boss, with and without Maia? Use the existing sims at a small setting; one table.
Ranked findings with the cost of each fix. The director picks; you may then be asked to build them.
