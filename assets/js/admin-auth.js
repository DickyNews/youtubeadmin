const PUSH_ENDPOINT='https://dickynews-publisher.alinkdicky45.workers.dev';
const ADMIN_KEY_STORAGE='dickynews_worker_admin_key_v1';
const adminKeyInput=document.getElementById('publishAdminKey');
function getAdminKey(){const typed=adminKeyInput.value.trim();if(typed){try{localStorage.setItem(ADMIN_KEY_STORAGE,typed);document.getElementById('adminKeyHint').textContent='Kunci tersimpan di browser ini. Berikutnya tidak perlu mengetik lagi.';}catch(e){}return typed;}try{return localStorage.getItem(ADMIN_KEY_STORAGE)||'';}catch(e){return '';}}
try{const savedAdminKey=localStorage.getItem(ADMIN_KEY_STORAGE);if(savedAdminKey){adminKeyInput.value=savedAdminKey;document.getElementById('adminKeyHint').textContent='Kunci admin sudah tersimpan di browser ini; input otomatis terisi.';}}catch(e){}
adminKeyInput.addEventListener('change',()=>{if(adminKeyInput.value.trim())getAdminKey();});
