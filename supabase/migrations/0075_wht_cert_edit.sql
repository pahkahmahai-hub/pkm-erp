-- 0075: แก้ไขหนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ) ที่ออกไปแล้ว — เลขที่เอกสาร/บริษัทเดิม
-- เฉพาะ ภ.ง.ด.3 / ภ.ง.ด.53 (ใบเงินเดือน ภ.ง.ด.1/1ก ให้แก้ที่งวดเงินเดือนแล้วออกใหม่) · ผู้บริหารเท่านั้น
create or replace function public.update_wht_cert(
  p_id uuid, p_form public.wht_form, p_payee_name text, p_payee_tax_id text, p_payee_address text, p_payee_branch text,
  p_pay_date date, p_income_row int, p_income_type text, p_income_amount numeric, p_wht_pct numeric, p_wht_amount numeric,
  p_payer_condition int, p_note text
) returns public.wht_certificates
language plpgsql security definer set search_path = public as $$
declare w public.wht_certificates;
begin
  if not public.is_admin() then raise exception 'แก้ไขได้เฉพาะผู้บริหาร'; end if;
  select * into w from public.wht_certificates where id = p_id;
  if w.id is null then raise exception 'ไม่พบหนังสือรับรอง'; end if;
  if w.form::text in ('pnd1', 'pnd1a') or w.payroll_line_id is not null then raise exception 'ใบเงินเดือน (ภ.ง.ด.1) แก้ที่หน้างวดเงินเดือน แล้วกดออก 50 ทวิ ใหม่'; end if;
  if p_form::text not in ('pnd3', 'pnd53') then raise exception 'แบบยื่นต้องเป็น ภ.ง.ด.3 หรือ ภ.ง.ด.53'; end if;
  if coalesce(trim(p_payee_name), '') = '' then raise exception 'ต้องมีชื่อผู้ถูกหัก'; end if;
  update public.wht_certificates set
    form = p_form, payee_name = trim(p_payee_name), payee_tax_id = p_payee_tax_id, payee_address = p_payee_address, payee_branch = p_payee_branch,
    pay_date = p_pay_date, income_row = coalesce(p_income_row, 5), income_type = p_income_type, income_amount = p_income_amount, wht_pct = p_wht_pct,
    wht_amount = coalesce(p_wht_amount, round(p_income_amount * p_wht_pct / 100, 2)), payer_condition = coalesce(p_payer_condition, 1), note = p_note
  where id = p_id returning * into w;
  return w;
end $$;
grant execute on function public.update_wht_cert(uuid, public.wht_form, text, text, text, text, date, int, text, numeric, numeric, numeric, int, text) to authenticated;
