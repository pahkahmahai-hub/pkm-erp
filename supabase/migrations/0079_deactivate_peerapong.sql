-- 0079: ปิดบัญชี ae.peerapong.rial@gmail.com (พีรพงษ์ — สิ้นสภาพพนักงาน) + ปิดช่องโหว่บัญชีที่ถูกระงับ
-- A) บัญชีที่ถูกระงับ / ไม่มีในระบบ = แก้ไขข้อมูลไม่ได้ทุกตาราง (ต่อยอดตัวกัน 0077)
create or replace function public.is_read_only() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select u.read_only from public.app_users u where u.auth_user_id = auth.uid() and u.is_active), true);
$$;

-- B) ปิดบัญชี
do $$
declare v_user uuid; v_auth uuid; v_emp uuid;
begin
  select id, auth_user_id, employee_id into v_user, v_auth, v_emp from public.app_users where lower(email) = 'ae.peerapong.rial@gmail.com';
  if v_user is null then raise notice 'ไม่พบบัญชี'; return; end if;
  update public.app_users set is_active = false, role = 'staff' where id = v_user;            -- ระงับ
  delete from public.push_subscriptions where user_id = v_user;                                -- หยุดแจ้งเตือนเด้ง
  delete from public.work_room_mutes where user_id = v_user;
  if v_emp is not null then
    delete from public.work_room_members where employee_id = v_emp;                            -- ออกจากทุกห้องงาน (ประวัติงาน/แชทยังอยู่)
    update public.employees set status = 'resigned', end_date = coalesce(end_date, current_date) where id = v_emp;
  end if;
  if v_auth is not null then                                                                   -- ตัดการล็อกอินที่ค้างอยู่ทุกเครื่อง
    delete from auth.refresh_tokens where user_id = v_auth::text;
    delete from auth.sessions where user_id = v_auth;
  end if;
end $$;

-- C) งานที่ยังค้างอยู่ในชื่อพีรพงษ์ — ต้องโอนให้คนอื่น (ดูผลลัพธ์ตารางนี้หลังรัน)
select t.task_no as "เลขงาน", t.title as "งาน", r.name as "ห้อง", t.status as "สถานะ", t.due_date as "กำหนดส่ง"
  from public.work_tasks t join public.work_rooms r on r.id = t.room_id
 where t.status not in ('accepted', 'cancelled')
   and (t.assignee_id = (select employee_id from public.app_users where lower(email) = 'ae.peerapong.rial@gmail.com')
        or (select employee_id from public.app_users where lower(email) = 'ae.peerapong.rial@gmail.com') = any(coalesce(t.co_assignee_ids, '{}')))
 order by t.due_date nulls last;
