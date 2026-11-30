-- 0073: เจ้าของกำหนด OT เองได้ (ต่อคน ต่องวด)
--   ot_override = ค่า OT เป็นบาทที่กรอกเอง (null = คิดจากชั่วโมง × ค่าแรง/ชม. × ตัวคูณ เหมือนเดิม)
--   ot_manual   = true → ปุ่ม "ดึง OT / สาย / ขาด ใหม่" จะไม่ทับชั่วโมง/ค่า OT ที่กรอกเอง
alter table public.payroll_lines add column if not exists ot_override numeric(12,2);
alter table public.payroll_lines add column if not exists ot_manual boolean not null default false;
notify pgrst, 'reload schema';
