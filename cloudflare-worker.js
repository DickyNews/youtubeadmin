/**
 * Cloudflare Worker bridge for Web Utama publishing.
 *
 * Required Worker secrets:
 *   GITHUB_TOKEN  - fine-grained PAT restricted to DickyNews/download,
 *                   Contents: Read and write; Actions: Read and write.
 *   ADMIN_API_KEY - long random value used by the protected admin frontend.
 *
 * Configure ADMIN_API_KEY only after the admin page is protected from public
 * access (for example with Cloudflare Access). Never put a GitHub token in HTML.
 * Worker variables:
 *   ALLOWED_ORIGIN = https://dickynews.github.io
 *
 * This endpoint dispatches the GitHub Actions workflow and polls for a run
 * associated with the workflow file. A workflow dispatch API call is accepted
 * asynchronously, so the caller should poll /status?run_id=... if needed.
 */
const OWNER = "DickyNews";
const REPO = "download";
const WORKFLOW = "publish-web-utama-link.yml";
const BRANCH = "main";
const ALLOWED_TARGETS = new Set([
  "gb_WA_pro", "mb_WA", "delta_WA", "lite_x_WA",
  "wa_enhancer_ori", "wa_enhancer_biz"
]);

function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST,GET,OPTIONS",
      "access-control-allow-headers": "content-type,authorization",
      "vary": "Origin"
    }
  });
}

function validMediaFire(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" &&
      ["mediafire.com", "www.mediafire.com"].includes(u.hostname) &&
      /^\/(file|download)\//.test(u.pathname);
  } catch { return false; }
}

function validTargetUrl(target, value) {
  if (target === "wa_enhancer_ori" || target === "wa_enhancer_biz") {
    try {
      const u = new URL(value);
      return u.protocol === "https:" && u.hostname === "github.com" &&
        u.pathname.replace(/\/$/, "") === "/Dev4Mod/waenhancer";
    } catch { return false; }
  }
  return validMediaFire(value);
}

async function gh(path, env, method = "GET", body) {
  return fetch("https://api.github.com" + path, {
    method,
    headers: {
      "accept": "application/vnd.github+json",
      "authorization": "Bearer " + env.GITHUB_TOKEN,
      "x-github-api-version": "2022-11-28",
      "user-agent": "DickyNews-Web-Publisher",
      ...(body ? {"content-type": "application/json"} : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
}


/* Worker-native administrator sessions. Secrets configured in Cloudflare only. */
const LOGIN_ORIGIN = "https://youtubeadmin.dickynews.com";
const LOGIN_TTL = 43200;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,"0")).join("");
async function sha(value){return hex(await crypto.subtle.digest("SHA-256",enc.encode(value)));}
async function sameSecret(a,b){
  const x=await sha(a),y=await sha(b);let different=0;
  for(let i=0;i<x.length;i++)different|=x.charCodeAt(i)^y.charCodeAt(i);
  return different===0;
}
async function verifyPassword(password,verifier){
  if(typeof verifier!=="string"||!/^pbkdf2-sha256\$100000\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(verifier))return false;
  const [,rounds,salt,expected]=verifier.split("$");
  const saltBytes=new Uint8Array(salt.match(/../g).map(x=>parseInt(x,16)));
  const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:saltBytes,iterations:Number(rounds),hash:"SHA-256"},material,256);
  return sameSecret(hex(bits),expected);
}
async function sessionKey(request){
  const token=(request.headers.get("Authorization")||"").match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  return token?"yt_admin_session:"+await sha(token):null;
}
async function validSession(request,env){
  if(request.headers.get("Origin")!==LOGIN_ORIGIN||!env.DICKY_VISITOR_COUNTER)return false;
  const key=await sessionKey(request);
  return key?await env.DICKY_VISITOR_COUNTER.get(key)==="1":false;
}
async function loginRoute(request,env,origin){
  if(origin!==LOGIN_ORIGIN)return json({success:false,message:"Origin tidak diizinkan."},403,origin);
  if(!env.YOUTUBE_ADMIN_PASSWORD_HASH||!env.GITHUB_TOKEN||!env.ADMIN_API_KEY||!env.DICKY_VISITOR_COUNTER||!env.YOUTUBE_LOGIN_LIMIT)
    return json({success:false,message:"Login Worker belum dikonfigurasi."},503,origin);
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  if(!(await env.YOUTUBE_LOGIN_LIMIT.limit({key:ip})).success)return json({success:false,message:"Terlalu banyak percobaan login. Coba lagi nanti."},429,origin);
  let data;try{
    if(Number(request.headers.get("Content-Length")||0)>2048)throw Error();
    const text=await request.text();if(text.length>2048)throw Error();data=JSON.parse(text);
  }catch{return json({success:false,message:"Permintaan login tidak valid."},400,origin);}
  if(typeof data?.username!=="string"||typeof data?.password!=="string"||data.username.length>64||data.password.length>256)return json({success:false,message:"Username atau password salah."},401,origin);
  const pass=await verifyPassword(data.password,env.YOUTUBE_ADMIN_PASSWORD_HASH);
  if(!pass||data.username!=="dickynews")return json({success:false,message:"Username atau password salah."},401,origin);
  const session=hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DICKY_VISITOR_COUNTER.put("yt_admin_session:"+await sha(session),"1",{expirationTtl:LOGIN_TTL});
  return json({success:true,session,expires_in:LOGIN_TTL,connected:true},200,origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigins = String(env.ALLOWED_ORIGINS || env.ALLOWED_ORIGIN || "https://dickynews.github.io").split(",").map(v => v.trim()).filter(Boolean);
    const allowedOrigin = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
    const requestUrl = new URL(request.url);
    const url = requestUrl;

    // Static admin assets only on the custom admin domain, not the public API host.
    if (url.hostname === "youtubeadmin.dickynews.com" && ["GET","HEAD"].includes(request.method) && (url.pathname === "/" || url.pathname === "/index.html" || /^\/assets\/(?:css|js)\/[\w.-]+$/.test(url.pathname))) {
      return env.ADMIN_ASSETS.fetch(request);
    }

    // Public global visitor counter: one count per visitor fingerprint per 5-minute session.
    if (request.method === "GET" && requestUrl.pathname === "/visitor") {
      if (!env.DICKY_VISITOR_COUNTER) return json({success:false,message:"Visitor storage is not configured."},503,allowedOrigin);
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const ua = request.headers.get("User-Agent") || "unknown";
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "|" + ua));
      const fingerprint = [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("").slice(0,40);
      const sessionKey = "session:" + fingerprint;
      const alreadyCounted = await env.DICKY_VISITOR_COUNTER.get(sessionKey);
      if (!alreadyCounted) {
        const current = Number(await env.DICKY_VISITOR_COUNTER.get("total")) || 17875322;
        await env.DICKY_VISITOR_COUNTER.put("total", String(current + 1));
        await env.DICKY_VISITOR_COUNTER.put(sessionKey, "1", {expirationTtl:300});
      }
      const total = Number(await env.DICKY_VISITOR_COUNTER.get("total")) || 17875322;
      return json({success:true,total},200,allowedOrigin);
    }

    // Public, read-only health check. Deliberately returns no secrets or configuration.
    if (request.method === "GET" && requestUrl.pathname === "/health") {
      return new Response(JSON.stringify({success:true,service:"dickynews-publisher",status:"ok"}), {
        status: 200,
        headers: {"content-type":"application/json; charset=utf-8","cache-control":"no-store"}
      });
    }

    if (request.method === "GET" && requestUrl.pathname === "/social-config") {
      if (!env.DICKY_VISITOR_COUNTER) return json({success:false,message:"Penyimpanan konfigurasi belum tersedia."},503,allowedOrigin);
      let config=null; try { const raw=await env.DICKY_VISITOR_COUNTER.get("social_config"); config=raw?JSON.parse(raw):null; } catch {}
      if (config && typeof config === "object") config.socialTiktok = "https://www.tiktok.com/@dickynewsofficial";
      return json({success:true,config},200,allowedOrigin);
    }

    if (request.method === "OPTIONS") {
      if (!allowedOrigins.includes(origin)) return new Response(null, {status: 403});
      return new Response(null, {status: 204, headers: {
        "access-control-allow-origin": allowedOrigin,
        "access-control-allow-methods": "POST,GET,OPTIONS",
        "access-control-allow-headers": "content-type,authorization",
        "access-control-max-age": "86400",
        "vary": "Origin"
      }});
    }
    if (!allowedOrigins.includes(origin)) return json({success:false,message:"Origin tidak diizinkan."},403,allowedOrigin);
    if (request.method === "GET" && url.pathname === "/admin-ticket/consume") {
      if (!env.DICKY_VISITOR_COUNTER) return json({success:false,message:"Penyimpanan tiket belum tersedia."},503,allowedOrigin);
      const ticket = url.searchParams.get("ticket") || "";
      if (!/^[a-f0-9]{48}$/.test(ticket)) return json({success:false,message:"Tiket admin tidak valid."},400,allowedOrigin);
      const key = "admin_ticket:" + ticket;
      const stored = await env.DICKY_VISITOR_COUNTER.get(key);
      if (!stored) return json({success:false,message:"Tiket admin kedaluwarsa atau sudah digunakan."},401,allowedOrigin);
      await env.DICKY_VISITOR_COUNTER.delete(key);
      return json({success:true,expires_in:28800},200,allowedOrigin);
    }
    if (!env.GITHUB_TOKEN || !env.ADMIN_API_KEY) return json({success:false,message:"Secret Worker belum lengkap."},503,allowedOrigin);
    if (request.method==="POST" && url.pathname==="/login") return loginRoute(request,env,origin);
    if (url.pathname==="/session"||url.pathname==="/logout"){
      if(!await validSession(request,env))return json({success:false,message:"Sesi login berakhir."},401,allowedOrigin);
      if(request.method==="GET"&&url.pathname==="/session")return json({success:true,connected:true},200,allowedOrigin);
      if(request.method==="POST"&&url.pathname==="/logout"){await env.DICKY_VISITOR_COUNTER.delete(await sessionKey(request));return json({success:true},200,allowedOrigin);}
      return json({success:false,message:"Metode tidak didukung."},405,allowedOrigin);
    }
    const auth = request.headers.get("Authorization") || "";
    const legacyKey=auth==="Bearer "+env.ADMIN_API_KEY;
    if (!legacyKey && !await validSession(request,env)) return json({success:false,message:"Akses admin tidak sah."},401,allowedOrigin);

    if (request.method === "POST" && url.pathname === "/like-config") {
      if (!env.DICKY_VISITOR_COUNTER) return json({success:false,message:"Penyimpanan konfigurasi belum tersedia."},503,allowedOrigin);
      let body; try { body = await request.json(); } catch { return json({success:false,message:"JSON tidak valid."},400,allowedOrigin); }
      if (body.action !== "update_like_config" || typeof body.yt !== "string" || body.yt.length > 2048) return json({success:false,message:"Konfigurasi Like & Comment tidak valid."},400,allowedOrigin);
      let video; try { video = new URL(body.yt); } catch {}
      if (!video || video.protocol !== "https:" || !["youtube.com","www.youtube.com","m.youtube.com","youtu.be","www.youtu.be"].includes(video.hostname)) return json({success:false,message:"URL video YouTube tidak valid."},400,allowedOrigin);
      const config = { yt: video.href, updated_at: new Date().toISOString() };
      await env.DICKY_VISITOR_COUNTER.put("like_config", JSON.stringify(config));
      return json({success:true,message:"Konfigurasi Like & Comment tersimpan.",config},200,allowedOrigin);
    }

    if (request.method === "POST" && url.pathname === "/social-config") {
      if (!env.DICKY_VISITOR_COUNTER) return json({success:false,message:"Penyimpanan konfigurasi belum tersedia."},503,allowedOrigin);
      let body; try { body = await request.json(); } catch { return json({success:false,message:"JSON tidak valid."},400,allowedOrigin); }
      if (body.action !== "update_social_config" || !body.config || typeof body.config !== "object") return json({success:false,message:"Permintaan konfigurasi tidak valid."},400,allowedOrigin);
      const config = {}, fields = ["taskYtName","taskYtLink","taskVideoName","taskVideoLink","socialMainYt","socialSecondYt","socialInstagram","socialTiktok","socialFacebook","taskWhatsappName","socialWhatsappChannel"];
      for (const field of fields) { const value=body.config[field]; if(typeof value!=="string"||!value.trim()||value.length>500)return json({success:false,message:"Kolom tidak valid: "+field},400,allowedOrigin); config[field]=value.trim(); }
      config.socialTiktok = "https://www.tiktok.com/@dickynewsofficial";
      for (const field of ["taskYtLink","taskVideoLink","socialMainYt","socialSecondYt","socialInstagram","socialTiktok","socialFacebook","socialWhatsappChannel"]) { let u; try{u=new URL(config[field]);}catch{} if(!u||u.protocol!=="https:")return json({success:false,message:"URL HTTPS tidak valid: "+field},400,allowedOrigin); } const waChannel=new URL(config.socialWhatsappChannel); if(!["whatsapp.com","www.whatsapp.com"].includes(waChannel.hostname)||!/^\/channel\/[A-Za-z0-9]+\/?$/.test(waChannel.pathname))return json({success:false,message:"Link Saluran WhatsApp tidak valid."},400,allowedOrigin);
      await env.DICKY_VISITOR_COUNTER.put("social_config",JSON.stringify(config));
      return json({success:true,message:"Konfigurasi tugas sosial tersimpan."},200,allowedOrigin);
    }

    if (request.method === "POST" && url.pathname === "/admin-ticket") {
      if (!env.DICKY_VISITOR_COUNTER) return json({success:false,message:"Penyimpanan tiket belum tersedia."},503,allowedOrigin);
      const ticket = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2,"0")).join("");
      await env.DICKY_VISITOR_COUNTER.put("admin_ticket:" + ticket, "1", {expirationTtl:60});
      return json({success:true,ticket,expires_in:60},200,allowedOrigin);
    }

    if (request.method === "GET" && url.pathname.endsWith("/verify")) {
      return json({success:true,message:"Kunci admin valid."},200,allowedOrigin);
    }
    if (request.method === "GET" && url.pathname.endsWith("/status")) {
      const runId = url.searchParams.get("run_id");
      if (!/^\d+$/.test(runId || "")) return json({success:false,message:"run_id tidak valid."},400,allowedOrigin);
      const r = await gh(`/repos/${OWNER}/${REPO}/actions/runs/${runId}`,env);
      const data = await r.json();
      if (!r.ok) return json({success:false,message:"Gagal membaca status workflow."},r.status,allowedOrigin);
      return json({success:true,status:data.status,conclusion:data.conclusion,html_url:data.html_url},200,allowedOrigin);
    }
    if (request.method !== "POST") return json({success:false,message:"Metode tidak didukung."},405,allowedOrigin);

    let payload;
    try { payload = await request.json(); } catch { return json({success:false,message:"JSON tidak valid."},400,allowedOrigin); }
    if (payload.action !== "update_download_links") return json({success:false,message:"Action tidak dikenal."},400,allowedOrigin);
    if (payload.mode !== "link") return json({success:false,message:"Mode publikasi tidak dikenal."},400,allowedOrigin);
    const items = payload.items && typeof payload.items === "object" && !Array.isArray(payload.items) ? payload.items : {};
    const targets = Object.keys(items);
    if (!targets.length || targets.some(t => !ALLOWED_TARGETS.has(t)))
      return json({success:false,message:"Pilih tombol yang valid."},400,allowedOrigin);
    for (const target of targets) {
      const item = items[target] || {};
      if (!validTargetUrl(target, String(item.mediafire_url || "")))
        return json({success:false,message:"URL tujuan HTTPS tidak valid untuk " + target + "."},400,allowedOrigin);
      const suffix = String(item.version_suffix || "").trim();
      if (suffix && !/^[vV]?[0-9]+(?:[._+-][0-9A-Za-z]+)*$/.test(suffix))
        return json({success:false,message:"Format versi tidak valid untuk " + target + "."},400,allowedOrigin);
    }

    const requestId = crypto.randomUUID();
    const dispatch = await gh(`/repos/${OWNER}/${REPO}/actions/workflows/${WORKFLOW}/dispatches`,env,"POST",{
      ref: BRANCH,
      inputs: { target_config: JSON.stringify({ request_id: requestId, mode: "link", items }) }
    });
    if (dispatch.status !== 204) {
      const detail = await dispatch.text();
      return json({success:false,message:"GitHub menolak menjalankan workflow.",detail:detail.slice(0,300)},dispatch.status,allowedOrigin);
    }
    // workflow_dispatch returns 204 without a run ID. Find the newly created run.
    let runId = null;
    for (let attempt = 0; attempt < 8 && !runId; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 1000));
      const runsResponse = await gh(`/repos/${OWNER}/${REPO}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=10`,env);
      if (!runsResponse.ok) continue;
      const runsData = await runsResponse.json();
      const run = (runsData.workflow_runs || []).find(item =>
        item.event === "workflow_dispatch" &&
        String(item.display_title || "").includes(requestId)
      );
      if (run) runId = String(run.id);
    }
    if (!runId) return json({success:true,accepted:true,run_id:null,message:"Workflow diterima GitHub, tetapi ID proses belum tersedia. Periksa tab Actions."},202,allowedOrigin);
    return json({success:true,accepted:true,run_id:runId,message:"Workflow diterima GitHub."},202,allowedOrigin);
  }
};
