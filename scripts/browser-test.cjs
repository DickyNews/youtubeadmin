const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.replace(/^\//,'')||'index.html';if(!/^(index\.html|assets\/(?:js|css)\/[\w.-]+)$/.test(name)){res.writeHead(404);return res.end();}const p=path.join(root,name);if(!fs.existsSync(p)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(p));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true});
try{
for(const width of [320,390,768,1440]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[],writes=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const config={taskYtName:'Subscribe YouTube Utama',taskYtLink:'https://youtube.com/@dickynews',taskVideoName:'Subscribe YouTube Kedua',taskVideoLink:'https://youtu.be/fixture',socialMainYt:'https://youtube.com/@fixture',socialSecondYt:'https://youtube.com/@second',socialInstagram:'https://instagram.com/fixture',socialTiktok:'https://www.tiktok.com/@dickynewsofficial',socialFacebook:'https://facebook.com/fixture',taskWhatsappName:'Follow Saluran WhatsApp'};
 await page.route('https://dickynews-publisher.alinkdicky45.workers.dev/**',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method(),body=req.postDataJSON?.();
  if(method==='POST')writes.push({path:url.pathname,body});
  let payload={success:true};if(url.pathname==='/social-config'&&method==='GET')payload.config=config;
  if(url.pathname==='/'&&method==='POST')payload.run_id='123456';
  if(url.pathname==='/status')Object.assign(payload,{status:'completed',conclusion:'success'});
  await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'},body:JSON.stringify(payload)});
 });
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.locator('#publishAdminKey').fill('fixture-admin-only');await page.locator('#verifyAdmin').click();await page.waitForFunction(()=>document.getElementById('authBadge').textContent==='Worker terverifikasi');
 await page.locator('#authPanel summary').click();
 await page.locator('.mode-picker [data-mode=like]').click();assert(await page.locator('#likeCommentFields').isVisible());assert(!(await page.locator('#mediafireField').isVisible()));
 await page.fill('#publishYoutube','https://youtu.be/fixture');await page.fill('#publishPassword','fixture-pass');await page.click('#generatePush');await page.locator('#generatedLikeLink').waitFor({state:'visible'});
 const generated=await page.locator('#generatedLikeLink').inputValue();const decoded=JSON.parse(Buffer.from(new URL(generated).searchParams.get('v'),'base64url').toString());assert.equal(decoded.ps,'fixture-pass');assert.equal(writes.find(w=>w.path==='/like-config').body.ps,undefined);
 await page.locator('.mode-picker [data-mode=link]').click();await page.check('[data-target=gb_WA_pro] input[type=checkbox]');await page.fill('[data-target=gb_WA_pro] .target-url','https://www.mediafire.com/file/fixture/file.zip/file');await page.fill('[data-target=gb_WA_pro] .target-version','99.1');await page.click('#generatePush');await page.waitForFunction(()=>document.getElementById('publishResult').textContent.includes('DONE'),{},{timeout:15000});assert.deepEqual(Object.keys(writes.find(w=>w.path==='/').body.items),['gb_WA_pro']);
 await page.click('[data-tab=social]');await page.waitForFunction(()=>!document.getElementById('saveSocial').disabled);assert.equal(await page.locator('#socialMainYt').inputValue(),config.socialMainYt);assert.equal(await page.locator('#socialWhatsappChannel').inputValue(),'https://whatsapp.com/channel/0029VbEWo9t0lwgmsyTMOM2S');assert(await page.locator('#socialTiktok').getAttribute('readonly')!==null);await page.fill('#socialInstagram','https://instagram.com/newfixture');await page.click('#saveSocial');await page.waitForFunction(()=>document.getElementById('socialStatus').textContent.includes('diterima Worker'));assert.equal(writes.find(w=>w.path==='/social-config').body.config.socialInstagram,'https://instagram.com/newfixture');
 await page.click('[data-tab=download]');await page.fill('#gbLink','https://www.mediafire.com/file/draft/file.zip/file');await page.click('#applyDraft');assert(await page.locator('#quickPublish').isVisible());assert.equal(await page.locator('[data-target=gb_WA_pro] .target-url').inputValue(),'https://www.mediafire.com/file/draft/file.zip/file');
 for(const tab of ['publish','social','download','routes','backup']){await page.click('[data-tab='+tab+']');assert.equal(await page.locator('.section:visible').count(),1);const dims=await page.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert(dims.s<=dims.w+1,'Overflow '+width+' '+tab+' '+JSON.stringify(dims));}
 await page.click('#themeToggle');assert.equal(await page.locator('html').getAttribute('data-theme'),'light');await page.locator('#authPanel summary').click();await page.click('#forgetAdmin');assert.equal(await page.locator('#publishAdminKey').inputValue(),'');assert.equal(await page.evaluate(()=>localStorage.getItem('dickynews_worker_admin_key_v1')),null);
 assert.deepEqual(errors,[]);console.log('PASS '+width+'px: all workspaces, mock auth, both generator modes, social read/write, draft transfer, themes and local key removal');await page.close();
}
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
