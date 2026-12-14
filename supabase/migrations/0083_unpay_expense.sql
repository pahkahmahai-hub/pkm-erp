-- 0083: ยกเลิกการจ่าย — บิลที่กด "จ่ายแล้ว" ไปโดยยังไม่ได้โอนจริง → กลับเป็น "รอจ่าย" (ผู้บริหารเท่านั้น)
-- เลือกได้ว่าจะลบหนังสือรับรองหัก ณ ที่จ่ายที่ออกตอนจ่ายด้วยไหม (จ่ายจริงเมื่อไร ระบบออกใบใหม่ให้)
create or replace function public.unpay_expense(p_id uuid, p_delete_wht boolean default true) returns public.expenses
language plpgsql security definer set search_path = public as $$
declare e public.expenses;
begin
  if not public.is_admin() then raise exception 'ยกเลิกการจ่ายได้เฉพาะผู้บริหาร'; end if;
  select * into e from public.expenses where id = p_id;
  if e.id is null then raise exception 'ไม่พบรายการ'; end if;
  if e.status <> 'paid' then raise exception 'รายการนี้ยังไม่ได้บันทึกว่าจ่ายแล้ว'; end if;
  if coalesce(p_delete_wht, true) then delete from public.wht_certificates where expense_id = p_id; end if;
  update public.expenses set status = 'approved', paid_date = null, paid_method = null, paid_ref = null, updated_at = now()
   where id = p_id returning * into e;
  return e;
end $$;
grant execute on function public.unpay_expense(uuid, boolean) to authenticated;
