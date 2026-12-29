// The page's first script: the game, or (a proof, `?fit=1` on the dev server: fit/page.ts) the frame that holds it at a real size.
import { framesHere, inFrame, joinPage, openFrame } from "./fit/page.ts";

if (framesHere()) openFrame();
else {
  if (inFrame()) joinPage();
  void import("./main.tsx");
}
