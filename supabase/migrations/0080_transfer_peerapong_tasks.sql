-- 0080: โอนงานส่งห้างที่ยังไม่จบของพีรพงษ์ (สิ้นสภาพ) ให้จันทกาญจน์
-- เฉพาะ 4 งานที่ยังต้องเดินขั้นต่อ (#33425 #112305 #117333 #139617) · งานสถานะ "รอตรวจรับ" 3 งาน ให้ตรวจรับตามปกติ
do $$
declare v_old uuid; v_new uuid; v_new_user uuid; v_admin uuid; t record; n int := 0;
begin
  select employee_id into v_old from public.app_users where lower(email) = 'ae.peerapong.rial@gmail.com';
  select id into v_new from public.employees where first_name = 'จันทกาญจน์' limit 1;
  select id into v_new_user from public.app_users where employee_id = v_new and is_active limit 1;
  select id into v_admin from public.app_users where lower(email) = 'pahkahmah@gmail.com';
  if v_old is null or v_new is null then raise exception 'ไม่พบพนักงาน (พีรพงษ์ / จันทกาญจน์)'; end if;
  for t in select id, task_no, title from public.work_tasks
            where task_no in (33425, 112305, 117333, 139617) and status not in ('accepted', 'cancelled')
              and (assignee_id = v_old or v_old = any(coalesce(co_assignee_ids, '{}'))) loop
    update public.work_tasks
       set assignee_id = case when assignee_id = v_old then v_new else assignee_id end,
           co_assignee_ids = array_remove(coalesce(co_assignee_ids, '{}'), v_old)
     where id = t.id;
    insert into public.work_comments (task_id, author_id, body, kind)
    values (t.id, v_admin, '↪ โอนงานจาก พีรพงษ์ (สิ้นสภาพพนักงาน) ให้ จันทกาญจน์', 'status');
    if v_new_user is not null then
      insert into public.work_notifications (user_id, task_id, message)
      values (v_new_user, t.id, format('ได้รับโอนงาน #%s %s (จากพีรพงษ์)', t.task_no, t.title));
    end if;
    n := n + 1;
  end loop;
  raise notice 'โอนแล้ว % งาน', n;
end $$;

-- ตรวจผล
select t.task_no as "เลขงาน", t.title as "งาน", t.status as "สถานะ", e.first_name as "ผู้รับงานตอนนี้"
  from public.work_tasks t left join public.employees e on e.id = t.assignee_id
 where t.task_no in (33425, 112305, 117333, 139617, 159544, 158004, 169283) order by t.task_no;
