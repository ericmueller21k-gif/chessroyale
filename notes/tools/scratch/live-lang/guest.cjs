const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();for(const v of [{width:390,height:844},{width:1366,height:768}]){
const c=await b.newContext({viewport:v});
await c.route('https://hunchess.com/**',r=>r.continue({headers:{...r.request().headers(),'CF-Access-Client-Id':process.env.CF_ACCESS_CLIENT_ID2,'CF-Access-Client-Secret':process.env.CF_ACCESS_CLIENT_SECRET2}}));
await c.addInitScript(()=>{localStorage.setItem('hunchess.tutorial.dismissed','1');localStorage.setItem('hunchess.tutorials.taken','all')});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,120)));
await p.goto('data:text/html,<p>before');await p.goto('https://hunchess.com/',{waitUntil:'load',timeout:40000});
await p.getByText('Play as a guest').first().click({timeout:15000});await p.waitForTimeout(1500);await p.evaluate(()=>{window.__same=1});await p.goBack();await p.waitForTimeout(1000);console.log('back from the pop-up:',p.url(),await p.getByText('Guest play is limited').count());await p.getByText('Play as a guest').first().click();await p.getByText('I understand').click();await p.waitForTimeout(4000);
const say=async w=>console.log('  ',w,p.url(),'same',await p.evaluate(()=>window.__same===1).catch(()=>'?'),JSON.stringify((await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,90)));
console.log(v.width);await say('home');
await p.screenshot({path:`/tmp/claude-0/s/881837694579/scratchpad/live-lang/g${v.width}.png`});
for(const n of ['Settings','Handbook','Boss Battle','Boss']){const l=p.locator('a:visible,button:visible').filter({hasText:n}).first();if(!await l.count()){console.log('  no',n);continue}
 await l.click({timeout:6000}).catch(e=>console.log('  cannot click',n));await p.waitForTimeout(1500);await say(n);await p.goBack();await p.waitForTimeout(1200);await say('back');}
console.log('  errors',JSON.stringify(errs));await c.close()}
await b.close()})().catch(e=>{console.log('ERR',e.message.slice(0,300));process.exit(1)});
