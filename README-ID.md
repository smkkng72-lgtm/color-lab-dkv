# DKV LEARNING LAB — Supabase + Username Login + GitHub Pages

Paket ini melanjutkan website DKV Learning Lab berbasis HTML statis. GitHub Pages tetap menjadi hosting; Supabase menyediakan Auth, database, dan fondasi penyimpanan.

## Isi paket

- `index.html` — website DKV Learning Lab dengan 18 modul materi dan gerbang login opsional.
- `supabase-config.js` — tempat mengisi Project URL dan Publishable Key.
- `supabase-auth.js` — login username, role guard Teacher Center, progres lintas perangkat.
- `supabase/schema.sql` — tabel dan Row Level Security.
- `supabase/functions/create-user/index.ts` — Edge Function untuk guru/admin membuat akun siswa/guru.

## Arsitektur login username

Supabase Auth password sign-in menggunakan email atau nomor telepon. Untuk memberi pengalaman login username, paket ini memakai alamat internal deterministik:

`username@users.dkvlearninglab.invalid`

Alamat tersebut tidak dimaksudkan untuk menerima email. Akun dibuat oleh guru/admin melalui Edge Function dan ditandai `email_confirm: true`. Karena siswa tidak mempunyai alamat email login yang dapat menerima reset, pengaturan ulang password dilakukan oleh guru/admin. Jangan gunakan pola ini jika siswa harus melakukan pemulihan password sendiri melalui email.

## Langkah 1 — Buat proyek Supabase

1. Buka https://supabase.com/dashboard lalu buat proyek baru.
2. Simpan database password di tempat aman.
3. Buka Project Settings → API. Salin Project URL dan **Publishable Key**.
4. Jangan pernah menaruh `service_role` atau `secret key` pada file frontend/GitHub.

## Langkah 2 — Buat skema database

1. Buka SQL Editor di dashboard Supabase.
2. Buka file `supabase/schema.sql`, salin seluruh isinya.
3. Jalankan query.
4. Pastikan tabel `profiles`, `module_progress`, `learning_modules`, `assignments`, `submissions`, `grades`, `class_menu_settings`, dan `portfolio_items` sudah dibuat.

RLS aktif pada semua tabel. Kebijakan harus diuji lagi sebelum dipakai untuk data siswa sungguhan.

## Langkah 3 — Buat akun admin pertama

Buat satu user awal melalui Authentication → Users → Add User.

- Email internal: `admin@users.dkvlearninglab.invalid`
- Password: buat password kuat dan simpan dengan aman.
- Tandai email sebagai confirmed bila opsi tersebut tersedia.

Setelah user dibuat, buka SQL Editor dan jalankan:

```sql
update public.profiles
set username='admin',
    full_name='Administrator DKV',
    role='admin',
    class_level=null
where user_id = (
  select id from auth.users
  where email='admin@users.dkvlearninglab.invalid'
);
```

Jika tidak ada baris yang berubah, periksa bahwa trigger `on_dkv_auth_user_created` berhasil membuat profil. Jangan mengubah role dari browser.

## Langkah 4 — Deploy Edge Function pembuat akun

Edge Function ini diperlukan agar guru dapat membuat akun tanpa pernah mengekspos service key ke browser.

Install Supabase CLI, login, lalu dari folder proyek jalankan:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy create-user
```

Fungsi menggunakan environment `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` di sisi server/Edge Function. Pastikan `SUPABASE_SERVICE_ROLE_KEY` tersedia sebagai secret server-side bila belum disediakan otomatis oleh environment proyek.

Jangan menyalin secret tersebut ke `supabase-config.js`, `index.html`, atau repository publik.

## Langkah 5 — Isi konfigurasi frontend

Edit `supabase-config.js`:

```js
window.DKV_SUPABASE_CONFIG = {
  url: "https://YOUR_PROJECT_REF.supabase.co",
  publishableKey: "sb_publishable_..."
};
```

Gunakan hanya Project URL dan Publishable Key. Setelah nilai diisi, login Supabase akan aktif dan halaman login menutupi aplikasi sampai pengguna masuk.

## Langkah 6 — Upload ke GitHub Pages

Upload isi folder paket ke repository website. Pastikan file `index.html`, `supabase-config.js`, dan `supabase-auth.js` berada di folder root yang dipublikasikan GitHub Pages.

Contoh struktur:

```text
/
  index.html
  supabase-config.js
  supabase-auth.js
  supabase/
    schema.sql
    functions/
      create-user/
        index.ts
```

Aktifkan GitHub Pages pada repository Settings → Pages, lalu buka alamat website.

## Membuat akun siswa/guru

Setelah admin pertama berhasil login, akun siswa/guru dapat dibuat melalui Edge Function `create-user` dengan sesi guru/admin:

```js
const { data, error } = await DKV_SUPABASE.functions.invoke("create-user", {
  body: {
    username: "siswa01",
    password: "password-kuat-minimal-8",
    full_name: "Nama Siswa",
    role: "student",
    class_level: "X"
  }
});
```

Untuk guru, gunakan `role: "teacher"` dan pemanggil harus admin.

## Batasan integrasi tahap ini

- Login username/password dan pemisahan menu Teacher Center sudah disiapkan.
- Progres modul dan catatan materi disinkronkan ke `module_progress`.
- Tabel tugas, pengumpulan, nilai, menu per kelas, dan portofolio sudah disiapkan di database, tetapi UI pengelolaannya belum dihubungkan seluruhnya.
- Pengaturan menu saat ini masih memiliki bagian lokal; sinkronisasi Teacher Center per kelas adalah tahap berikutnya.
- Username internal tidak menerima email. Admin/guru perlu menangani reset password.
- Jangan menganggap konfigurasi ini siap produksi sebelum menguji RLS, pembatasan akses, pemulihan akun, dan skenario dua siswa berbeda.

## Referensi resmi

- Supabase Auth: https://supabase.com/docs/guides/auth
- Password Auth: https://supabase.com/docs/guides/auth/passwords
- Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Edge Functions: https://supabase.com/docs/guides/functions
- GitHub Pages: https://docs.github.com/en/pages
