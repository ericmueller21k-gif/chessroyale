const { chromium } = require("playwright"); const raw=require("/home/user/chessroyale/packages/app/src/sizes/key-sizes.json");
const sizes=(Array.isArray(raw)?raw:raw.sizes||Object.values(raw)).map(s=>({w:s.w??s.width,h:s.h??s.height})).concat([{w:1536,h:730}]);
(async()=>{const b=await chromium.launch();
await Promise.all(sizes.map(async({w,h},i)=>{const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<1000});const p=await c.newPage();
 await p.goto("http://localhost:8942/?scene=champions",{timeout:60000});await p.locator('.ct-champion[data-id="goose"]').click({timeout:40000});
 const d=p.locator(".ct-preview");await d.locator('[data-chroma]').last().click();await p.waitForTimeout(500);
 const r=await d.evaluate(e=>{const x=e.getBoundingClientRect();const u=e.querySelector(".ct-foot button");return{t:x.top,b:x.bottom,l:x.left,r:x.right,scroll:e.scrollHeight-e.clientHeight,btn:u.textContent,over:u.scrollWidth-u.clientWidth}});
 console.log(w,h,JSON.stringify(r));await p.screenshot({path:`${process.argv[2]}/k${i}.png`});await c.close();}));await b.close()})();
