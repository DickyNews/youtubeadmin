/* DNMA liquid glass: spring-driven visual indicator, tap/drag adapter and long-press guard.
   Existing aria-current / aria-selected state remains the single authority. */
(function(){
'use strict';
// Admin retains native text selection, context menus and copying.
if(!('PointerEvent'in window)||!('MutationObserver'in window))return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// One composited capsule. Real SVGs and labels never get cloned, hidden or repainted by a filter.
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const selected=item=>item.getAttribute('aria-selected')==='true'||item.getAttribute('aria-current')==='location';
function init(group){
 const items=Array.from(group.children).filter(el=>el.matches('a[href],button[role=tab]'));
 const bottomNavigation=group.classList.contains('mobile-bottom');
 if(items.length<2)return;
 const lens=document.createElement('div');lens.className='dn-liquid-lens';lens.setAttribute('aria-hidden','true');group.append(lens);
 const optic=document.createElement('div'),rim=document.createElement('div');optic.className='dn-liquid-optic';rim.className='dn-liquid-rim';lens.append(optic,rim);
 let active=items.find(selected)||items[0],preview=null,gesture=null,suppressUntil=0,initialized=false,pressed=false;
 // Bottom tap: stretch horizontally and settle inside the bar; drag keeps the original glass lift.
 let bottomTap=true;
 let geometry=null,frame=0,geometryFrame=0,releaseTimer=0,lastTransform='',highlighted=null,lastTime=0,pressTime=0,pressUntil=0;
 const pos={x:0,y:0,w:1,h:1},vel={x:0,y:0,w:0,h:0},goal={...pos},lift={x:0,v:0},flow={x:0,v:0};
 const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n)};
 // The bottom bar has an explicit destination independent of intermediate scroll states.
 const bottomAliases={'#drop':'#optimizer','#uploadSection':'#optimizer','#tiktok-analytics':'#checker','#plans':'#shop','#vip-packages':'#shop','#subscriptionPanel':'#shop','#accountPanelTitle':'#account'};
 const bottomItem=hash=>items.find(item=>item.hash===(bottomAliases[hash]||hash));
 let bottomTarget=bottomNavigation?bottomItem(location.hash):null;
 const actual=()=>bottomNavigation&&bottomTarget?bottomTarget:items.find(selected)||active;
 const solid=[
 '<path d="M10.7 2.8a2 2 0 0 1 2.6 0l8.4 7.1c.9.8.4 2.1-.8 2.1h-1.3v7.7c0 1-.7 1.6-1.6 1.6h-3.8v-6.7H9.8v6.7H6a1.6 1.6 0 0 1-1.6-1.6V12H3.1c-1.2 0-1.7-1.3-.8-2.1z"/>',
 '<path d="M10.6 14.6V7.8L8 10.4a1.45 1.45 0 0 1-2-2.1l5-5a1.4 1.4 0 0 1 2 0l5 5a1.45 1.45 0 0 1-2 2.1l-2.6-2.6v6.8a1.4 1.4 0 1 1-2.8 0zM3.2 13.2a1.4 1.4 0 0 1 2.8 0v5.4h12v-5.4a1.4 1.4 0 1 1 2.8 0v6a2.2 2.2 0 0 1-2.2 2.2H5.4a2.2 2.2 0 0 1-2.2-2.2z"/>',
 '<path fill-rule="evenodd" d="M10 1.9a8.1 8.1 0 1 0 4.7 14.7l5 5a1.7 1.7 0 0 0 2.4-2.4l-5-5A8.1 8.1 0 0 0 10 1.9zm0 3a5.1 5.1 0 1 1 0 10.2 5.1 5.1 0 0 1 0-10.2z"/>',
 '<path fill-rule="evenodd" d="M5.3 4.5h13.4A3.3 3.3 0 0 1 22 7.8v8.4a3.3 3.3 0 0 1-3.3 3.3H5.3A3.3 3.3 0 0 1 2 16.2V7.8a3.3 3.3 0 0 1 3.3-3.3zM3.8 8v2h16.4V8zm2.1 6a.9.9 0 0 0 0 1.8h4.5a.9.9 0 0 0 0-1.8z"/>',
 '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm0 8.4c-3.4 0-5.7 1.6-6.1 3.7a8.7 8.7 0 0 0 12.2 0c-.4-2.1-2.7-3.7-6.1-3.7z"/>'];
 const glyphs=items.map(t=>t.querySelector('.mobile-nav-icon'));
 const outlines=glyphs.map(svg=>svg?.innerHTML);
 const rect=item=>geometry?.cells.get(item)||null;
 function measure(){
  const W=group.clientWidth,H=group.clientHeight;if(!W||!H)return false;
  const cells=new Map(items.map(item=>[item,{x:item.offsetLeft+item.offsetWidth/2,y:item.offsetTop+item.offsetHeight/2,w:item.offsetWidth,h:item.offsetHeight}]));
  const width=Math.max(1,...Array.from(cells.values(),r=>r.w)),height=Math.max(1,...Array.from(cells.values(),r=>r.h));
  if(geometry&&geometry.W===W&&geometry.H===H&&items.every(t=>{const a=geometry.cells.get(t),b=cells.get(t);return a&&Object.keys(b).every(k=>Math.abs(a[k]-b[k])<.1)}))return false;
  geometry={W,H,width,height,cells};
  lens.style.width=width+'px';lens.style.height=height+'px';return true;
 }
 function highlight(item){
  if(item===highlighted)return;highlighted=item;
  items.forEach((tab,i)=>{const on=tab===item;tab.toggleAttribute('data-dn-liquid-highlight',on);const svg=glyphs[i];if(svg&&solid[i]){svg.innerHTML=on?solid[i]:outlines[i];svg.setAttribute('fill',on?'currentColor':'none');svg.setAttribute('stroke',on?'none':'currentColor')}});
 }
 function nearest(clientX){
  const x=clientX-(gesture?.origin??(group.getBoundingClientRect().left+group.clientLeft));
  let best=items[0],distance=Infinity;
  for(const item of items){const r=rect(item);if(!r)continue;const d=Math.abs(x-r.x);if(d<distance){best=item;distance=d}}
  return best;
 }
 function beginGesture(id,x,y,item){
  if(!initialized)sync(true);
  if(!geometry)return;
  clearTimeout(releaseTimer);releaseTimer=0;
  const origin=group.getBoundingClientRect().left+group.clientLeft;
  gesture={id,startX:x,startY:y,x,origin,grip:clamp(x-origin-(rect(item)?.x??x-origin),-12,12),dragging:false};
  if(bottomNavigation)bottomTap=true;
  preview=item;pressTime=performance.now();pressUntil=0;press(true);sync();
 }
 function releasePreview(){
  clearTimeout(releaseTimer);
  releaseTimer=setTimeout(()=>{releaseTimer=0;preview=null;sync()},180);
 }
 function setGoal(){
  const r=rect(preview||active);if(!r)return;
  Object.assign(goal,r);
  if(bottomNavigation&&!gesture?.dragging&&(goal.x-pos.x)*vel.x<=0)vel.x=0;
  if(gesture?.dragging){
   const first=rect(items[0]),last=rect(items[items.length-1]);
   if(first&&last){const x=gesture.x-gesture.origin-gesture.grip;goal.x=x<first.x?first.x-Math.min(8,(first.x-x)*.16):x>last.x?last.x+Math.min(8,(x-last.x)*.16):x;}
  }
 }
 function draw(){
  if(!geometry)return;
  const {width:baseW,height:baseH}=geometry;
  const l=clamp(lift.x,0,1.12),f=clamp(flow.x,-1,1),a=clamp(l,0,1);
  const mobile=group.classList.contains('mobile-bottom');
  const tapMorph=bottomNavigation&&bottomTap;
  const width=pos.w*(tapMorph?1+Math.abs(f)*.36+l*.08:1+l*(mobile?.37:.23)+Math.abs(f)*(.10+.11*a));
  const height=pos.h*(tapMorph?1-Math.abs(f)*.13+l*.03:1+l*.47-Math.abs(f)*.095);
  const cx=bottomNavigation?pos.x:pos.x-f*l*3,cy=tapMorph?pos.y:pos.y-l*2.5;
  const transform='translate3d('+(cx-width/2).toFixed(3)+'px,'+(cy-height/2).toFixed(3)+'px,0) scale('+(width/baseW).toFixed(5)+','+(height/baseH).toFixed(5)+')';
  if(transform!==lastTransform){lastTransform=transform;lens.style.transform=transform}
  lens.style.setProperty('--dn-lift',a.toFixed(3));
  lens.style.setProperty('--dn-ray',(50-f*29).toFixed(1)+'%');
  lens.style.setProperty('--dn-angle',(125+f*43).toFixed(1)+'deg');
  lens.style.borderRadius=(44-f*8)+'px '+(44+f*8)+'px '+(44+f*8)+'px '+(44-f*8)+'px';
  let best=items[0],distance=Infinity;
  for(const tab of items){const r=rect(tab);if(!r)continue;const d=Math.abs(r.x-pos.x);if(d<distance){best=tab;distance=d}const proximity=1-smooth(d/Math.max(1,r.w*.95));tab.style.setProperty('--dn-tone',(100*proximity).toFixed(2)+'%');tab.toggleAttribute('data-dn-liquid-full-tone',proximity>=.9999)}
  // Mobile taps select one destination. Do not light unrelated icons as the lens crosses them.
  highlight(bottomNavigation&&!gesture?.dragging?(preview||active):best);
 }
 function spring(s,t,k,c,dt){s.v+=((t-s.x)*k-c*s.v)*dt;s.x+=s.v*dt}
 function tick(now){
  frame=0;if(!geometry)return;
  const dt=lastTime?clamp((now-lastTime)/1000,.001,.035):.016;lastTime=now;
  const held=pressed||now<pressUntil,lt=held?(bottomNavigation&&bottomTap?.16:1):0,n=Math.ceil(dt/.004),d=dt/n;
  for(let i=0;i<n;i++){
   for(const k of ['x','y','w','h']){
    const state={x:pos[k],v:vel[k]};
    const tapAxis=bottomNavigation&&bottomTap&&k==='x';
    spring(state,goal[k],tapAxis?625:pressed?1600:490,tapAxis?50:pressed?72:38,d);
    // Keep the original spring and glass lift; only clamp horizontal travel for a bottom-bar tap.
    if(bottomNavigation&&k==='x'&&!gesture?.dragging){
     const lo=Math.min(pos.x,goal.x),hi=Math.max(pos.x,goal.x);
     const bounded=clamp(state.x,lo,hi);
     if(bounded!==state.x){state.x=bounded;state.v=0}
    }
    pos[k]=state.x;vel[k]=state.v
   }
   spring(lift,lt,lt?510:390,lt?33:30,d);
   spring(flow,clamp(vel.x/Math.max(1,geometry.width*13),-1,1),250,25,d);
  }
  const done=['x','y','w','h'].every(k=>Math.abs(goal[k]-pos[k])<.05&&Math.abs(vel[k])<.5)&&Math.abs(lt-lift.x)<.001&&Math.abs(lift.v)<.01&&Math.abs(flow.x)<.002&&Math.abs(flow.v)<.015;
  if(reduced.matches||done&&(pressed||now>=pressUntil)){snap();return}
  draw();frame=requestAnimationFrame(tick);
 }
 function schedule(){if(!frame){lastTime=0;frame=requestAnimationFrame(tick)}}
 function snap(){
  if(frame){cancelAnimationFrame(frame);frame=0}
  Object.assign(pos,goal);for(const k of Object.keys(vel))vel[k]=0;
  lift.x=pressed&&!reduced.matches?(bottomNavigation&&bottomTap?.16:1):0;lift.v=0;flow.x=0;flow.v=0;lastTime=0;draw();
 }
 function sync(immediate=false){
  active=actual();
  if(!initialized){
   if(!group.clientWidth)return;
   group.dataset.dnLiquid='ready';group.dataset.dnLiquidRender='compositor';
   measure();if(!geometry){group.removeAttribute('data-dn-liquid');return}
   initialized=true;immediate=true;
  }
  setGoal();
  if(immediate||reduced.matches)snap();else schedule();
 }
 function press(value){pressed=value;if(!value)pressUntil=Math.max(0,pressTime+130);group.toggleAttribute('data-dn-liquid-pressed',value);schedule()}
 function reset(){
  clearTimeout(releaseTimer);releaseTimer=0;gesture=null;preview=null;press(false);pressUntil=0;sync();
 }
 group.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'||!e.isPrimary||e.button!==0||gesture)return;
  suppressUntil=0;
  const item=e.target instanceof Element?e.target.closest('a[href],button[role=tab]'):null;
  if(!items.includes(item)||item.disabled)return;
  beginGesture(e.pointerId,e.clientX,e.clientY,item);
 });
 group.addEventListener('pointermove',e=>{
  if(!gesture||e.pointerId!==gesture.id)return;
  const dx=e.clientX-gesture.startX,dy=e.clientY-gesture.startY;
  if(!gesture.dragging){
   if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.15){reset();return}
   if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*1.15)return;
   gesture.dragging=true;
   if(bottomNavigation)bottomTap=false;
   try{group.setPointerCapture(e.pointerId)}catch{}
  }
  gesture.x=e.clientX;preview=nearest(e.clientX);sync();
  if(e.cancelable)e.preventDefault();
 },{passive:false});
 group.addEventListener('pointerup',e=>{
  if(!gesture||e.pointerId!==gesture.id)return;
  const dragged=gesture.dragging,target=dragged?nearest(e.clientX):preview,id=gesture.id;
  gesture=null;press(false);
  if(dragged||bottomNavigation){
   suppressUntil=performance.now()+350;
   if(e.cancelable)e.preventDefault();
   try{if(group.hasPointerCapture(id))group.releasePointerCapture(id)}catch{}
   // Reuse original click listeners, anchor scroll and tab semantics; never call APIs here.
   if(target&&!target.disabled)target.click();
  }
  if(bottomNavigation){clearTimeout(releaseTimer);releaseTimer=0;preview=null;sync();}
  else {releasePreview();sync();}
 });
 // Touch Events explicitly arbitrate horizontal dragging versus vertical scrolling.
 // Do not rely on implicit pointer capture or compatibility mouse events on iOS.
 group.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){reset();return}
  if(gesture)return;
  const item=e.target instanceof Element?e.target.closest('a[href],button[role=tab]'):null;
  if(!items.includes(item)||item.disabled)return;
  const t=e.changedTouches[0];if(!t)return;
  suppressUntil=0;
  beginGesture('touch:'+t.identifier,t.clientX,t.clientY,item);
 },{passive:true});
 group.addEventListener('touchmove',e=>{
  if(!gesture||typeof gesture.id!=='string')return;
  if(e.touches.length!==1){reset();return}
  const t=Array.from(e.changedTouches).find(t=>'touch:'+t.identifier===gesture.id);
  if(!t)return;
  const dx=t.clientX-gesture.startX,dy=t.clientY-gesture.startY;
  if(!gesture.dragging){
   if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.15){reset();return}
   if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*1.15)return;
   gesture.dragging=true;
   if(bottomNavigation)bottomTap=false;
  }
  if(e.cancelable)e.preventDefault();
  gesture.x=t.clientX;preview=nearest(t.clientX);sync();
 },{passive:false});
 group.addEventListener('touchend',e=>{
  if(!gesture||typeof gesture.id!=='string')return;
  const t=Array.from(e.changedTouches).find(t=>'touch:'+t.identifier===gesture.id);
  if(!t)return;
  const dragged=gesture.dragging,target=dragged?nearest(t.clientX):preview;
  gesture=null;press(false);
  if(dragged||bottomNavigation){
   // Commit the touched destination exactly once, before any delayed compatibility click.
   if(e.cancelable)e.preventDefault();
   suppressUntil=performance.now()+350;
   if(target&&!target.disabled)target.click();
  }
  if(bottomNavigation){clearTimeout(releaseTimer);releaseTimer=0;preview=null;sync();}
  else {releasePreview();sync();}
 },{passive:false});
 group.addEventListener('touchcancel',()=>{if(gesture&&typeof gesture.id==='string')reset()},{passive:true});
 group.addEventListener('pointercancel',e=>{if(gesture&&e.pointerId===gesture.id)reset()});
 group.addEventListener('lostpointercapture',e=>{if(gesture&&e.pointerId===gesture.id)reset()});
 window.addEventListener('pointerup',e=>{if(gesture&&e.pointerId===gesture.id)reset()});
 window.addEventListener('blur',reset);
 group.addEventListener('click',e=>{
  if(e.isTrusted&&e.detail!==0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();return}
  if(bottomNavigation&&!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){
   const item=e.target instanceof Element?e.target.closest('a[href]'):null;
   if(items.includes(item)){bottomTarget=item;sync()}
  }
 },true);
 if(bottomNavigation){
  function selectBottomHash(hash){
   const item=bottomItem(hash);
   if(item){bottomTarget=item;sync()}
   else if(!hash){bottomTarget=null;sync()}
  }
  window.addEventListener('dn-section-navigation',e=>selectBottomHash(e.detail));
  window.addEventListener('hashchange',()=>selectBottomHash(location.hash));
  window.addEventListener('dn-navigation-follow-scroll',()=>{bottomTarget=null;sync()});
 }
 const observer=new MutationObserver(()=>{
  const next=actual();
  if(next===active&&!releaseTimer)return;
  if(!gesture&&releaseTimer){clearTimeout(releaseTimer);releaseTimer=0;preview=null}
  sync();
 });
 for(const item of items)observer.observe(item,{attributes:true,attributeFilter:['aria-selected','aria-current']});
 function refreshGeometry(){
  if(geometryFrame)return;
  geometryFrame=requestAnimationFrame(()=>{geometryFrame=0;
   if(!initialized){sync(true);return}
   if(measure())sync(!gesture&&!frame);
  });
 }
 if('ResizeObserver'in window)new ResizeObserver(refreshGeometry).observe(group);
 if(document.fonts?.ready)document.fonts.ready.then(refreshGeometry);
 window.addEventListener('resize',refreshGeometry,{passive:true});
 const motionChange=()=>sync(true);
 if(reduced.addEventListener)reduced.addEventListener('change',motionChange);else if(reduced.addListener)reduced.addListener(motionChange);
 sync(true);
}
for(const group of document.querySelectorAll('.glass-tabs'))init(group);
})();

(function(){
// Independent presentation motion. Never intercepts clicks, scroll or file input.
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const fine=matchMedia('(hover: hover) and (pointer: fine)');
const layer=document.createElement('div');
layer.className='dn-motion-layer';layer.setAttribute('aria-hidden','true');
layer.innerHTML='<div class="dn-scroll-meter"><i></i></div><div class="dn-pointer-ring"></div><div class="dn-pointer-dot"></div>';
document.body.appendChild(layer);
const meter=layer.querySelector('.dn-scroll-meter i');
const ring=layer.querySelector('.dn-pointer-ring');
const dot=layer.querySelector('.dn-pointer-dot');
const interactive='a[href],button:not(:disabled),summary,[role="tab"],[role="button"]';
const surfaces='.card,.ta-shell,.vip-tier,.subscription-plans-strip article,.hero-social,.faq-list details,.glass-tabs,.optimizer-dropzone,.wallet-stat,.upload-destination-option';
let x=0,y=0,rx=0,ry=0,visible=false,raf=0,last=null;
const nativeTarget=(el)=>!!el?.closest('input,textarea,select,[contenteditable],dialog,.modal,.dn-intro');
function clearPointer(){visible=false;layer.classList.remove('dn-pointer-active','dn-pointer-interactive','dn-pointer-down');root.classList.remove('dn-custom-pointer');if(last){last.classList.remove('dn-motion-hover');last=null;}cancelAnimationFrame(raf);raf=0;}
function animate(){raf=0;if(!visible)return;rx+=(x-rx)*.32;ry+=(y-ry)*.32;ring.style.transform='translate3d('+rx+'px,'+ry+'px,0)';if(Math.abs(x-rx)+Math.abs(y-ry)>.2)raf=requestAnimationFrame(animate);}
document.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||!fine.matches||reduced.matches){clearPointer();return;}
 const el=e.target instanceof Element?e.target:null;
 if(nativeTarget(el)||document.querySelector('dialog[open],.modal.show,.dn-intro:not(.is-done)')){clearPointer();return;}
 x=e.clientX;y=e.clientY;if(!visible){rx=x;ry=y;ring.style.transform='translate3d('+x+'px,'+y+'px,0)';visible=true;}
 layer.classList.add('dn-pointer-active');root.classList.add('dn-custom-pointer');
 dot.style.transform='translate3d('+x+'px,'+y+'px,0)';
 layer.classList.toggle('dn-pointer-interactive',!!el?.closest(interactive));
 const surface=el?.closest(surfaces)||null;
 if(last!==surface){last?.classList.remove('dn-motion-hover');last=surface;last?.classList.add('dn-motion-hover');}
 if(surface){const r=surface.getBoundingClientRect();surface.style.setProperty('--dn-hover-x',((x-r.left)/Math.max(1,r.width)*100)+'%');surface.style.setProperty('--dn-hover-y',((y-r.top)/Math.max(1,r.height)*100)+'%');}
 if(!raf)raf=requestAnimationFrame(animate);
},{passive:true});
document.addEventListener('pointerdown',()=>{if(visible)layer.classList.add('dn-pointer-down');},{passive:true});
document.addEventListener('pointerup',()=>layer.classList.remove('dn-pointer-down'),{passive:true});
document.addEventListener('pointercancel',clearPointer);
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)clearPointer();});
window.addEventListener('blur',clearPointer);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPointer();});
fine.addEventListener('change',clearPointer);reduced.addEventListener('change',clearPointer);

let scrollFrame=0;function updateScroll(){scrollFrame=0;const max=document.documentElement.scrollHeight-innerHeight;meter.style.transform='scaleX('+Math.max(0,Math.min(1,max>0?scrollY/max:0))+')';}function scheduleScroll(){if(!scrollFrame)scrollFrame=requestAnimationFrame(updateScroll)}window.addEventListener('scroll',scheduleScroll,{passive:true});window.addEventListener('resize',scheduleScroll,{passive:true});document.addEventListener('dn-session-ready',scheduleScroll);if('ResizeObserver'in window)new ResizeObserver(scheduleScroll).observe(document.body);updateScroll();
})();
