const {chromium}=require('playwright');const out=process.argv[2];(async()=>{const b=await chromium.launch();
for(const [n,w,h] of [['390',390,844],['1366',1366,768]]){const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,colorScheme:'dark'});const p=await c.newPage();
await p.goto('http://localhost:5291/?scene=rush-champ&who=clown&power=ult&side=0&nolanding',{waitUntil:'load',timeout:60000});await p.waitForTimeout(14000);
for(let i=0;i<6;i++){await p.screenshot({path:`${out}/fun-${n}-${i}.png`});await p.waitForTimeout(450)}
await c.close();}
const c=await b.newContext({viewport:{width:360,height:640},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:'dark'});const p=await c.newPage();
await p.goto('http://localhost:5291/?scene=rush-champs',{waitUntil:'load',timeout:60000});await p.waitForTimeout(4000);await p.screenshot({path:`${out}/list360.png`,fullPage:false});
const el=p.getByText('Boingo',{exact:false}).first();if(await el.count()){await el.scrollIntoViewIfNeeded().catch(()=>{});await el.click({timeout:3000}).catch(()=>{});await p.waitForTimeout(1200)}await p.screenshot({path:`${out}/boingo360.png`});
await b.close()})();
