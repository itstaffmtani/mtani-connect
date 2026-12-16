# MTani Connect

Website kalender publik untuk berbagi **satu akun/lisensi Zoom** ke banyak orang tanpa harus menghubungi pemegang kredensial.
Siapa pun bisa melihat jadwal, memesan slot, dan langsung mendapat link meeting (+ host key bila menjadi host).

- **Frontend:** Next.js 16 (App Router) + Tailwind CSS 4
- **Backend:** Next.js Route Handlers (satu proses, satu deploy) + SQLite (`better-sqlite3`)
- **Zoom:** Server-to-Server OAuth, Create/Update/Delete Meeting API
- **Mode demo:** tanpa kredensial Zoom, aplikasi tetap jalan dengan link palsu

---

## Menjalankan

```bash
cp .env.example .env      # biarkan kosong untuk mode demo
npm install
npm run dev               # http://localhost:3000
npm test                  # unit test logika alokasi & service
```

Produksi:

```bash
npm run build && npm start
# atau
docker build -t zoom-scheduler . && docker run -p 3000:3000 -v $(pwd)/data:/app/data --env-file .env zoom-scheduler
```

Butuh Node.js ≥ 20.9. Berjalan di Linux, macOS, dan Windows (`better-sqlite3` menyediakan binary prebuilt).

> Di Windows PowerShell, ganti `cp .env.example .env` dengan `Copy-Item .env.example .env`.

---

## Password Authentication

Website bisa dikunci dengan **satu password bersama**. Password **tidak disimpan sebagai teks biasa**: di `.env`
hanya ada hash Argon2id, dan dibuat melalui script dengan menjalankan command `npm run hash-password`.

- `APP_PASSWORD_HASH` **kosong** → website terbuka untuk siapa saja (tidak ada halaman login).
- `APP_PASSWORD_HASH` **terisi** → pengunjung diarahkan ke `/login` dan harus memasukkan password.
- Hash **rusak/salah format** → akses ditutup total (bukan dibuka), dan halaman login menampilkan pesan error.

### Membuat & memasang password, langkah demi langkah

**1. Pastikan dependensi sudah terpasang** (cukup sekali, di folder project):

```bash
npm install
```

**2. Jalankan generator hash:**

```bash
npm run hash-password
```

**3. Ketik password** saat diminta. Ketikan tidak akan tampil di layar (itu normal, bukan error):

```
Password baru      : ********      ← minimal 8, maksimal 256 karakter
Ulangi password    : ********
```

Jika kedua isian berbeda atau kurang dari 8 karakter, script berhenti dengan pesan `✗` dan Anda tinggal mengulang dari langkah 2.

**4. Salin baris hasilnya.** Output-nya kurang lebih seperti ini:

```
✓ Hash created ! copy and paste to .env (APP_PASSWORD_HASH):

APP_PASSWORD_HASH=\$argon2id\$v=19\$m=19456,t=2,p=1\$xxxxxxxxxxxx\$yyyyyyyyyyyyyyyyyyyyyyyy

please restart the server.
```

Salin **satu baris lengkap yang diawali `APP_PASSWORD_HASH=`**, persis seperti yang tercetak.

> ⚠️ **Jangan hapus tanda `\` sebelum setiap `$`.** Next.js menganggap `$` di file `.env` sebagai variabel, sehingga hash
> tanpa `\` akan terpotong dan login selalu gagal. Script sudah menambahkan `\` otomatis, jadi tinggal salin apa adanya.
> Jangan juga membungkus nilainya dengan tanda kutip atau menambahkan spasi di sekitar `=`.

**5. Tempel ke file `.env`** (di root project, sejajar dengan `package.json`). Bila baris `APP_PASSWORD_HASH=` sudah ada,
**timpa** barisnya; jangan membuat dua baris.

```env
# ─── Login ──────────────────────────────────────────────────
APP_PASSWORD_HASH=\$argon2id\$v=19\$m=19456,t=2,p=1\$xxxxxxxxxxxx\$yyyyyyyyyyyyyyyyyyyyyyyy
```

**6. Restart server.** Perubahan `.env` hanya terbaca saat start, jadi hentikan (`Ctrl+C`) lalu jalankan ulang `npm run dev`
(atau `npm start` / restart container di produksi).

**7. Cek hasilnya.** Buka `http://localhost:3000`, Anda harus diarahkan ke `/login`. Masukkan password dari langkah 3.

### Mengganti password

Ulangi langkah 2–6. Hash lama diganti dengan yang baru. Secara default kunci penanda sesi diturunkan dari hash, sehingga
**semua orang yang sedang login otomatis keluar** setelah password diganti (kecuali `AUTH_SECRET` diisi manual, lihat di bawah).

### Opsi tambahan

Semuanya opsional, tulis di `.env` bersama `APP_PASSWORD_HASH`:

| Variabel             | Default | Keterangan                                                                                                                                                                                                      |
| -------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_SCOPE`         | `all`   | `all` = seluruh website dikunci. `booking` = kalender & detail tetap publik, hanya halaman buat jadwal (`/book`) dan kelola (`/manage/…`) yang meminta password.                                                |
| `AUTH_SESSION_DAYS`  | `7`     | Lama sesi login (1–90 hari) sebelum diminta password lagi.                                                                                                                                                      |
| `AUTH_SECRET`        | –       | Kunci penanda cookie sesi. Bila diisi, ganti password **tidak** mengeluarkan user yang sedang login. Gunakan string acak panjang, mis. hasil `openssl rand -hex 32`.                                            |
| `IT_CONTACTS`        | –       | Kontak Staff IT yang tampil di halaman login, untuk orang yang belum tahu password. Format `Nama: Nomor`, pisahkan dengan koma (nama tidak boleh mengandung koma). Nomor berawalan `0` otomatis dianggap `+62`. |
| `IT_CONTACT_MESSAGE` | –       | Pesan pembuka otomatis saat tombol WhatsApp ke Staff IT ditekan.                                                                                                                                                |

### Pemakaian di Docker / hosting

Nilai `APP_PASSWORD_HASH` disalin **sama persis** seperti di `.env` (dengan `\$`). Aplikasi menormalkan `\$` maupun `$`,
jadi bisa dipakai lewat `--env-file .env` maupun diisi manual di panel hosting.

### Pemecahan masalah

| Gejala                                                | Penyebab & solusi                                                                                                      |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Halaman menampilkan _"APP_PASSWORD_HASH tidak valid"_ | Hash terpotong atau `\` hilang. Buat ulang dengan `npm run hash-password` dan salin satu baris penuh.                  |
| Password benar tapi selalu ditolak                    | Biasanya `\` sebelum `$` terhapus, atau server belum di-restart setelah mengedit `.env`.                               |
| Tidak ada halaman login sama sekali                   | `APP_PASSWORD_HASH` kosong / tidak terbaca. Pastikan file bernama tepat `.env` (bukan `.env.example` atau `.env.txt`). |
| `Password minimal 8 karakter`                         | Gunakan password yang lebih panjang.                                                                                   |
| Lupa password                                         | Tidak bisa dipulihkan (hash satu arah). Buat password baru dengan langkah 2–6.                                         |

### Tanpa prompt interaktif (otomasi / CI)

Bila stdin bukan terminal, script membaca baris pertama dari pipe dan **tidak** meminta konfirmasi ulang:

```bash
echo "password-saya-yang-panjang" | npm run hash-password --silent
```

Cara ini meninggalkan password di riwayat shell, jadi hindari untuk password sungguhan di mesin bersama.

---

## Aturan alokasi (inti aplikasi)

Fakta dasarnya: **1 lisensi Zoom hanya bisa menjalankan 1 meeting pada satu waktu.** Karena itu semua jadwal yang jamnya
beririsan wajib berbagi satu Zoom meeting.

| Situasi                                    | Hasil                                                                                                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slot kosong                                | Zoom meeting baru dibuat. Pemesan = **host**, mendapat link + **host key**.                                                                                            |
| Beririsan dengan 1 meeting                 | Masuk ke meeting yang sama sebagai **breakout room** (nama room = nama meeting-nya). Jendela waktu meeting diperluas bila perlu. Breakout **tidak** mendapat host key. |
| Beririsan dengan ≥ 2 meeting berbeda       | **Ditolak.** Menggabungkan berarti mengubah link yang sudah dibagikan ke orang lain.                                                                                   |
| Breakout room penuh (`MAX_BREAKOUT_ROOMS`) | Ditolak.                                                                                                                                                               |
| Host membatalkan                           | Pemesan breakout **paling awal** otomatis naik jadi host (host key muncul di halaman kelolanya). Topik & daftar room di Zoom ikut diperbarui.                          |
| Semua pemesan membatalkan                  | Zoom meeting dihapus.                                                                                                                                                  |

Contoh kasus: `MCP: laporan akhir tahun` (09:00–11:00, submit duluan) dan `KAR x SBE: sales` (09:00–10:30)
→ 1 Zoom meeting berjudul _"MCP: laporan akhir tahun (+1 breakout)"_, MCP host, KAR x SBE mendapat room `KAR x SBE: sales`.

Formulir menampilkan status slot secara langsung (kosong / akan jadi breakout / ditolak) sebelum submit.

### Keandalan

- **Race condition:** semua operasi tulis diserialisasi dengan mutex, sehingga dua submit di detik yang sama tidak membuat dua meeting bentrok. Ada test-nya.
- **Konsistensi Zoom ↔ DB:** Zoom dipanggil dulu, lalu DB dalam transaksi. Jika DB gagal, perubahan di Zoom dikompensasi (meeting dihapus / payload dikembalikan).
- **Token kelola:** link `/manage/<token>` adalah satu-satunya akses ke host key & pembatalan. Yang disimpan hanya hash SHA-256 token tersebut; halaman ini juga `noindex` & `no-referrer`.

---

## Setup Zoom (mode live)

1. **marketplace.zoom.us → Develop → Build App → Server-to-Server OAuth App.** Catat Account ID, Client ID, Client Secret.
2. **Scopes:** `meeting:write:admin` dan `meeting:read:admin` (atau padanan granularnya: `meeting:write:meeting:admin`,
   `meeting:update:meeting:admin`, `meeting:delete:meeting:admin`). Aktifkan app-nya.
3. **Pengaturan akun Zoom** (zoom.us → Settings), pastikan tidak dikunci admin:
   - _Breakout room_ = ON, dan centang _Allow host to assign participants to breakout rooms when scheduling_
   - _Allow participants to join before host_ = ON
   - _Waiting room_ = OFF (kalau ON, join-before-host tidak berfungsi)
4. **Host key:** zoom.us → Profile → Host Key. Salin ke `ZOOM_HOST_KEY`.
   Zoom **sudah tidak mengembalikan host key lewat API** (dihapus demi keamanan), jadi nilainya harus diisi manual.
5. Isi `.env` lalu restart. Badge "Mode demo" di header akan hilang.

### Batasan Zoom yang perlu diketahui pengguna

- **Host key berlaku untuk seluruh akun**, bukan per meeting. Siapa pun yang pernah menjadi host bisa memakainya lagi nanti.
  Rotasi secara berkala (ubah di Profile Zoom lalu perbarui `.env`). Rotasi otomatis bisa ditambahkan via `PATCH /users/{userId}` dengan field `host_key`.
- **Breakout room baru bisa dibuka oleh host.** Grup breakout bergantung pada host utama untuk menekan _Open All Rooms_.
  Halaman host sudah berisi instruksi ini, termasuk larangan _End Meeting for All_ sebelum jadwal breakout terakhir selesai.
- **Pre-assign peserta via email hanya berlaku bagi peserta yang login akun Zoom** dengan email tersebut. Peserta lain dipindahkan manual oleh host.
- Jika seseorang memesan breakout saat meeting **sudah berjalan**, room baru tidak muncul otomatis di meeting yang sedang live. UI memberi peringatan agar host membuat room manual.

---

## Konfigurasi (`.env`)

| Variabel                                                  | Default               | Keterangan                                                    |
| --------------------------------------------------------- | --------------------- | ------------------------------------------------------------- |
| `ZOOM_MODE`                                               | otomatis              | `mock` / `live`. Kosong = live bila 3 kredensial terisi.      |
| `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET` | –                     | Kredensial S2S OAuth.                                         |
| `ZOOM_USER_ID`                                            | `me`                  | User pemilik lisensi (email atau `me`).                       |
| `ZOOM_HOST_KEY`                                           | –                     | Host key user tersebut.                                       |
| `APP_TIMEZONE`                                            | `Asia/Jakarta`        | Semua input & tampilan memakai zona ini; DB menyimpan UTC.    |
| `DATABASE_PATH`                                           | `./data/scheduler.db` | Lokasi file SQLite.                                           |
| `BOOKING_ACCESS_CODE`                                     | –                     | Bila diisi, form meminta kode ini (cegah orang luar memesan). |
| `SLOT_BUFFER_MINUTES`                                     | `0`                   | Jeda antar meeting yang tetap dianggap bentrok.               |
| `MAX_BREAKOUT_ROOMS`                                      | `20`                  | Batas breakout per meeting (Zoom maks. 100).                  |

---

## Struktur kode

```
src/lib/planner.ts          ← aturan host/breakout (pure function, tanpa I/O)
src/lib/booking-service.ts  ← orkestrasi: lock → plan → Zoom → DB (+ kompensasi)
src/lib/zoom/payload.ts     ← bangun payload Create/Update Meeting (pure)
src/lib/zoom/gateway.ts     ← klien Zoom live (S2S OAuth, retry 401/429) & mock
src/lib/repo.ts, db.ts      ← SQLite: skema, migrasi, query
src/app/page.tsx            ← kalender bulanan + detail hari
src/app/book/               ← form + cek slot langsung
src/app/manage/[token]/     ← link, passcode, host key, instruksi, pembatalan
src/app/api/                ← GET/POST /api/bookings, POST /api/preview, DELETE /api/manage/:token
tests/                      ← unit test planner & service (DB in-memory + Zoom mock)
```

**Porting ke Laravel/Filament:** `planner.ts` dan `payload.ts` sengaja dibuat pure tanpa dependensi framework, jadi bisa
diterjemahkan langsung ke PHP class. Ganti `Mutex` dengan `Cache::lock()`, dan `Repo` dengan Eloquent model `Session` / `Booking`.

**Scaling:** mutex di sini cukup untuk 1 instance (VPS/Docker). Untuk multi-instance atau serverless (mis. Vercel), ganti
SQLite dengan Postgres dan mutex dengan lock terdistribusi (Postgres advisory lock / Redis) di `booking-service.ts`.

## API

| Method   | Path                              | Keterangan                                                       |
| -------- | --------------------------------- | ---------------------------------------------------------------- |
| `GET`    | `/api/bookings?from=<ms>&to=<ms>` | Daftar jadwal publik (tanpa host key).                           |
| `POST`   | `/api/preview`                    | `{date, startTime, endTime}` → `free` / `breakout` / `rejected`. |
| `POST`   | `/api/bookings`                   | Buat jadwal → `{role, manageUrl}`.                               |
| `DELETE` | `/api/manage/:token`              | Batalkan jadwal.                                                 |
