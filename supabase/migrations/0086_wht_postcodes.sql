-- 0086: เติมรหัสไปรษณีย์ในที่อยู่ผู้ถูกหัก ณ ที่จ่าย (ข้อมูลจากใบแนบ ภ.ง.ด.3 เดือน ก.ย. 2569)
--   เติมเฉพาะที่อยู่ที่ยังไม่มีเลข 5 หลักท้ายที่อยู่ · ใบ 50 ทวิ ทุกเดือน + บิลค่าใช้จ่าย + สมุดรายชื่อ (ใช้กับบิลครั้งต่อไป)
drop table if exists pc_fix;
create temp table pc_fix (tax_id text primary key, postcode text);
insert into pc_fix values
  ('3320100195867', '32000') /* นางสาว ทราวดี ละเมียดดี */,
  ('1910400052997', '91150') /* นางสาวซอลีฝ๊ะ โส๊ะฝี */,
  ('1320200124230', '32190') /* นาย นิคม บุญกล้า */,
  ('1810800048203', '81130') /* นางสาวชลธิชา บ่อหนา */,
  ('1529900011060', '20110') /* นางสาว ดวงฤทัย จันทร์ยอด */,
  ('3340300004542', '34220') /* นาย ปัญญาพล สุดหา */,
  ('3480100177884', '20150') /* นางสาว ศิริพร เครื่องพันธ์ */,
  ('3100800414369', '10160') /* นางสาว ฝน แซ่ลี้ */,
  ('1349700076739', '34110') /* นางสาว จันทกาญจน์ สมเสาร์ */,
  ('1102300080416', '74110') /* นายศุภกร อัชชะ */,
  ('1102002336609', '74110') /* นาย พีรพงษ์ ชุมพล */,
  ('1102002751703', '73110') /* นางสาว ศิวะพร ชัยทาน */;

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
