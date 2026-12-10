-- 0078: บัญชีจำกัดสิทธิ์ที่มีโมดูล 'payroll' (เช่น สำนักงานบัญชี) ดูงวดเงินเดือน/สลิป/Excel/50 ทวิ ภ.ง.ด.1 ได้ — ไม่ต้องใส่รหัสเงินเดือน
-- ดูอย่างเดียว (กันเขียนด้วย 0077) · ไม่เห็นโปรไฟล์เงินเดือน (เลขบัญชีธนาคาร)
create or replace function public.payroll_can_view() returns boolean
language sql stable security definer set search_path = public as $$
  select public.payroll_unlocked() or public.has_module_view('payroll');
$$;
grant execute on function public.payroll_can_view() to authenticated;

drop policy if exists "payroll runs viewer" on public.payroll_runs;
create policy "payroll runs viewer" on public.payroll_runs for select to authenticated using (public.has_module_view('payroll'));
drop policy if exists "payroll lines viewer" on public.payroll_lines;
create policy "payroll lines viewer" on public.payroll_lines for select to authenticated using (public.has_module_view('payroll'));
drop policy if exists "payroll settings viewer" on public.payroll_settings;
create policy "payroll settings viewer" on public.payroll_settings for select to authenticated using (public.has_module_view('payroll'));
drop policy if exists "wht payroll viewer" on public.wht_certificates;
create policy "wht payroll viewer" on public.wht_certificates for select to authenticated using (public.has_module_view('payroll') and payroll_line_id is not null);

-- สำนักงานบัญชี: + เงินเดือน
update public.app_users set modules = array(select distinct unnest(coalesce(modules, '{}') || array['payroll']))
 where email = 'rattanamaneeacc2016@gmail.com';
