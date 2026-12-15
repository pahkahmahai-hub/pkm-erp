-- 0089: เลขที่ 50 ทวิ ต้องตรงกับเดือนที่จ่าย
--   1) แก้วันที่จ่ายข้ามเดือน → ออกเลขใหม่ของเดือนที่ถูกต้องให้อัตโนมัติ (เฉพาะใบที่ผูกกับบิล ภ.ง.ด.3/53)
--   2) แก้ใบที่เลขไม่ตรงเดือนอยู่แล้ว เช่น WT2026120001 (ชณิชา จ่าย 2 พ.ย.) → เลขถัดไปของ พ.ย.
--   เลขเดิมคืนให้เดือนนั้น ถ้าเป็นเลขล่าสุดที่ออกไป (ไม่ทิ้งช่องว่าง)

-- ออกเลขใหม่ให้ใบเดียว + คืนเลขเดิม
create or replace function public.wht_renumber_to_month(p_cert uuid) returns text
language plpgsql security definer set search_path = public as $$
declare w public.wht_certificates; v_old_period text; v_old_seq int; v_new text;
begin
  select * into w from public.wht_certificates where id = p_cert;
  if w.id is null or w.cert_no !~ '^WT\d{10}$' then return w.cert_no; end if;
  v_old_period := substr(w.cert_no, 3, 6);
  if v_old_period = to_char(w.pay_date, 'YYYYMM') then return w.cert_no; end if;
  v_old_seq := substr(w.cert_no, 9, 4)::int;
  v_new := public.next_wht_no(w.company_id, w.pay_date);
  update public.wht_certificates set cert_no = v_new where id = w.id;
  update public.expense_counters set last_no = last_no - 1
   where company_id = w.company_id and kind = 'WT' and period = v_old_period and last_no = v_old_seq;
  return v_new;
end $$;

create or replace function public.set_expense_paid_date(p_id uuid, p_date date, p_method text default null, p_ref text default null, p_sync_wht boolean default true)
returns public.expenses
language plpgsql security definer set search_path = public as $$
declare e public.expenses; c record;
begin
  if not public.is_admin() then raise exception 'เฉพาะผู้บริหารแก้วันที่จ่ายได้'; end if;
  if p_date is null then raise exception 'กรุณาระบุวันที่จ่าย'; end if;
  select * into e from public.expenses where id = p_id;
  if e.id is null then raise exception 'ไม่พบรายการ'; end if;
  if e.status <> 'paid' then raise exception 'บิลนี้ยังไม่ได้จ่าย'; end if;
  update public.expenses set paid_date = p_date, paid_method = coalesce(nullif(p_method, ''), paid_method), paid_ref = case when p_ref is null then paid_ref else nullif(p_ref, '') end, updated_at = now()
   where id = p_id returning * into e;
  if coalesce(p_sync_wht, true) then
    update public.wht_certificates set pay_date = p_date where expense_id = p_id;
    for c in select id from public.wht_certificates where expense_id = p_id and form in ('pnd3', 'pnd53') loop
      perform public.wht_renumber_to_month(c.id);
    end loop;
  end if;
  return e;
end $$;
grant execute on function public.set_expense_paid_date(uuid, date, text, text, boolean) to authenticated;

-- แก้ใบที่มีอยู่: ก่อน → หลัง
create temp table wht_fix_log (old_no text, new_no text, payee text, pay_date date);
do $$
declare c record; v_new text;
begin
  for c in select id, cert_no, payee_name, pay_date from public.wht_certificates
            where expense_id is not null and form in ('pnd3', 'pnd53') and cert_no ~ '^WT\d{10}$'
              and substr(cert_no, 3, 6) <> to_char(pay_date, 'YYYYMM')
            order by cert_no desc            -- จากเลขท้ายสุดก่อน เพื่อคืนเลขได้ต่อเนื่อง
  loop
    v_new := public.wht_renumber_to_month(c.id);
    insert into wht_fix_log values (c.cert_no, v_new, c.payee_name, c.pay_date);
  end loop;
end $$;
select old_no as เลขเดิม, new_no as เลขใหม่, payee as ผู้ถูกหัก, pay_date as วันที่จ่าย from wht_fix_log order by new_no;
drop table wht_fix_log;
