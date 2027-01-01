const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();await Promise.all([{width:390,height:844},{width:1366,height:768}].map(async v=>{
const c=await b.newContext({viewport:v,deviceScaleFactor:2});
await c.route('https://hunchess.com/**',r=>r.continue({headers:{...r.request().headers(),'CF-Access-Client-Id':process.env.CF_ACCESS_CLIENT_ID2,'CF-Access-Client-Secret':process.env.CF_ACCESS_CLIENT_SECRET2}}));
await c.addInitScript(()=>{localStorage.setItem('hunchess.tutorial.dismissed','1');localStorage.setItem('hunchess.tutorials.taken','all')});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,160)));
const shot=n=>p.screenshot({path:`/tmp/claude-0/s/881837694579/scratchpad/live-lang/f${v.width}-${n}.png`});
try{await p.goto('https://hunchess.com/',{waitUntil:'load',timeout:40000});
await p.getByText('Play as a guest').first().click({timeout:15000});await p.waitForTimeout(1500);
console.log(v.width,(await p.evaluate(()=>[...document.querySelectorAll('button,a')].filter(e=>e.offsetParent).map(e=>e.innerText.replace(/\s+/g,' ').slice(0,30)))).join(' | '));
await p.getByText('I understand').first().click({timeout:5000});await p.waitForTimeout(2500);
const list=async()=>console.log(v.width,(await p.evaluate(()=>[...document.querySelectorAll('button,a')].filter(e=>e.offsetParent).map(e=>e.innerText.replace(/\s+/g,' ').slice(0,26)).filter(Boolean))).join(' | ').slice(0,700));
await list();await p.locator('a:visible,button:visible').filter({hasText:'Boss Battle'}).first().click({timeout:8000});await p.waitForTimeout(2500);await list();
await p.locator('button:visible').filter({hasText:/^\s*start/i}).first().click({timeout:8000}).catch(()=>console.log('no start'));await p.waitForTimeout(22000);await shot('fight');await list();
}catch(e){console.log('ERR',e.message.slice(0,200));await shot('err')}
console.log(v.width,'errors',JSON.stringify(errs));await c.close()}));await b.close()})();
