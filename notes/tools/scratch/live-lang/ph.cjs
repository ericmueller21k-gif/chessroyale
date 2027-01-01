const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
for(const [w,h,m] of [[390,844,true],[393,852,true],[390,844,false]]){const c=await b.newContext({viewport:{width:w,height:h},isMobile:m,hasTouch:m});
await c.route('https://hunchess.com/**',r=>r.continue({headers:{...r.request().headers(),'CF-Access-Client-Id':process.env.CF_ACCESS_CLIENT_ID2,'CF-Access-Client-Secret':process.env.CF_ACCESS_CLIENT_SECRET2}}));
const p=await c.newPage();p.on('pageerror',e=>console.log('ERRPAGE',e.message.slice(0,200)));await p.goto('https://hunchess.com/',{waitUntil:'load',timeout:40000});
for(const t of [1000,3000,4000]){await p.waitForTimeout(t);console.log(w,m,'letters',await p.evaluate(()=>[document.body.innerText.length,document.documentElement.className,document.getElementById('app')?.children.length,document.getElementById('app')?.innerText.length].join('|')))}
await p.screenshot({path:`ph${w}${m}.png`});await c.close()}
await b.close()})().catch(e=>{console.log('ERR',e.message.slice(0,200));process.exit(1)});
