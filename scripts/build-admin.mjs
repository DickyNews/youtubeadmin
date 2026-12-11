import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);const manifest=JSON.parse(fs.readFileSync(new URL('contracts/assets.json',root),'utf8'));
const files=['index.html',manifest.css,manifest.theme,...manifest.js];const dist=new URL('dist/',root);fs.rmSync(dist,{recursive:true,force:true});fs.mkdirSync(dist,{recursive:true});
for(const file of files){assert(/^(index\.html|assets\/(css|js)\/[\w.-]+)$/.test(file),file);const dest=new URL(file,dist);fs.mkdirSync(path.dirname(dest.pathname.replace(/^\/(?=[A-Za-z]:)/,'')),{recursive:true});fs.copyFileSync(new URL(file,root),dest);}
assert(!fs.existsSync(new URL('cloudflare-worker.js',dist)));console.log('PASS: staged '+files.length+' public browser files only');
