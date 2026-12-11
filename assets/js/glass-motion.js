// Geometry follows native selection; no cloned labels or moving backdrop capture.
(function(){
 for(const group of document.querySelectorAll('.glass-tabs')){
 const lens=document.createElement('span');lens.className='glass-lens';lens.setAttribute('aria-hidden','true');group.prepend(lens);
 const buttons=[...group.querySelectorAll('button')];let frame=0;
 function move(){frame=0;const b=buttons.find(b=>b.classList.contains('active')||b.getAttribute('aria-pressed')==='true')||buttons[0];if(!b||!b.offsetWidth)return;const g=group.getBoundingClientRect(),r=b.getBoundingClientRect();lens.style.transform='translate3d('+(r.left-g.left-group.clientLeft)+'px,'+(r.top-g.top-group.clientTop)+'px,0)';lens.style.width=r.width+'px';lens.style.height=r.height+'px';group.dataset.glassReady='true';}
 function schedule(){if(!frame)frame=requestAnimationFrame(move);}
 new MutationObserver(schedule).observe(group,{subtree:true,attributes:true,attributeFilter:['class','aria-pressed','aria-current']});
 if('ResizeObserver'in window)new ResizeObserver(schedule).observe(group);else window.addEventListener('resize',schedule);
 group.addEventListener('pointerdown',()=>group.dataset.press='true');for(const event of ['pointerup','pointercancel','pointerleave'])group.addEventListener(event,()=>delete group.dataset.press);
 document.addEventListener('dn-session-ready',schedule);schedule();
 }
})();
