# Dicky News YouTube Admin

Arsitektur produksi hanya menggunakan dua website:

- `DickyNews/youtubeadmin`: satu pusat admin untuk generator Link Dicky News, generator Like & Comment, pengaturan enam tugas sosial, dan publikasi tombol download.
- `DickyNews/download`: Web Utama di `https://official.dickynews.com/`, yang menjalankan unlocker dan alur download.

Repository lama `linkdickynews` dan `linklikecomment` adalah sumber logika yang dipindahkan. Keduanya tidak lagi menjadi website operasional terpisah untuk link baru.

## Alur Link Dicky News

1. Admin memilih target tombol dan memasukkan URL tujuan serta versi.
2. YouTube Admin mengirim konfigurasi ke Cloudflare Worker.
3. Worker menjalankan GitHub Actions di repository `download`.
4. Workflow memperbarui hanya target yang dipilih menjadi URL `?module=link&v=` di Web Utama.
5. Web Utama menampilkan enam tugas berurutan: Follow Saluran WhatsApp, Subscribe YouTube Utama, Subscribe YouTube Kedua, Follow Instagram, Follow TikTok, dan Follow Facebook.
6. Setiap tugas mempertahankan pola klik, timer 15 detik, percobaan ulang, lalu lanjut ke tugas berikutnya.
7. Setelah enam tugas selesai, tombol akses tujuan ditampilkan.
8. Jalur VIP `method=bypass` melewati enam tugas dan membuka tujuan.

## Alur Like & Comment

1. Admin memasukkan URL video YouTube dan password VIP.
2. YouTube Admin membuat payload JSON asli `{yt, ps}`, mengubahnya menjadi Base64URL, lalu menghasilkan `https://official.dickynews.com/?module=like&v=<payload>`.
3. Password VIP yang benar mengarahkan pengguna ke Web Utama dengan `?method=bypass`.
4. Tombol Like & Comment tanpa password langsung mengarahkan pengguna ke Web Utama tanpa bypass.
5. Pada Web Utama, pengguna memilih tombol DOWNLOAD. Jalur normal menjalankan lima tugas sosial; jalur VIP melewati tugas dan membuka tujuan.
6. Tombol Like & Comment tidak menjalankan timer di halaman unlocker dan tidak membuka video secara terpisah. Tugas Like & Comment tetap mengikuti alur Web Utama yang asli.

Catatan: Base64URL adalah encoding, bukan enkripsi. Payload mempertahankan format lama agar perilaku generator dan kompatibilitas logika tetap sama.

## Sinkronisasi dan keamanan

- Konfigurasi enam tugas sosial disimpan di Cloudflare KV melalui endpoint admin dan dibaca Web Utama. Tugas WhatsApp memakai URL saluran yang dapat diatur dari panel admin; default-nya adalah https://whatsapp.com/channel/0029VbEWo9t0lwgmsyTMOM2S.
- TikTok dikunci ke `https://www.tiktok.com/@dickynewsofficial`.
- Worker hanya menerima publikasi mode Link Dicky News. Generator Like & Comment menyimpan URL video melalui `/like-config`, lalu membuat payload lokal dengan format asli; password tidak dikirim ke Worker atau GitHub Actions.
- Worker secrets tetap berada di Cloudflare, bukan di HTML atau repository.
- Origin yang diizinkan: `https://dickynews.github.io` dan `https://official.dickynews.com`.
- Repository lama jangan dihapus sebelum kedua alur lolos uji end-to-end.

## Struktur DNMA

- `index.html`: markup dan urutan pemuatan modul.
- `assets/css/admin.css`: seluruh presentasi asli.
- `assets/js/drafts.js`: draf, tab, konfigurasi sosial dan ekspor/impor.
- `assets/js/publish-ui.js`: mode generator dan form target.
- `assets/js/admin-auth.js`: akses Worker dan penyimpanan kunci yang sudah ada.
- `assets/js/direct-access.js`: akses Web Utama dan tujuan langsung.
- `assets/js/publisher.js`: generator dan publikasi melalui Worker.
- `assets/js/bootstrap.js`: pemulihan draf.
- `assets/js/legacy-unlocker.js`: kompatibilitas route lama.
- `cloudflare-worker.js` dan `wrangler.jsonc`: tetap utuh, tidak perlu redeploy Worker untuk migrasi ini.
- `scripts/validate-bridge.cjs`: kontrak lintas repository. Sumber kontrak berada di `DickyNews/download/contracts/bridge-v1.json`.

Catatan: akses client-side legacy dan password Base64URL tidak merupakan batas autentikasi. Jangan menggunakan password tersebut sebagai password akun atau rahasia lain.

## Operations Console

The publishing workspace uses DNMA modules and light/dark themes. Social configuration is loaded from Worker KV before editing; the TikTok URL remains fixed. Drafts are explicitly local and may populate selected generator targets. Admin key verification and local removal are separate from server-side key rotation. Legacy public routes and Worker are unchanged.

## Session login

The VPS session gateway authenticates administrator credentials, stores only a password hash, and proxies an allowlisted Worker bridge. The previous local Worker key can be migrated once after login. No plaintext credentials are committed. Browser sessions are stored per tab and expire after 12 hours. Worker itself remains unchanged.

## Worker-only login migration (staging branch)

No VPS dependency. Configure Cloudflare Worker secret `YOUTUBE_ADMIN_PASSWORD_HASH` to a salted PBKDF2-SHA256 verifier (100,000 rounds, 16-byte salt, 32-byte output, format `pbkdf2-sha256$100000$<salt hex>$<hash hex>`); never commit it. Keep existing `GITHUB_TOKEN` and `ADMIN_API_KEY` secret bindings. Deploy the updated Worker with its existing KV namespace and rate limiter binding `YOUTUBE_LOGIN_LIMIT` from wrangler.jsonc. Verify the login endpoint before merging this branch. The browser only stores an opaque session token per tab. Session expiry and revocation use KV (eventually consistent across Cloudflare locations); rate limiting is per Cloudflare location. Existing API key compatibility stays server-side. Private GitHub Pages requires an eligible paid GitHub plan; preserve public publishing and custom-domain DNS before visibility changes. Configure a read-only fine-grained token for the download repository in youtubeadmin Actions secret `BRIDGE_READ_TOKEN` before making download private. No credentials or password verifier are embedded in HTML or source.

### Custom domain

The staged Worker deploy serves only the allowlisted static browser assets at `https://youtubeadmin.dickynews.com`. The existing workers.dev API remains available to the public download site. Run `node scripts/build-admin.mjs` before Wrangler deploy. The Worker session login is restricted to the new admin origin. The production DNS and Worker route must be activated in Cloudflare before changing repository visibility or removing the old host.
