-- 0090: งานประจำของพีรพงษ์ (สิ้นสภาพ) → พลอยไพลิน
--   1) งานประจำ (แม่แบบที่ระบบสร้างให้ทุกวัน) เปลี่ยนผู้รับเป็นพลอยไพลิน
--   2) งานที่สร้างไปแล้วและยังไม่ได้เริ่ม/กำลังทำ/ตีกลับ (รวมงานล่วงหน้าในปฏิทิน) → พลอยไพลิน
--   งานที่ทำเสร็จ/รอตรวจรับไปแล้ว ไม่แตะ (เป็นผลงานของพีรพงษ์)
create temp table moved_tasks (task_no int, title text, due date, status text);
do $$
declare v_old uuid; v_new uuid; v_admin uuid; v_new_user uuid; n_r int; n_t int;
begin
  select employee_id into v_old from public.app_users where lower(email) = 'ae.peerapong.rial@gmail.com';
  select employee_id into v_new from public.app_users where lower(email) = 'pahkahmahonline@gmail.com';
  select id into v_new_user from public.app_users where lower(email) = 'pahkahmahonline@gmail.com';
  select id into v_admin from public.app_users where lower(email) = 'pahkahmah@gmail.com';
  if v_old is null then raise exception 'ไม่พบพนักงานของ ae.peerapong.rial@gmail.com'; end if;
  if v_new is null then raise exception 'บัญชี pahkahmahonline@gmail.com ยังไม่ผูกพนักงาน'; end if;

  update public.work_routines set assignee_id = v_new where assignee_id = v_old;
  get diagnostics n_r = row_count;

  with t as (
    update public.work_tasks set assignee_id = v_new, updated_at = now()
     where assignee_id = v_old and status in ('open', 'in_progress', 'returned')
    returning id, task_no, title, due_date, status::text)
  insert into moved_tasks select task_no, title, due_date, status from t;
  get diagnostics n_t = row_count;

  -- คอมเมนต์บันทึกการโอน + แจ้งเตือนพลอยไพลิน (ข้ามถ้าไม่มีงาน)
  insert into public.work_comments (task_id, author_id, body, kind)
  select w.id, v_admin, '↪ โอนงานจาก พีรพงษ์ (สิ้นสภาพพนักงาน) ให้ พลอยไพลิน', 'status'
    from public.work_tasks w join moved_tasks m on m.task_no = w.task_no
   where w.due_date is null or w.due_date <= current_date;   -- งานล่วงหน้าในปฏิทินไม่ต้องคอมเมนต์

  insert into public.work_notifications (user_id, task_id, message)
  select v_new_user, w.id, format('ได้รับโอนงาน #%s %s (จากพีรพงษ์)', w.task_no, w.title)
    from public.work_tasks w join moved_tasks m on m.task_no = w.task_no
   where w.due_date is null or w.due_date <= current_date;

  raise notice 'งานประจำ % รายการ · งานที่โอน % งาน', n_r, n_t;
end $$;
select task_no as เลขงาน, title as งาน, due as กำหนด, status as สถานะ from moved_tasks order by due nulls last, task_no;
drop table moved_tasks;
