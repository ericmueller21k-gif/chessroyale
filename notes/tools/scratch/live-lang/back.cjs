const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();for(const v of [{width:390,height:844},{width:1366,height:768}]){
const c=await b.newContext({viewport:v});
await c.route('https://hunchess.com/**',r=>r.continue({headers:{...r.request().headers(),'CF-Access-Client-Id':process.env.CF_ACCESS_CLIENT_ID2,'CF-Access-Client-Secret':process.env.CF_ACCESS_CLIENT_SECRET2}}));
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,120)));
await p.goto('data:text/html,<p>before');await p.goto('https://hunchess.com/',{waitUntil:'load',timeout:40000});await p.waitForTimeout(4500);
await p.evaluate(()=>{window.__same=1});
const links=await p.evaluate(()=>[...document.querySelectorAll('a,button')].filter(e=>e.getBoundingClientRect().height).map(e=>e.textContent.trim().slice(0,24)).filter(Boolean));
console.log(v.width,'on',p.url(),JSON.stringify(links.slice(0,30)));
for(const name of [/^Handbook/,/^Terms/,/^Privacy/,/^FAQ/]){const l=p.locator('a:visible,button:visible').filter({hasText:name}).first();if(!await l.count())continue;
 await l.click();await p.waitForTimeout(1500);const there=p.url();const pops=c.pages().length;await p.goBack().catch(e=>console.log('back',e.message.slice(0,80)));await p.waitForTimeout(1500);
 console.log('  ',name,'->',there,'-> back',p.url(),'same page:',await p.evaluate(()=>window.__same===1).catch(()=>'?'),'tabs',pops)}
console.log('  errors',JSON.stringify(errs));await c.close()}
await b.close()})().catch(e=>{console.log('ERR',e.message.slice(0,200));process.exit(1)});
