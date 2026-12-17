-- ============================================================================
--  BUKU HARIAN KIRANA — pengaturan Supabase untuk Cloud Backup (aturan akses PRIVAT)
--  Jalankan sekali di: Supabase Dashboard > SQL Editor > New query > Run
--  Hanya kunci "anon / publishable" yang dimasukkan ke aplikasi. JANGAN PERNAH memasukkan service_role / secret key.
-- ============================================================================

-- 1) Bucket PRIVAT (public = false): berkas tidak bisa dibuka lewat URL publik.
insert into storage.buckets (id, name, public)
values ('kirana-backups', 'kirana-backups', false)
on conflict (id) do update set public = false;

-- 2) RLS: tiap pengguna hanya boleh menyentuh folder bernama UID-nya sendiri (<uid>/latest.enc, <uid>/latest.meta.json).
drop policy if exists "kirana_select_own" on storage.objects;
drop policy if exists "kirana_insert_own" on storage.objects;
drop policy if exists "kirana_update_own" on storage.objects;
drop policy if exists "kirana_delete_own" on storage.objects;

create policy "kirana_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'kirana-backups' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "kirana_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'kirana-backups' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "kirana_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'kirana-backups' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'kirana-backups' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "kirana_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'kirana-backups' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3) (Manual, di Dashboard) Setelah Anda mendaftarkan akun Anda sendiri di aplikasi:
--    Authentication > Sign In / Providers > matikan "Allow new users to sign up"
--    agar tidak ada orang lain yang bisa membuat akun di proyek ini.
-- 4) (Disarankan) Authentication > Providers > Email: aktifkan "Confirm email" bila Anda memakai email asli.
-- 5) Catatan: paket gratis membatasi ukuran berkas 50 MB. Aplikasi mengirim cadangan TERENKRIPSI (kata sandi cloud Anda),
--    secara bawaan hanya teks (tanpa foto/video).
