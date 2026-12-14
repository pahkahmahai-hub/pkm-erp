-- 0085: ภ.พ.36 — VAT ค่าบริการผู้ประกอบการต่างประเทศ (ม.83/6(2)) เช่น ค่าโฆษณา Facebook / Google, ซอฟต์แวร์
--   ผูกกับบิลค่าใช้จ่าย: ติ๊ก pp36 ในบิล → เมนู ภ.พ.36 สรุปรายเดือนตามวันที่จ่ายเงิน
--   ฐานภาษี = จำนวนเงินที่จ่ายจริง (เงินบาท = มูลค่าก่อน VAT ของบิล) · ภาษีนำส่ง = 7%
alter table public.expenses
  add column if not exists pp36 boolean not null default false,
  add column if not exists pp36_country text,          -- ประเทศของผู้ให้บริการ เช่น Ireland, Singapore
  add column if not exists pp36_currency text,         -- สกุลเงินตาม invoice เช่น USD (ว่าง = THB)
  add column if not exists pp36_fx_amount numeric(14,2),
  add column if not exists pp36_fx_rate numeric(12,6),
  add column if not exists pp36_filed_date date;       -- วันที่ยื่น ภ.พ.36 แล้ว

create index if not exists expenses_pp36_idx on public.expenses (paid_date) where pp36;

create or replace function public.set_expense_pp36(p_id uuid, p_on boolean, p_country text, p_currency text, p_fx_amount numeric, p_fx_rate numeric)
returns public.expenses language plpgsql security definer set search_path = public as $$
declare e public.expenses;
begin
  select * into e from public.expenses where id = p_id;
  if e.id is null then raise exception 'ไม่พบรายการ'; end if;
  if not (public.is_admin() or (e.created_by = public.current_app_user_id() and e.status in ('draft', 'pending', 'rejected'))) then raise exception 'ไม่มีสิทธิ์'; end if;
  update public.expenses set pp36 = coalesce(p_on, false),
         pp36_country = case when p_on then nullif(trim(p_country), '') end,
         pp36_currency = case when p_on then nullif(upper(trim(p_currency)), '') end,
         pp36_fx_amount = case when p_on then p_fx_amount end,
         pp36_fx_rate = case when p_on then p_fx_rate end
   where id = p_id returning * into e;
  return e;
end $$;
grant execute on function public.set_expense_pp36(uuid, boolean, text, text, numeric, numeric) to authenticated;

-- บันทึกว่ายื่นแล้ว (ผู้บริหาร) — ทั้งเดือน
create or replace function public.mark_pp36_filed(p_ids uuid[], p_date date) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'เฉพาะผู้บริหาร'; end if;
  update public.expenses set pp36_filed_date = p_date where id = any(p_ids) and pp36;
  get diagnostics n = row_count; return n;
end $$;
grant execute on function public.mark_pp36_filed(uuid[], date) to authenticated;
