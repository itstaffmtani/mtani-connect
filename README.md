# Jadwal Zoom Bersama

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

---

## Aturan alokasi (inti aplikasi)

Fakta dasarnya: **1 lisensi Zoom hanya bisa menjalankan 1 meeting pada satu waktu.** Karena itu semua jadwal yang jamnya
beririsan wajib berbagi satu Zoom meeting.

| Situasi | Hasil |
|---|---|
| Slot kosong | Zoom meeting baru dibuat. Pemesan = **host**, mendapat link + **host key**. |
| Beririsan dengan 1 meeting | Masuk ke meeting yang sama sebagai **breakout room** (nama room = nama meeting-nya). Jendela waktu meeting diperluas bila perlu. Breakout **tidak** mendapat host key. |
| Beririsan dengan ≥ 2 meeting berbeda | **Ditolak.** Menggabungkan berarti mengubah link yang sudah dibagikan ke orang lain. |
| Breakout room penuh (`MAX_BREAKOUT_ROOMS`) | Ditolak. |
| Host membatalkan | Pemesan breakout **paling awal** otomatis naik jadi host (host key muncul di halaman kelolanya). Topik & daftar room di Zoom ikut diperbarui. |
| Semua pemesan membatalkan | Zoom meeting dihapus. |

Contoh kasus: `MCP: laporan akhir tahun` (09:00–11:00, submit duluan) dan `KAR x SBE: sales` (09:00–10:30)
→ 1 Zoom meeting berjudul *"MCP: laporan akhir tahun (+1 breakout)"*, MCP host, KAR x SBE mendapat room `KAR x SBE: sales`.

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
   - *Breakout room* = ON, dan centang *Allow host to assign participants to breakout rooms when scheduling*
   - *Allow participants to join before host* = ON
   - *Waiting room* = OFF (kalau ON, join-before-host tidak berfungsi)
4. **Host key:** zoom.us → Profile → Host Key. Salin ke `ZOOM_HOST_KEY`.
   Zoom **sudah tidak mengembalikan host key lewat API** (dihapus demi keamanan), jadi nilainya harus diisi manual.
5. Isi `.env` lalu restart. Badge "Mode demo" di header akan hilang.

### Batasan Zoom yang perlu diketahui pengguna

- **Host key berlaku untuk seluruh akun**, bukan per meeting. Siapa pun yang pernah menjadi host bisa memakainya lagi nanti.
  Rotasi secara berkala (ubah di Profile Zoom lalu perbarui `.env`). Rotasi otomatis bisa ditambahkan via `PATCH /users/{userId}` dengan field `host_key`.
- **Breakout room baru bisa dibuka oleh host.** Grup breakout bergantung pada host utama untuk menekan *Open All Rooms*.
  Halaman host sudah berisi instruksi ini, termasuk larangan *End Meeting for All* sebelum jadwal breakout terakhir selesai.
- **Pre-assign peserta via email hanya berlaku bagi peserta yang login akun Zoom** dengan email tersebut. Peserta lain dipindahkan manual oleh host.
- Jika seseorang memesan breakout saat meeting **sudah berjalan**, room baru tidak muncul otomatis di meeting yang sedang live. UI memberi peringatan agar host membuat room manual.

---

## Konfigurasi (`.env`)

| Variabel | Default | Keterangan |
|---|---|---|
| `ZOOM_MODE` | otomatis | `mock` / `live`. Kosong = live bila 3 kredensial terisi. |
| `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET` | – | Kredensial S2S OAuth. |
| `ZOOM_USER_ID` | `me` | User pemilik lisensi (email atau `me`). |
| `ZOOM_HOST_KEY` | – | Host key user tersebut. |
| `APP_TIMEZONE` | `Asia/Jakarta` | Semua input & tampilan memakai zona ini; DB menyimpan UTC. |
| `DATABASE_PATH` | `./data/scheduler.db` | Lokasi file SQLite. |
| `BOOKING_ACCESS_CODE` | – | Bila diisi, form meminta kode ini (cegah orang luar memesan). |
| `SLOT_BUFFER_MINUTES` | `0` | Jeda antar meeting yang tetap dianggap bentrok. |
| `MAX_BREAKOUT_ROOMS` | `20` | Batas breakout per meeting (Zoom maks. 100). |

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

| Method | Path | Keterangan |
|---|---|---|
| `GET` | `/api/bookings?from=<ms>&to=<ms>` | Daftar jadwal publik (tanpa host key). |
| `POST` | `/api/preview` | `{date, startTime, endTime}` → `free` / `breakout` / `rejected`. |
| `POST` | `/api/bookings` | Buat jadwal → `{role, manageUrl}`. |
| `DELETE` | `/api/manage/:token` | Batalkan jadwal. |
