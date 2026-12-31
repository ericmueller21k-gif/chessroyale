import { createServer } from "/home/user/chessroyale/node_modules/vite/dist/node/index.js";
const s = await createServer({ root: "/home/user/chessroyale/packages/app", configFile: "/home/user/chessroyale/packages/app/vite.config.ts", server: { port: 5231, strictPort: true, hmr:false }, logLevel: "error" });
await s.listen(); console.log("up");
