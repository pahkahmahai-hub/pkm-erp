-- 0082: พลอยไพลิน (pahkahmahonline@gmail.com) มาแทนพีรพงษ์ ทีม SW (หัวหน้าทีม จันทกาญจน์)
-- ต้องเพิ่มพลอยไพลินในทะเบียนพนักงาน (HR) ก่อน แล้วค่อยรันไฟล์นี้
-- ห้องเหมือนพีรพงษ์เดิม: TEAMWORK · SW ROOM · ONLINE (หัวหน้าห้อง ONLINE)
do $$
declare v_user uuid; v_emp uuid; v_sw int;
begin
  select id, employee_id into v_user, v_emp from public.app_users where lower(email) = 'pahkahmahonline@gmail.com';
  if v_user is null then raise exception 'ไม่พบบัญชี pahkahmahonline@gmail.com — เพิ่มบัญชีที่หน้าตั้งค่าก่อน'; end if;

  -- บัญชียังไม่ผูก HR → หาในทะเบียนพนักงานจากชื่อ แล้วผูกให้
  if v_emp is null then
    select e.id into v_emp from public.employees e
     where e.first_name = 'พลอยไพลิน' and e.status <> 'resigned'
       and not exists (select 1 from public.app_users u where u.employee_id = e.id)
     order by e.created_at desc limit 1;
    if v_emp is null then raise exception 'ยังไม่มี พลอยไพลิน ในทะเบียนพนักงาน (HR → พนักงาน → เพิ่มพนักงาน) — เพิ่มแล้วรันไฟล์นี้อีกครั้ง'; end if;
    update public.app_users set employee_id = v_emp, is_active = true where id = v_user;
  end if;

  -- อยู่ทีม SW
  select id into v_sw from public.teams where abbrev = 'SW';
  update public.employees set team_id = v_sw where id = v_emp and team_id is distinct from v_sw;

  insert into public.work_room_members (room_id, employee_id, is_lead)
  select r.id, v_emp, r.key = 'online' from public.work_rooms r where r.key in ('teamwork', 'sw-room', 'online')
  on conflict (room_id, employee_id) do update set is_lead = excluded.is_lead;
end $$;

-- ตรวจผล
select u.email, e.emp_code, e.first_name, t.abbrev as team,
       string_agg(r.name || case when m.is_lead then ' (หัวหน้า)' else '' end, ', ' order by r.sort_order) as rooms
  from public.app_users u
  join public.employees e on e.id = u.employee_id
  left join public.teams t on t.id = e.team_id
  left join public.work_room_members m on m.employee_id = e.id
  left join public.work_rooms r on r.id = m.room_id
 where lower(u.email) = 'pahkahmahonline@gmail.com'
 group by u.email, e.emp_code, e.first_name, t.abbrev;
