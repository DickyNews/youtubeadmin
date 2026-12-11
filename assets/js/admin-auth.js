// Session credentials are distinct from the Worker key. Worker upstream remains server-only.
const PUSH_ENDPOINT='https://dickynews-publisher.alinkdicky45.workers.dev';
const SESSION_ENDPOINT='https://dickynews-publisher.alinkdicky45.workers.dev';
const ADMIN_KEY_STORAGE='dickynews_worker_admin_key_v1',SESSION_STORAGE='dn_youtube_worker_session_v2';
let sessionToken='',workerConnected=false;
try{sessionToken=sessionStorage.getItem(SESSION_STORAGE)||''}catch{}
function getAdminKey(){return sessionToken;}
function saveSession(token){sessionToken=token;try{if(token)sessionStorage.setItem(SESSION_STORAGE,token);else sessionStorage.removeItem(SESSION_STORAGE)}catch{}}
async function sessionFetch(path,options={}){const headers={...options.headers};if(sessionToken)headers.Authorization='Bearer '+sessionToken;return fetch(SESSION_ENDPOINT+path,{...options,headers,cache:'no-store'});}
function lockSession(message){saveSession('');workerConnected=false;const shell=document.getElementById('adminShell'),screen=document.getElementById('loginScreen');if(shell)shell.hidden=true;if(screen)screen.hidden=false;const status=document.getElementById('loginStatus');if(status)status.textContent=message||'Silakan login.';}
async function bridgeFetch(url,options={}){const r=await fetch(url,{...options,cache:'no-store'});if(r.status===401){const check=await sessionFetch('/session').catch(()=>null);if(check?.status===401){lockSession('Sesi berakhir. Silakan login kembali.');}else if(check?.ok){updateConnection(false);}}return r;}
function updateConnection(connected){workerConnected=connected;const badge=document.getElementById('authBadge');if(!badge)return;badge.textContent=connected?'Worker terhubung':'Worker belum terhubung';badge.className='tag '+(connected?'ok':'');}
function revealSession(data){try{localStorage.removeItem(ADMIN_KEY_STORAGE)}catch{}document.getElementById('loginScreen').hidden=true;document.getElementById('adminShell').hidden=false;updateConnection(data.connected===true);document.dispatchEvent(new Event('dn-session-ready'));}
async function mountSession(){
 const params=new URLSearchParams(location.search);if(params.get('module')&&params.get('v'))return;
 const $id=id=>document.getElementById(id),form=$id('loginForm'),status=$id('loginStatus'),submit=$id('loginSubmit');
 form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;status.textContent='Memverifikasi…';try{const r=await fetch(SESSION_ENDPOINT+'/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:$id('loginUsername').value.trim(),password:$id('loginPassword').value}),cache:'no-store'});const data=await r.json();if(!r.ok||data.success!==true||!data.session)throw Error(data.message||'Login gagal.');saveSession(data.session);$id('loginPassword').value='';status.textContent='';revealSession(data);}catch(e){status.textContent=e.message||'Login gagal.';}finally{submit.disabled=false;}});
 $id('logoutAdmin').onclick=async()=>{if(!confirm('Keluar dari sesi admin ini?'))return;try{const r=await sessionFetch('/logout',{method:'POST'});if(!r.ok&&r.status!==401)throw Error();lockSession('Sesi telah ditutup.');location.reload();}catch{alert('Logout server belum terverifikasi. Coba kembali.');}};
 try{localStorage.removeItem(ADMIN_KEY_STORAGE)}catch{}
 if(sessionToken){try{const r=await sessionFetch('/session');const data=await r.json();if(!r.ok||data.success!==true)throw Error();revealSession(data);return;}catch{lockSession('Sesi tidak tersedia. Silakan login kembali.');}}else lockSession('Silakan login.');
}
