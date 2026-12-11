const pushButton=document.getElementById('generatePush');
if(pushButton)pushButton.addEventListener('click',async()=>{
 const result=document.getElementById('publishResult'),mode=document.getElementById('publishMode').value,adminKey=getAdminKey();if(!workerConnected){const panel=document.getElementById('authPanel');panel.hidden=false;panel.open=true;document.getElementById('publishResult').textContent='Hubungkan Worker terlebih dahulu.';return;}
 const selected=[...document.querySelectorAll('.per-target-row')].filter(r=>r.querySelector('input[type="checkbox"]').checked),items={};
 const fail=(title,detail)=>{result.className='publish-result failed';result.innerHTML='<span class="result-icon">!</span><div><strong></strong><p></p></div>';result.querySelector('strong').textContent=title;result.querySelector('p').textContent=String(detail);};
 if(mode==='like'){
  const ytRaw=document.getElementById('publishYoutube').value.trim(),ps=document.getElementById('publishPassword').value;
  let yt;try{yt=new URL(ytRaw)}catch(e){}
  if(!yt||yt.protocol!=='https:'||!['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtu.be'].includes(yt.hostname)){fail('Link YouTube tidak valid','Masukkan URL video YouTube HTTPS yang benar.');document.getElementById('publishYoutube').focus();return;}
  if(!ps){fail('Password belum diisi','Masukkan password unlocker untuk jalur VIP.');document.getElementById('publishPassword').focus();return;}
  if(!adminKey){fail('Kunci admin diperlukan','Masukkan kunci admin untuk menyimpan konfigurasi Like & Comment ke pusat kendali.');return;}
  pushButton.disabled=true;pushButton.textContent='Menyimpan…';
  try{const saved=await bridgeFetch(PUSH_ENDPOINT+'/like-config',{method:'POST',headers:{'content-type':'application/json','Authorization':'Bearer '+adminKey},body:JSON.stringify({action:'update_like_config',yt:yt.href})});const savedData=await saved.json().catch(()=>({}));if(!saved.ok||savedData.success!==true)throw new Error(savedData.message||'Gagal menyimpan konfigurasi Like & Comment.');}catch(e){fail('Konfigurasi tidak tersimpan',String(e.message||e));return;}finally{pushButton.disabled=false;syncLikeFields();}
  const payload=JSON.stringify({yt:yt.href,ps});
  const bytes=new TextEncoder().encode(payload);let binary='';
  bytes.forEach(byte=>binary+=String.fromCharCode(byte));
  const encoded=btoa(binary).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
  const generated='https://official.dickynews.com/?module=like&v='+encoded;
  result.className='publish-result done';
  result.innerHTML='<span class="result-icon">✓</span><div style="min-width:0;flex:1"><strong>Link Like &amp; Comment berhasil dibuat</strong><p>Format asli dipertahankan: URL video YouTube dan password VIP dikemas dalam parameter v Base64URL. Jalur merah menuju Web Utama; tugas Like &amp; Comment dijalankan dari tombol DOWNLOAD di Web Utama.</p><input id="generatedLikeLink" readonly value="'+generated+'" style="width:100%;box-sizing:border-box;margin-top:10px;padding:11px;border-radius:9px;border:1px solid #444;background:#09090b;color:#fff"><button type="button" id="copyGeneratedLikeLink" class="btn" style="margin-top:8px">Salin Link</button></div>';
  document.getElementById('copyGeneratedLikeLink').addEventListener('click',async()=>{const field=document.getElementById('generatedLikeLink');try{await navigator.clipboard.writeText(generated);document.getElementById('copyGeneratedLikeLink').textContent='Link tersalin';}catch(e){field.focus();field.select();document.getElementById('copyGeneratedLikeLink').textContent='Pilih lalu salin link';}});
  return;
 }
 if(!adminKey){fail('Kunci admin diperlukan','Masukkan kunci admin yang tersimpan pribadi.');return;}
 if(mode!=='link'){fail('Mode tidak dikenal','Pilih mode generator yang valid.');return;}
 if(!selected.length){fail('Belum memilih tombol','Centang minimal satu aplikasi WhatsApp.');return;}
 for(const row of selected){const target=row.dataset.target,url=row.querySelector('.target-url').value.trim(),version=row.querySelector('.target-version').value.trim();let u;try{u=new URL(url)}catch(e){}
 const isMediaFire=u&&u.protocol==='https:'&&(u.hostname==='mediafire.com'||u.hostname==='www.mediafire.com')&&/^\/(file|download)\//i.test(u.pathname);const isEnhancerRepo=(target==='wa_enhancer_ori'||target==='wa_enhancer_biz')&&u&&u.protocol==='https:'&&u.hostname==='github.com'&&u.pathname.replace(/\/$/,'')==='/Dev4Mod/waenhancer';if(!u||((target==='wa_enhancer_ori'||target==='wa_enhancer_biz')?!isEnhancerRepo:!isMediaFire)){fail('Link tujuan belum valid','Periksa link untuk '+row.querySelector('.target-choice span').textContent+'.');row.querySelector('.target-url').focus();return;}
 if(version&&!/^[0-9]+(?:[._+-][0-9A-Za-z]+)*$/.test(version)){fail('Versi tidak valid','Masukkan angka versi saja, contoh 26.97 atau 2.26.10.72.');row.querySelector('.target-version').focus();return;}
 items[target]={mediafire_url:url,version_suffix:version?(/^[vV]/.test(version)?version:'V'+version):''};}
 if(!confirm('Publikasikan '+selected.length+' target ke Web Utama?'))return;
 pushButton.disabled=true;pushButton.textContent='Mengirim…';result.className='publish-result';result.innerHTML='<span class="result-icon">…</span><div><strong>Workflow sedang dimulai</strong><p>Menunggu GitHub Actions menjalankan publikasi.</p></div>';
 try{const response=await bridgeFetch(PUSH_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+adminKey},body:JSON.stringify({action:'update_download_links',mode:'link',items})});const data=await response.json().catch(()=>({}));
 if(!response.ok||data.success!==true){fail('FAILED · Permintaan ditolak',data.message||('Server mengembalikan HTTP '+response.status+'.'));return;}
 if(!data.run_id){result.className='publish-result';result.innerHTML='<span class="result-icon">…</span><div><strong>Workflow diterima, status belum tersedia</strong><p>Periksa GitHub Actions; belum dinyatakan DONE.</p><p><a href="https://github.com/DickyNews/download/actions/workflows/publish-web-utama-link.yml" target="_blank" rel="noopener" style="color:#ffdf35;font-weight:800">LIHAT WORKFLOW ↗</a></p></div>';return;}
 const runId=String(data.run_id);if(!/^\d+$/.test(runId))throw Error('ID workflow tidak valid.');let completed=false;result.innerHTML='<span class="result-icon">…</span><div><strong>Publikasi berjalan</strong><p>Memeriksa hasil GitHub Actions…</p></div>';
 for(let i=0;i<60;i++){await new Promise(resolve=>setTimeout(resolve,3000));const sr=await bridgeFetch(PUSH_ENDPOINT+'/status?run_id='+encodeURIComponent(runId),{headers:{'Authorization':'Bearer '+adminKey}});const st=await sr.json().catch(()=>({}));if(!sr.ok||st.success!==true)throw new Error(st.message||'Tidak bisa membaca status workflow.');if(st.status==='completed'){completed=true;if(st.conclusion==='success'){result.className='publish-result done';result.innerHTML='<span class="result-icon">✓</span><div><strong>DONE · Workflow berhasil</strong><p>Publikasi berhasil untuk '+selected.length+' aplikasi. <a href="https://github.com/DickyNews/download/actions/runs/'+runId+'" target="_blank" rel="noopener" style="color:#ffdf35">Lihat log ↗</a></p></div>';}else fail('FAILED · Workflow tidak berhasil','GitHub Actions selesai dengan status '+String(st.conclusion||'unknown')+'. Web Utama belum dinyatakan berhasil.');break;}}
 if(!completed){result.className='publish-result';result.innerHTML='<span class="result-icon">…</span><div><strong>Publikasi masih berjalan</strong><p>Belum ada konfirmasi selesai. <a href="https://github.com/DickyNews/download/actions/workflows/publish-web-utama-link.yml" target="_blank" rel="noopener" style="color:#ffdf35">Periksa GitHub Actions ↗</a></p></div>';}
 }catch(error){fail('FAILED · Status belum terverifikasi',error.message||'Worker tidak dapat dihubungi.');}finally{pushButton.disabled=false;syncLikeFields();}
});
