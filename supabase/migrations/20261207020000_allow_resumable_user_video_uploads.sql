-- Allow Supabase TUS resumable uploads to read and update only the
-- uploading user's own temporary objects in the private video bucket.
drop policy if exists "AZi user videos upload session read" on storage.objects;
create policy "AZi user videos upload session read" on storage.objects
for select to authenticated
using (bucket_id='aziwish-user-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "AZi user videos upload session update" on storage.objects;
create policy "AZi user videos upload session update" on storage.objects
for update to authenticated
using (bucket_id='aziwish-user-videos' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='aziwish-user-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);
