# Probes

Each one runs against a local build and changes no code. From the repository's root, on `main`:

```sh
npm install && npm run build
node e2e/dev-proxy-retry.mjs && npx wrangler dev --port 8791 --persist-to /tmp/hc-probe --enable-containers=false \
  --var MATCH_FILL_SECONDS:8 --var ENGINE_OFF:1 --var MAIA_TEST:1 --var TEST_SWITCHES:1
node <probes>/blip-proxy.mjs          # http://localhost:8792 in front of the server; its control on 8793
```

| Probe | What it measures | Run |
| --- | --- | --- |
| `blip-proxy.mjs` | Stages a bad connection: `pass`, `blackhole` (open sockets go silent), `refuse` (offline), `cut` (a reset). | `curl localhost:8793/blackhole` |
| `load.cjs` | Time to home on a slowed phone: a first visit, a return visit, offline, an offline solo battle, a silent connection. | `node load.cjs 4 slow4g` |
| `blip.cjs` | A pick made as the socket goes silent in an online raid: what shows, and whether it is played. | `node blip.cjs 20` |
| `session.cjs` | Heap, DOM nodes, listeners, workers and idle CPU at home, in a battle and in the town, round after round. | `ORIGIN=http://localhost:8791 node session.cjs 2` |
| `layouts.cjs` | What lays the page out each frame in an idle boss battle. Against the dev server, so stacks name files. | `npx vite packages/app --port 5199`, then `node layouts.cjs` |
| `chunk-fail.cjs` | The match's chunk failing to load on the way into a match. | `ORIGIN=http://localhost:8791 node chunk-fail.cjs` |
| `entry-contents.mjs` | What the first load's JS is made of, by folder and module. | from `packages/app`: `node <probes>/entry-contents.mjs /tmp/esb` |

`REPO` (default `/home/user/chessroyale`) tells `blip.cjs` where to find `chess.js`. `results.txt` holds the runs behind `review.md`.

Limits: headless Chromium on a container, not a phone. The town draws through software WebGL here, so its 100% main thread in
`results.txt` says nothing about a phone. `load.cjs` slows the page's own requests, not the service worker's.
