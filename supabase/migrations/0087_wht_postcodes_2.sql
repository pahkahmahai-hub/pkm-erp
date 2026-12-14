-- 0087: เติมรหัสไปรษณีย์อีก 7 ราย (ยืนยันโดยเจ้าของ 14 ธ.ค. 2569) — ต่อจาก 0086
--   เติมเฉพาะที่อยู่ที่ยังไม่มีเลข 5 หลักท้ายที่อยู่ · ใบ 50 ทวิ ทุกเดือน + บิลค่าใช้จ่าย + สมุดรายชื่อ (ใช้กับบิลครั้งต่อไป)
drop table if exists pc_fix;
create temp table pc_fix (tax_id text primary key, postcode text);
insert into pc_fix values
  ('1101800659064', '12120') /* พัชนีย์ มูลทองชุน — คลองสาม คลองหลวง */,
  ('3302100856938', '10150') /* พิชชารัตน์ ฐิติรัฐภานันท์ — จอมทอง */,
  ('3101500070185', '10160') /* จินดาลักษณ์ ประสานธรรมคุณ — หนองแขม */,
  ('3470100051953', '47000') /* สุภักดิ์ตา พลไชย — เมืองสกลนคร */,
  ('1419900624968', '41290') /* วรินยุพา ใจโพธิ์ — ไชยวาน */,
  ('3700101073885', '70000') /* บุญมี โปรยสุรินทร์ — เมืองราชบุรี */,
  ('1920601332237', '92130') /* ณัฐภูมิ ศรีจันทร์ — เขากอบ ห้วยยอด */;

do $$
declare n1 int; n2 int; n3 int;
begin
  update public.wht_certificates w set payee_address = trim(w.payee_address) || ' ' || p.postcode
    from pc_fix p where w.payee_tax_id = p.tax_id and coalesce(w.payee_address, '') <> '' and w.payee_address !~ '\d{5}\s*$';
  get diagnostics n1 = row_count;
  update public.expenses e set supplier_address = trim(e.supplier_address) || ' ' || p.postcode
    from pc_fix p where e.supplier_tax_id = p.tax_id and coalesce(e.supplier_address, '') <> '' and e.supplier_address !~ '\d{5}\s*$';
  get diagnostics n2 = row_count;
  update public.contacts c set postcode = p.postcode
    from pc_fix p where c.tax_id = p.tax_id and coalesce(c.postcode, '') = '';
  get diagnostics n3 = row_count;
  raise notice 'เติมรหัสไปรษณีย์: 50 ทวิ % ใบ · บิล % ใบ · สมุดรายชื่อ % ราย', n1, n2, n3;
end $$;

-- ใบ 50 ทวิ เดือน พ.ย.–ธ.ค. 2569 ที่ยังไม่มีรหัสไปรษณีย์ (ต้องหาข้อมูลเพิ่ม)
select w.cert_no as เลขที่, w.payee_name as ชื่อ, w.payee_tax_id as เลขผู้เสียภาษี, w.payee_address as ที่อยู่
  from public.wht_certificates w
 where w.pay_date between '2026-11-01' and '2026-12-31' and w.form in ('pnd3', 'pnd53')
   and coalesce(w.payee_address, '') !~ '\d{5}\s*$'
 order by w.cert_no;
