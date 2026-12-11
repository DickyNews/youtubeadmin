const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),cp=require('node:child_process'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const assets=JSON.parse(read('contracts/assets.json')),html=read('index.html'),worker=read('cloudflare-worker.js');
const contract=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const js=assets.js.map(read).join('');
assert(html.includes('./'+assets.css+'?v=dnma-1'));
let last=-1;for(const p of assets.js){const at=html.indexOf('./'+p+'?v=dnma-1');assert(at>last,p);last=at;new vm.Script(read(p));}
new vm.Script(js);
const baseline=cp.execFileSync('git',['show','b55e056907058e34aecb5f502a6e62f5e24831ba:index.html'],{cwd:root,encoding:'utf8'});
assert.equal(js,baseline.match(/<script>([\s\S]*?)<\/script>/)[1],'Browser logic changed');
assert.equal(read(assets.css),baseline.match(/<style>([\s\S]*?)<\/style>/)[1],'CSS changed');
const restored=html.replace('<link rel="stylesheet" href="./'+assets.css+'?v=dnma-1">',()=>'<style>'+read(assets.css)+'</style>').replace(assets.js.map(p=>'<script src="./'+p+'?v=dnma-1"></script>').join('\n'),()=>'<script>'+js+'</script>');
assert.equal(restored,baseline,'HTML changed beyond modular extraction');
assert.equal(worker,cp.execFileSync('git',['show','b55e056907058e34aecb5f502a6e62f5e24831ba:cloudflare-worker.js'],{cwd:root,encoding:'utf8'}),'Worker behavior changed');
assert.equal(contract.version,1);
assert(js.includes(contract.publisher));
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
console.log('PASS: exact markup, CSS, browser behavior and Worker parity; cross-repository target IDs, API, social fields and publishing workflow');
