-- 0074: รูปผลงานตอนจบงาน — แนบตอนกด "ทำเสร็จแล้ว ส่งตรวจ" · แสดงในหน้างาน และในรายงาน Performance คู่กับ job
alter table public.work_tasks add column if not exists done_images jsonb not null default '[]'::jsonb;   -- [{url, name}]

create or replace function public.set_done_images(p_task uuid, p_images jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare t public.work_tasks; v_emp uuid := public.my_employee_id(); v_me uuid := public.current_app_user_id();
begin
  select * into t from public.work_tasks where id = p_task;
  if t.id is null then raise exception 'ไม่พบงาน'; end if;
  if not (public.is_admin() or t.created_by = v_me or public.is_room_lead(t.room_id)
          or (v_emp is not null and (t.assignee_id = v_emp or v_emp = any(coalesce(t.co_assignee_ids, '{}'))))) then
    raise exception 'แนบรูปผลงานได้เฉพาะผู้รับงาน ผู้ร่วมงาน ผู้สั่งงาน หัวหน้าห้อง หรือผู้บริหาร';
  end if;
  if jsonb_typeof(coalesce(p_images, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_images, '[]'::jsonb)) > 20 then raise exception 'แนบได้ไม่เกิน 20 รูป'; end if;
  update public.work_tasks set done_images = coalesce(p_images, '[]'::jsonb) where id = p_task;
  perform public.task_log(p_task, format('📷 รูปผลงานตอนจบงาน %s รูป', jsonb_array_length(coalesce(p_images, '[]'::jsonb))));
end $$;
grant execute on function public.set_done_images(uuid, jsonb) to authenticated;
notify pgrst, 'reload schema';
