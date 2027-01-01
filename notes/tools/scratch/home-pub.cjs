const { chromium } = require("playwright");
(async()=>{const b=await chromium.launch();const base=[/^\/$/,/^\/(assets|fonts)\//];
const sets={homeOnly:base,homeConfig:[...base,/^\/(media|icons)\//]};
await Promise.all(Object.entries(sets).map(async([n,ok])=>{const c=await b.newContext({viewport:{width:1366,height:768},serviceWorkers:"block"});const p=await c.newPage();const bl=new Set();
await p.route("**/*",r=>{const u=new URL(r.request().url());if(ok.some(x=>x.test(u.pathname)))return r.continue();bl.add(u.pathname);return r.fulfill({status:302,headers:{location:"https://login.invalid/"}})});
await p.goto("http://localhost:5404/").catch(()=>{});await p.waitForTimeout(15000);console.log(n,p.url(),(await p.evaluate(()=>document.body.innerText)).slice(0,500).replace(/\n+/g," | "),"\nBLOCKED",[...bl].slice(0,25).join(" "));await p.screenshot({path:`/tmp/claude-0/s/881837694579/scratchpad/home-${n}.png`});await c.close()}));await b.close()})();
