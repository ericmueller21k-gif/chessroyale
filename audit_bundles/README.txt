Plain-text code bundles for an outside code audit of HunChess (chessroyale), from main at commit af8da7c91b21cf84f3992b8434732bc0041ec478.

bundle-1-server-security (parts 1-3): the Cloudflare Worker and Durable Objects (packages/server/src: API, accounts and D1 schemas, shop and purchases, ranked, fair play, admin, chat, lobbies), the anticheat package, the engine server (engine/), wrangler.jsonc, the CI workflows and the package.json and tsconfig files.
bundle-2-core-game (parts 1-3): shared rules, settings and scoring (packages/core/src), chess rules, the match runner, the lobby protocol, bosses, squads, duel and the Stockfish interface (packages/chess/src), and the Maia worker source.
bundle-3-client-ui: not built yet (the web app, packages/app/src, is about 14 MB of source and would need about 10 parts). It can be added on request.

Each bundle part opens with a manifest of its files and line counts. Every file starts with a line "===== FILE: path =====".
Left out: docs/, .claude/, notes/, reports/, e2e/, every test/ folder and *.test.* or *.spec.* file, lockfiles, dev scripts (scripts/ folders and the simulator), build output, minified and third-party vendor files, licenses and binary assets.
Static data files over 50 KB are listed with their size in the manifest of bundle-2 part 1 instead of being included.

Pass 2 (smaller files for upload one at a time, each under 350,000 bytes): pass2-auth-http, pass2-money-ledger, pass2-ranked-events-a and -b, pass2-squads-fairplay-a and -b. They hold only the named server files from packages/server/src, which also appear in bundle-1.

Pass 3 (Dec 5): the game's rules, the bosses, the app's networking and its drawing code, from main at ec334540. Start with
pass3-README.txt; 17 files, each under 350 KB.
