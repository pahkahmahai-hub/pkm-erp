-- 0093: ระบบงานช้า / บางครั้งงานขึ้น 0 (คิวรีหมดเวลา)
--   สาเหตุ: สิทธิ์การเห็นงาน (RLS) เช็คทีละงาน และทุกงานต้องค้นตารางเช็คลิสต์ทั้งตาราง (ไม่มี index) + ค้นตัวตนผู้ใช้ซ้ำหลายรอบ
--   แก้: (1) เพิ่ม index (2) คำนวณ "ห้องของฉัน / งานที่ฉันเกี่ยวข้อง" ครั้งเดียวต่อคิวรี แทนทุกแถว
--   ผลลัพธ์การมองเห็นเหมือนเดิมทุกอย่าง

-- (1) index
create index if not exists work_checklist_task_idx on public.work_checklist (task_id);
create index if not exists work_checklist_assignee_idx on public.work_checklist (assignee_id) where assignee_id is not null;
create index if not exists work_checklist_assignee_user_idx on public.work_checklist (assignee_user_id) where assignee_user_id is not null;
create index if not exists work_comments_author_idx on public.work_comments (author_id);
create index if not exists work_tasks_created_by_idx on public.work_tasks (created_by);
create index if not exists work_room_members_emp_idx on public.work_room_members (employee_id);

-- (2) ห้องที่ฉันเห็น (สมาชิก + ห้องย่อยของห้องที่ฉันเป็นหัวหน้า)
create or replace function public.my_room_ids() returns uuid[]
language sql stable security definer set search_path = public as $$
  with me as (select public.my_employee_id() as emp)
  select coalesce(array_agg(distinct x.id), '{}') from (
    select m.room_id as id from public.work_room_members m, me where m.employee_id = me.emp
    union
    select c.id from public.work_rooms c
      join public.work_rooms p on p.key = c.parent_key
      join public.work_room_members m on m.room_id = p.id and m.is_lead, me
     where m.employee_id = me.emp
  ) x;
$$;
grant execute on function public.my_room_ids() to authenticated;

-- งานนอกห้องที่ฉันเกี่ยวข้อง: รับผิดชอบเช็คลิสต์ / คอมเมนต์ / ถูก @
create or replace function public.my_extra_task_ids() returns uuid[]
language sql stable security definer set search_path = public as $$
  with me as (select public.current_app_user_id() as uid, public.my_employee_id() as emp)
  select coalesce(array_agg(distinct x.id), '{}') from (
    select c.task_id as id from public.work_checklist c, me where (me.emp is not null and c.assignee_id = me.emp) or c.assignee_user_id = me.uid
    union
    select m.task_id from public.work_comments m, me where m.author_id = me.uid
    union
    select m.task_id from public.work_comments m, me where m.mentions && array_remove(array[me.emp, me.uid], null)
  ) x;
$$;
grant execute on function public.my_extra_task_ids() to authenticated;

-- can_see_task (ใช้ในฟังก์ชันอื่น) — ผู้บริหารตอบทันที + ใช้ index
create or replace function public.can_see_task(p_task uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.work_tasks t
     where t.id = p_task
       and (t.room_id = any(public.my_room_ids())
            or t.created_by = public.current_app_user_id()
            or t.pending_forward_by = public.current_app_user_id()
            or (public.my_employee_id() is not null and (t.assignee_id = public.my_employee_id() or public.my_employee_id() = any(coalesce(t.co_assignee_ids, '{}'))))
            or t.id = any(public.my_extra_task_ids())));
$$;

-- RLS งาน: (select …) = คำนวณครั้งเดียวต่อคิวรี
drop policy if exists "tasks read" on public.work_tasks;
create policy "tasks read" on public.work_tasks for select to authenticated using (
  (select public.is_admin())
  or room_id = any((select public.my_room_ids())::uuid[])
  or created_by = (select public.current_app_user_id())
  or pending_forward_by = (select public.current_app_user_id())
  or assignee_id = (select public.my_employee_id())
  or (select public.my_employee_id()) = any(coalesce(co_assignee_ids, '{}'))
  or id = any((select public.my_extra_task_ids())::uuid[])
);

-- ตารางลูกของงาน: ผู้บริหารผ่านทันที · คนอื่น = งานที่มองเห็นได้ (ใช้ RLS ของงานด้านบน คำนวณครั้งเดียว)
drop policy if exists "checklist read" on public.work_checklist;
create policy "checklist read" on public.work_checklist for select to authenticated using ((select public.is_admin()) or task_id in (select id from public.work_tasks));
drop policy if exists "checklist write" on public.work_checklist;
create policy "checklist write" on public.work_checklist for all to authenticated
  using ((select public.is_admin()) or task_id in (select id from public.work_tasks))
  with check ((select public.is_admin()) or task_id in (select id from public.work_tasks));
drop policy if exists "comments read" on public.work_comments;
create policy "comments read" on public.work_comments for select to authenticated using ((select public.is_admin()) or task_id in (select id from public.work_tasks));
drop policy if exists "task files read" on public.work_task_files;
create policy "task files read" on public.work_task_files for select to authenticated using ((select public.is_admin()) or task_id in (select id from public.work_tasks));
drop policy if exists "due changes read" on public.work_due_changes;
create policy "due changes read" on public.work_due_changes for select to authenticated using ((select public.is_admin()) or task_id in (select id from public.work_tasks));

analyze public.work_tasks; analyze public.work_checklist; analyze public.work_comments;
