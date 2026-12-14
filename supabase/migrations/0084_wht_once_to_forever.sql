-- 0084: เปลี่ยน "บริษัทออกให้ครั้งเดียว" → "ออกให้ตลอดไป" เฉพาะเดือน พ.ย. และ ธ.ค. 2569
--   ยอดโอนให้ผู้รับเงินไม่เปลี่ยน (บริษัทออกภาษีให้ = ไม่หักจากยอดโอน) · เปลี่ยนเฉพาะภาษีที่บริษัทนำส่ง + เงินได้ใน 50 ทวิ
--   สูตรตลอดไป (r = อัตรา): ภาษี = ฐาน × r ÷ (1 − r) · เงินได้ใน 50 ทวิ = ฐาน + ภาษี
--   ฐาน = มูลค่าก่อน VAT ของบิล (ใบที่ออกแยกไม่ผูกบิล: ฐาน = เงินได้เดิม ÷ (1 + r))

-- ก่อนแก้: รายการที่จะถูกเปลี่ยน
select 'บิล' as ประเภท, e.exp_no as เลขที่, e.supplier_name as ชื่อ, coalesce(e.paid_date, e.bill_date) as วันที่, e.wht_amount as ภาษีเดิม,
       round(e.net_before_vat * e.wht_pct / 100 / (1 - e.wht_pct / 100), 2) as ภาษีใหม่
  from public.expenses e
 where e.wht_payer = 3 and (coalesce(e.paid_date, e.bill_date) between '2026-11-01' and '2026-12-31'
        or exists (select 1 from public.wht_certificates w where w.expense_id = e.id and w.pay_date between '2026-11-01' and '2026-12-31'))
union all
select '50 ทวิ', w.cert_no, w.payee_name, w.pay_date, w.wht_amount, null
  from public.wht_certificates w
 where w.payer_condition = 3 and w.pay_date between '2026-11-01' and '2026-12-31'
 order by 1, 2;

do $$
declare n_exp int; n_cert int; n_alone int;
begin
  -- 1) บิล: ตลอดไป + คำนวณภาษีใหม่ (net_pay ไม่เปลี่ยน เพราะบริษัทออกภาษีให้)
  update public.expenses e
     set wht_payer = 2,
         wht_amount = round(e.net_before_vat * e.wht_pct / 100 / nullif(1 - e.wht_pct / 100, 0), 2),
         updated_at = now()
   where e.wht_payer = 3 and (coalesce(e.paid_date, e.bill_date) between '2026-11-01' and '2026-12-31'
          or exists (select 1 from public.wht_certificates w where w.expense_id = e.id and w.pay_date between '2026-11-01' and '2026-12-31'));
  get diagnostics n_exp = row_count;

  -- 2) 50 ทวิ ที่ผูกกับบิล: ตาม ภาษี/เงินได้ ของบิล
  update public.wht_certificates w
     set payer_condition = 2, wht_amount = e.wht_amount, income_amount = e.net_before_vat + e.wht_amount
    from public.expenses e
   where w.expense_id = e.id and e.wht_payer = 2 and w.payer_condition = 3;
  get diagnostics n_cert = row_count;

  -- 3) 50 ทวิ ที่ออกแยก (ไม่ผูกบิล)
  update public.wht_certificates w
     set payer_condition = 2,
         wht_amount = round((w.income_amount / (1 + w.wht_pct / 100)) * w.wht_pct / 100 / nullif(1 - w.wht_pct / 100, 0), 2),
         income_amount = round(w.income_amount / (1 + w.wht_pct / 100), 2)
                         + round((w.income_amount / (1 + w.wht_pct / 100)) * w.wht_pct / 100 / nullif(1 - w.wht_pct / 100, 0), 2)
   where w.payer_condition = 3 and w.expense_id is null and w.pay_date between '2026-11-01' and '2026-12-31';
  get diagnostics n_alone = row_count;

  raise notice 'เปลี่ยนบิล % ใบ · 50 ทวิ ผูกบิล % ใบ · 50 ทวิ ออกแยก % ใบ', n_exp, n_cert, n_alone;
end $$;

-- หลังแก้: ตรวจผล (ภาษี = r × เงินได้ พอดี)
select w.cert_no as เลขที่, w.payee_name as ชื่อ, w.pay_date as วันที่จ่าย, w.income_amount as เงินได้, w.wht_pct as "%", w.wht_amount as ภาษี,
       round(w.income_amount * w.wht_pct / 100, 2) as ตรวจ_r_x_เงินได้
  from public.wht_certificates w
 where w.payer_condition = 2 and w.pay_date between '2026-11-01' and '2026-12-31'
 order by w.cert_no;
