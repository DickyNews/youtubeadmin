const mainButton=document.getElementById('openMainDirect');
if(mainButton)mainButton.addEventListener('click',async()=>{
 const result=document.getElementById('publishResult');
 const adminKey=getAdminKey();
 if(!adminKey||!workerConnected){result.className='publish-result failed';result.innerHTML='<span class="result-icon">!</span><div><strong>Kunci admin diperlukan</strong><p>Isi kunci admin satu kali agar Web Utama dibuka dalam mode akses langsung admin. Setelah tersimpan, input otomatis terisi.</p></div>';return;}
 mainButton.disabled=true;
 let popup=null;
 try{
  popup=window.open('about:blank','_blank');
  if(!popup)throw new Error('Popup diblokir browser. Izinkan popup untuk YouTube Admin lalu ulangi.');
  const response=await bridgeFetch(PUSH_ENDPOINT+'/verify',{headers:{'Authorization':'Bearer '+adminKey}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok||data.success!==true)throw new Error(data.message||'Verifikasi admin gagal.');
  const ticketResponse=await bridgeFetch(PUSH_ENDPOINT+'/admin-ticket',{method:'POST',headers:{'Authorization':'Bearer '+adminKey}});
  const ticketData=await ticketResponse.json().catch(()=>({}));
  if(!ticketResponse.ok||ticketData.success!==true||!ticketData.ticket)throw new Error(ticketData.message||'Tiket akses admin gagal dibuat.');
  popup.location.href='https://official.dickynews.com/?admin_direct=1&ticket='+encodeURIComponent(ticketData.ticket);
  result.className='publish-result';result.innerHTML='<span class="result-icon">✓</span><div><strong>Mode admin aktif selama 8 jam</strong><p>Tombol DOWNLOAD di Web Utama akan membuka link tujuan langsung pada browser ini.</p></div>';
 }catch(e){
  if(popup&&!popup.closed)popup.close();
  result.className='publish-result failed';result.innerHTML='<span class="result-icon">!</span><div><strong>Verifikasi admin gagal</strong><p></p></div>';result.querySelector('p').textContent=String(e.message||'Kunci tidak cocok.');
 }finally{mainButton.disabled=false;}
});
const directButton=document.getElementById('openDirectMediafire');if(directButton)directButton.addEventListener('click',()=>{const row=[...document.querySelectorAll('.per-target-row')].find(r=>r.querySelector('input[type="checkbox"]').checked);const raw=row?.querySelector('.target-url').value.trim()||'';let u;try{u=new URL(raw)}catch(e){}const isMediaFire=u&&u.protocol==='https:'&&(u.hostname==='mediafire.com'||u.hostname==='www.mediafire.com')&&/^\/(file|download)\//i.test(u.pathname);const isEnhancerRepo=u&&u.protocol==='https:'&&u.hostname==='github.com'&&u.pathname.replace(/\/$/,'')==='/Dev4Mod/waenhancer';if(!u||((row?.dataset.target==='wa_enhancer_ori'||row?.dataset.target==='wa_enhancer_biz')?!isEnhancerRepo:!isMediaFire)){const result=document.getElementById('publishResult');result.className='publish-result failed';result.innerHTML='<span class="result-icon">!</span><div><strong>Link tujuan belum valid</strong><p>Centang satu aplikasi dan isi URL tujuan HTTPS yang sesuai dengan target.</p></div>';return;}window.open(u.href,'_blank','noopener');});
