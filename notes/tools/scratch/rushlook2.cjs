const {chromium}=require('playwright');const out=process.argv[2];
(async()=>{const b=await chromium.launch();
const one=async(name,w,h,touch)=>{const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1.5,hasTouch:touch,isMobile:touch,colorScheme:process.argv[3]||'dark'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
await p.goto('http://localhost:5291/?scene=rush-battle',{waitUntil:'load',timeout:60000});await p.waitForTimeout(6000);await p.screenshot({path:`${out}/${name}-battle.png`});
await p.goto('http://localhost:5291/?scene=rush-live',{waitUntil:'load',timeout:60000});await p.waitForTimeout(7000);await p.screenshot({path:`${out}/${name}-live7.png`});
if(!touch){for(let i=0;i<8;i++){await p.keyboard.press(i%2?'ArrowRight':'ArrowLeft');await p.keyboard.down('Space');await p.waitForTimeout(1300);await p.keyboard.up('Space');await p.waitForTimeout(200);}await p.keyboard.down('Space');await p.waitForTimeout(500);await p.screenshot({path:`${out}/${name}-wind.png`});}
console.log(name,errs.length?errs:'no errors');await c.close();};
await Promise.all([one('360',360,640,true),one('390',390,844,true),one('430',430,932,true)]);await Promise.all([one('768',768,1024,true),one('1024',1024,768,true)]);await Promise.all([one('900',900,700,false),one('1366',1366,768,false)]);await one('1920',1920,1080,false);await b.close();})();
