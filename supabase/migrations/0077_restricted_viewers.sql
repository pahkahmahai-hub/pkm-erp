-- 0077: บัญชีจำกัดสิทธิ์ (เช่น สำนักงานบัญชี) — เห็นเฉพาะโมดูลที่กำหนด · ดูอย่างเดียว
--   app_users.modules       = null → ตามสิทธิ์ปกติ · ['stock','sales','expenses'] → เข้าได้เฉพาะโมดูลนี้
--   app_users.read_only     = true → แก้ไข/เพิ่ม/ลบอะไรไม่ได้เลย (กันทั้งที่หน้าเว็บและในฐานข้อมูล)
--   app_users.can_see_cost  = true → เห็นราคาทุน (ปกติเฉพาะผู้บริหาร)
alter table public.app_users add column if not exists modules text[];
alter table public.app_users add column if not exists read_only boolean not null default false;
alter table public.app_users add column if not exists can_see_cost boolean not null default false;

create or replace function public.has_module_view(p_module text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_users u where u.id = public.current_app_user_id() and u.is_active and u.modules is not null and p_module = any(u.modules));
$$;
create or replace function public.is_read_only() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select u.read_only from public.app_users u where u.id = public.current_app_user_id()), false);
$$;
grant execute on function public.has_module_view(text) to authenticated;
grant execute on function public.is_read_only() to authenticated;

-- อ่านได้ทั้งหมดในโมดูลที่ได้รับสิทธิ์ (ปกติพนักงานเห็นเฉพาะบิลที่ตัวเองสร้าง / ขายเฉพาะทีม SW)
drop policy if exists "expenses viewer" on public.expenses;
create policy "expenses viewer" on public.expenses for select to authenticated using (public.has_module_view('expenses'));
drop policy if exists "expense items viewer" on public.expense_items;
create policy "expense items viewer" on public.expense_items for select to authenticated using (public.has_module_view('expenses'));
drop policy if exists "expense files viewer" on public.expense_files;
create policy "expense files viewer" on public.expense_files for select to authenticated using (public.has_module_view('expenses'));
drop policy if exists "wht viewer" on public.wht_certificates;
create policy "wht viewer" on public.wht_certificates for select to authenticated using (public.has_module_view('expenses') and payroll_line_id is null);   -- ไม่เห็นใบเงินเดือน
do $$ declare t text; begin
  foreach t in array array['sales_docs','sales_doc_items','sales_payments','online_sales_daily','online_sales_items'] loop
    execute format('drop policy if exists "%s viewer" on public.%I', t, t);
    execute format('create policy "%s viewer" on public.%I for select to authenticated using (public.has_module_view(''sales''))', t, t);
  end loop;
end $$;

-- ดูอย่างเดียว: กันเขียนทุกตาราง (restrictive = ต้องผ่านเพิ่มจากสิทธิ์เดิม) · ยกเว้นตารางระบบที่ใช้ตอนล็อกอิน/แจ้งเตือน
do $$ declare t text; begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
              and c.relname not in ('app_users', 'push_subscriptions', 'work_notifications', 'work_room_reads', 'work_task_reads') loop
    execute format('drop policy if exists "ro guard ins" on public.%I', t);
    execute format('drop policy if exists "ro guard upd" on public.%I', t);
    execute format('drop policy if exists "ro guard del" on public.%I', t);
    execute format('create policy "ro guard ins" on public.%I as restrictive for insert to authenticated with check (not public.is_read_only())', t);
    execute format('create policy "ro guard upd" on public.%I as restrictive for update to authenticated using (not public.is_read_only())', t);
    execute format('create policy "ro guard del" on public.%I as restrictive for delete to authenticated using (not public.is_read_only())', t);
  end loop;
end $$;

-- บัญชีสำนักงานบัญชี: คลังใหญ่ · ขาย · ค่าใช้จ่าย — ดูอย่างเดียว
insert into public.app_users (email, role, display_name, is_active, modules, read_only)
values ('rattanamaneeacc2016@gmail.com', 'staff', 'สำนักงานบัญชี', true, array['stock', 'sales', 'expenses'], true)
on conflict (email) do update set modules = excluded.modules, read_only = true, is_active = true, role = 'staff';
