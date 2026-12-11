const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),cp=require('node:child_process'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const assets=JSON.parse(read('contracts/assets.json')),html=read('index.html'),worker=read('cloudflare-worker.js');
const contract=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const js=assets.js.map(read).join('');
assert(html.includes('./'+assets.css+'?v=dnma-5'));
let last=-1;for(const p of assets.js){const at=html.indexOf('./'+p+'?v=dnma-5');assert(at>last,p);last=at;new vm.Script(read(p));}
new vm.Script(js);
const baseline=cp.execFileSync('git',['show','b55e056907058e34aecb5f502a6e62f5e24831ba:index.html'],{cwd:root,encoding:'utf8'});
const previous=cp.execFileSync('git',['show','b332d62d461ed0fc5ebc7320bebd06440deea45c:assets/js/legacy-unlocker.js'],{cwd:root,encoding:'utf8'});
assert.equal(read('assets/js/legacy-unlocker.js'),previous,'Legacy unlocker changed');
const baselineMarkup=baseline.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const baselineIds=[...baselineMarkup.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
const currentIds=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(currentIds).size,currentIds.length,'Duplicate ID');
for(const id of baselineIds)if(!['home','publishAdminKey','adminKeyField','adminKeyHint'].includes(id))assert(currentIds.includes(id),'Missing original ID: '+id);
assert(js.includes('id="generatedLikeLink"')&&js.includes('id="copyGeneratedLikeLink"'));
assert(!html.includes('id="themeToggle"')&&html.includes('data-theme="light"'));assert(read(assets.theme).includes('--dn-liquid-fill')&&read(assets.css).includes('--accent:#ffe000'));assert(html.includes('id="publish"')&&html.includes('id="loadSocial"')&&html.includes('id="loginForm"'));
const originalWorker=cp.execFileSync('git',['show','b55e056907058e34aecb5f502a6e62f5e24831ba:cloudflare-worker.js'],{cwd:root,encoding:'utf8'});const invariant=s=>s.slice(s.indexOf('    if (request.method === "POST" && url.pathname === "/like-config")'));assert.equal(invariant(worker),invariant(originalWorker),'Publishing endpoints changed');
assert.equal(contract.version,1);
assert(js.includes(contract.publisher));assert(!js.includes('api.dickynews.com/youtube-admin'));assert(worker.includes('YOUTUBE_ADMIN_PASSWORD')&&worker.includes('YOUTUBE_LOGIN_LIMIT'));assert(html.includes('./'+assets.theme+'?v=dnma-5'));assert(worker.includes('const REPO = "download"'));
assert(js.includes(contract.publish.action)&&worker.includes(contract.publish.action));
assert(worker.includes('const WORKFLOW = "'+contract.workflow+'"'));
assert(worker.includes('const REPO = "'+contract.repository.split('/')[1]+'"'));
assert(worker.includes('const BRANCH = "'+contract.branch+'"'));
const workerTargets=[...worker.match(/const ALLOWED_TARGETS = new Set\(\[([\s\S]*?)\]\)/)[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]);
const uiTargets=[...html.matchAll(/data-target="([^"]+)"/g)].map(x=>x[1]);
assert.deepEqual(workerTargets.sort(),[...contract.publish.targets].sort());
assert.deepEqual(uiTargets.sort(),[...contract.publish.targets].sort());
for(const key of contract.social.keys){assert(html.includes('id="'+key+'"'));assert(worker.includes('"'+key+'"'));}
for(const field of contract.publish.fields){assert(js.includes(field));assert(worker.includes(field));}
assert(worker.includes(contract.publish.input));
assert(js.includes(contract.website+'?module=like&v='));
console.log('PASS: legacy route and Worker parity, unique IDs, preserved controls; cross-repository target IDs, API, social fields and publishing workflow');
