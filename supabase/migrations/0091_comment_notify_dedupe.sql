-- 0091: แจ้งเตือน "คอมเมนต์ใน: ..." ขึ้นเบิ้ล
--   สาเหตุ: คอมเมนต์ 1 ครั้ง แจ้ง "ผู้สั่งงาน" และ "ผู้รับงาน" แยกกัน — ถ้าเป็นคนเดียวกัน (สั่งงานให้ตัวเอง) จะได้ 2 รายการ
--   แก้: แจ้งคนละ 1 ครั้งเท่านั้น + ลบรายการเบิ้ลที่มีอยู่แล้ว
create or replace function public.add_comment(p_task uuid, p_body text, p_image_url text default null, p_file_url text default null, p_file_name text default null)
returns public.work_comments
language plpgsql security definer set search_path = public as $$
declare v_t public.work_tasks; v_c public.work_comments; v_me uuid := public.current_app_user_id(); v_name text; v_assignee uuid;
begin
  select * into v_t from public.work_tasks where id = p_task;
  if v_t.id is null or not public.can_see_task(v_t.id) then raise exception 'ไม่มีสิทธิ์'; end if;
  if coalesce(trim(p_body), '') = '' and p_image_url is null and p_file_url is null then raise exception 'ข้อความว่าง'; end if;
  insert into public.work_comments (task_id, author_id, body, image_url, file_url, file_name)
  values (p_task, v_me, nullif(trim(p_body), ''), p_image_url, p_file_url, p_file_name) returning * into v_c;
  select coalesce(display_name, email) into v_name from public.app_users where id = v_me;
  v_assignee := public.user_id_of_employee(v_t.assignee_id);
  perform public.notify_user(v_t.created_by, p_task, v_name || ' คอมเมนต์ใน: ' || v_t.title);
  if v_assignee is distinct from v_t.created_by then
    perform public.notify_user(v_assignee, p_task, v_name || ' คอมเมนต์ใน: ' || v_t.title);
  end if;
  return v_c;
end $$;

-- ลบแจ้งเตือนเบิ้ลที่มีอยู่ (ข้อความเดียวกัน คนเดียวกัน งานเดียวกัน ห่างกันไม่เกิน 5 วินาที) — เก็บรายการแรกไว้
delete from public.work_notifications d
 using public.work_notifications k
 where d.user_id = k.user_id and d.task_id is not distinct from k.task_id and d.message = k.message
   and d.created_at >= k.created_at and d.created_at - k.created_at <= interval '5 seconds'
   and (d.created_at, d.id) > (k.created_at, k.id);
