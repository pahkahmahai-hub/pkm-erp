-- 0092: (1) "อ่านแล้ว" รู้ว่าคนที่ถูก @ อ่านหรือยัง → ส่ง employee_id มากับรายชื่อคนอ่าน
--       (2) เตือนซ้ำ: ถูก @ แล้วยังไม่เปิดอ่านเกิน 20 นาที → เด้งเตือนอีก 1 ครั้ง (เฉพาะ 08:00–20:00 น.)

drop function if exists public.room_read_status(uuid);
create function public.room_read_status(p_room uuid)
returns table (user_id uuid, name text, last_read_at timestamptz, employee_id uuid)
language sql stable security definer set search_path = public as $$
  select rd.user_id,
         coalesce(nullif(e.nickname, ''), e.first_name, u.display_name, split_part(u.email, '@', 1)) as name,
         rd.last_read_at, u.employee_id
    from public.work_room_reads rd
    join public.app_users u on u.id = rd.user_id
    left join public.employees e on e.id = u.employee_id
   where rd.room_id = p_room and public.is_room_member(p_room)
   order by rd.last_read_at desc;
$$;
grant execute on function public.room_read_status(uuid) to authenticated;

drop function if exists public.task_read_status(uuid);
create function public.task_read_status(p_task uuid)
returns table (user_id uuid, name text, last_read_at timestamptz, employee_id uuid)
language sql stable security definer set search_path = public as $$
  select rd.user_id,
         coalesce(nullif(e.nickname, ''), e.first_name, u.display_name, split_part(u.email, '@', 1)),
         rd.last_read_at, u.employee_id
    from public.work_task_reads rd
    join public.app_users u on u.id = rd.user_id
    left join public.employees e on e.id = u.employee_id
   where rd.task_id = p_task and public.can_see_task(p_task)
   order by rd.last_read_at desc;
$$;
grant execute on function public.task_read_status(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- เตือนซ้ำเมื่อถูก @ แล้วยังไม่อ่าน
-- ---------------------------------------------------------------------
alter table public.work_notifications add column if not exists reminded_at timestamptz;

create or replace function public.remind_unread_mentions(p_after interval default interval '20 minutes') returns int
language plpgsql security definer set search_path = public as $$
declare n record; v_cnt int := 0; v_hour int := extract(hour from now() at time zone 'Asia/Bangkok');
begin
  if v_hour < 8 or v_hour >= 20 then return 0; end if;          -- ไม่เตือนนอกเวลางาน
  for n in
    select w.* from public.work_notifications w
     where w.kind = 'mention' and w.read_at is null and w.reminded_at is null
       and w.created_at <= now() - p_after and w.created_at >= now() - interval '24 hours'
       -- เปิดห้อง/งานนั้นแล้ว (เห็นข้อความแล้ว) = ไม่ต้องเตือน
       and not exists (select 1 from public.work_room_reads r where w.room_id is not null and r.room_id = w.room_id and r.user_id = w.user_id and r.last_read_at >= w.created_at)
       and not exists (select 1 from public.work_task_reads r where w.task_id is not null and r.task_id = w.task_id and r.user_id = w.user_id and r.last_read_at >= w.created_at)
       and exists (select 1 from public.app_users u where u.id = w.user_id and u.is_active)
  loop
    -- รายการเดิมถือว่าเตือนแล้ว + ย้ายไปเป็นรายการใหม่ (กล่องแจ้งเตือนไม่ขึ้นซ้ำ 2 อัน) → trigger เด้ง push ให้
    update public.work_notifications set reminded_at = now(), read_at = now() where id = n.id;
    insert into public.work_notifications (user_id, task_id, room_id, message, kind, link, reminded_at, created_at)
    values (n.user_id, n.task_id, n.room_id, '⏰ ยังไม่ได้เปิดอ่าน — ' || n.message, 'mention', n.link, now(), now());
    v_cnt := v_cnt + 1;
  end loop;
  return v_cnt;
end $$;
revoke execute on function public.remind_unread_mentions(interval) from public, anon, authenticated;

-- ตั้งเวลาให้เช็คทุก 5 นาที (pg_cron)
create extension if not exists pg_cron with schema extensions;
do $$
begin
  perform cron.unschedule('pkm-remind-mentions') where exists (select 1 from cron.job where jobname = 'pkm-remind-mentions');
  perform cron.schedule('pkm-remind-mentions', '*/5 * * * *', 'select public.remind_unread_mentions()');
end $$;

select jobname, schedule, command, active from cron.job where jobname = 'pkm-remind-mentions';
