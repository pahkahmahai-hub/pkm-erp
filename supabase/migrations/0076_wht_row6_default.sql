-- 0076: 50 ทวิ ใช้บรรทัด "6. อื่นๆ (ระบุ) <ประเภทเงินได้>" แทนบรรทัด 5
--   · ใบใหม่ทุกใบ (รวมที่ออกอัตโนมัติจากบิลค่าใช้จ่าย) → ข้อ 6
--   · ใบ ภ.ง.ด.3 / ภ.ง.ด.53 ที่ออกไปแล้วบนข้อ 5 → ย้ายไปข้อ 6 (พิมพ์ใหม่ได้ทันที) · ใบเงินเดือน (ข้อ 1) ไม่แตะ
alter table public.wht_certificates alter column income_row set default 6;
update public.wht_certificates set income_row = 6 where income_row = 5 and form::text in ('pnd3', 'pnd53');
