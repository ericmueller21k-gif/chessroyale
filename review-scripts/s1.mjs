// S1 against the local server: what a beat may say.
import { A, user } from "./lib.mjs";
const u = await user(A, "s1", { name: "Ann" });
const beat = (b) => u.post("/api/town/here", { idleMs: 0, hidden: false, ...b }).then((r) => `${r.status} ${r.text.slice(0, 60)}`);
console.log("off the map (999, 999):", await beat({ c: 999, r: 999 }));
console.log("off the map, the doubled test town's edge (108, 0):", await beat({ c: 108, r: 0 }));
console.log("on the map (22, 25):", await beat({ c: 22, r: 25 }));
console.log("a jump across the map (53, 53):", await beat({ c: 53, r: 53 }));
