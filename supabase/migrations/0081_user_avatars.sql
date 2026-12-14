-- 0081: รูปโปรไฟล์ (วงกลมหน้าคน) แสดงหน้าชื่อในห้องแชท/คอมเมนต์ — แอดมินอัปโหลดที่หน้าตั้งค่า
alter table public.app_users add column if not exists avatar_url text;

-- พนักงานอ่าน app_users ของคนอื่นไม่ได้ → ส่งเฉพาะ id + url รูป ให้ทุกคนที่ล็อกอิน
create or replace function public.user_avatars()
returns table (user_id uuid, avatar_url text)
language sql stable security definer set search_path = public as $$
  select u.id, u.avatar_url from public.app_users u
   where auth.uid() is not null and u.avatar_url is not null;
$$;
grant execute on function public.user_avatars() to authenticated;
