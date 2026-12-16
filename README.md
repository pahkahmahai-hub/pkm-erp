# PKM ERP — บริษัท ปากาม้า (ไทยแลนด์) จำกัด

เว็บเดียว หลายโมดูล ฐานข้อมูลเดียว (Supabase) · โมดูลแรก: **Users (รากฐาน) + HR**

| โมดูล | สถานะ |
|---|---|
| Users / Roles / Teams (รากฐาน) | ✅ |
| HR — ทะเบียนพนักงาน | ✅ |
| HR — เช็คอิน/เอาท์ GPS (รัศมี 200 ม.) | ✅ |
| HR — ลา / ขาด / สาย | ✅ |
| HR — คำขอแก้เวลาเข้า-ออก (ลืมเช็คอิน) อนุมัติแล้วเขียนบันทึกเวลาและคำนวณสาย/ขาดใหม่ | ✅ |
| HR — ขอ OT (อนุมัติย้อนหลังได้) | ✅ |
| HR — รายงานรายเดือน + Export Excel | ✅ |
| คลังใหญ่ — สินค้า 189 รายการ, รับเข้า (ดี/เสีย), ใบเบิก (กรอกเอง / อ่าน PDF FlowAccount), ของเสีย/ส่งคืน, ลายผ้า & แพคเกจจิ้ง (มีรูป), ประวัติ, แดชบอร์ด วันนี้/7/15 วัน/เดือน | ✅ |
| สมุดรายชื่อ ลูกค้า 301 / ซัพพลายเออร์ 151 (นำเข้าจาก FlowAccount) | ✅ |
| งาน — ห้องงาน 7 ห้อง, สั่งงาน/ติดตาม, เช็คลิสต์, คอมเมนต์+รูป (realtime), ตรวจรับ/ตีกลับ, งานประจำอัตโนมัติ, แจ้งเตือนในเว็บ | ✅ |
| ขาย (รอบ 1) — ใบเสนอราคา / ใบส่งของชั่วคราว / ใบส่งของ-ใบกำกับ / ใบวางบิล / ใบเสร็จ / ใบลดหนี้-เพิ่มหนี้ ออกจากระบบ พิมพ์ PDF ตามแบรนด์ (สีแยกตามประเภทเหมือน FlowAccount), เอกสารต่อกันเป็นทอด, ลูกหนี้คงค้าง, ยอดขายออนไลน์รายวัน 7 แพลตฟอร์ม, แดชบอร์ดขาย | ✅ |
| ขาย (รอบ 2) — นำเข้ารายงานขายห้าง (Central SalesByVendor, VerticalTec Product Report, PDF ใดก็ได้ที่มีบาร์โค้ด — เลือกคอลัมน์เอง) → ใบกำกับ/ใบเสร็จฉบับร่าง 1 ใบต่อสาขาต่อเดือน หัก GP ตามไฟล์/สมุดรายชื่อ, GP% ประจำลูกค้าเติมอัตโนมัติ | ✅ |
| ค่าใช้จ่าย / เจ้าหนี้ — ถ่ายบิล → AI อ่าน (Anthropic) → ตรวจ → ส่งอนุมัติ, อนุมัติ/จ่ายได้เฉพาะผู้บริหาร, รอบจ่าย 1/15, VAT ซื้อ, หัก ณ ที่จ่าย + พิมพ์ 50 ทวิ 3 ฉบับ, สรุป ภ.ง.ด.3/53 รายเดือน, พนักงานเห็นเฉพาะบิลตนเอง | ✅ |
| ขาย (รอบ 3) — ยอดขายออนไลน์บันทึกเป็นรายสินค้าต่อแพลตฟอร์มต่อวัน · ปิดเดือน → ใบเบิกซื้อสินค้า (PR) ในนามทีฆาซอร์ส รวมยอดทั้งเดือน ราคาส่ง = ราคาขาย ลด 40% · ปุ่มออกใบกำกับ PKM→TKS คู่กันพร้อมตัดสต็อก · เลขที่เอกสาร TKS แบบ RC6910-0001 | ✅ |
| จัดซื้อ — ใบขอซื้อภายใน (PR) โดย SW/admin → อนุมัติโดย admin → แปลงเป็นใบสั่งซื้อ (PO) หรือ admin เปิด PO ตรง · รายการ = สินค้า/ลายผ้า/แพคเกจจิ้ง/พิมพ์เอง พร้อมบรรทัดย่อย · รับของบางส่วนได้ → ใบรับเข้าคลังใหญ่ + วัสดุอัตโนมัติ · สร้างบิลค่าใช้จ่าย (รออนุมัติ) จาก PO · พิมพ์แบบ FlowAccount (PO2026110001) · พนักงานเห็นเฉพาะใบตนเอง | ✅ |
| การผลิต — BOM ต่อสินค้า (ผ้า: ผืนละกี่ชิ้น + เผื่อเสีย %, แพคเกจจิ้ง, อุปกรณ์, ค่าจ้างมาตรฐาน) · ใบสั่งผลิต (MO) ถึงโรงงาน/ชุมชน · เบิกวัสดุตาม BOM = ตัดสต็อกวัสดุ (ใบเบิก MI, ทยอยเบิกได้) · รับสินค้าสำเร็จรูปเข้าคลังใหญ่ + ของเสีย · ต้นทุน/ชิ้น = วัสดุเฉลี่ย + ค่าจ้าง (อัปเดตต้นทุนสินค้า) · บิลค่าจ้าง → ค่าใช้จ่าย/50 ทวิ · พิมพ์ใบสั่งผลิต/ใบเบิก · ต้นทุนเห็นเฉพาะ admin | ✅ |
| ขาย (รอบ 4) — อัปโหลด PDF FlowAccount ทุกประเภท, นำเข้าไฟล์ออเดอร์แพลตฟอร์ม (Shopee/Lazada/TikTok) | รอเติม |
| LINE แจ้งเตือน / ผลิต | รอเติม |

เทคโนโลยี: Next.js 16 · Tailwind 4 · Supabase (Postgres + Auth) · Vercel

---

## สิทธิ์การใช้งาน

| ใคร | เข้าได้ | เครือข่าย |
|---|---|---|
| ผู้บริหาร (admin: pahkahmah@gmail.com, backoffpkh@gmail.com) | ทุกโมดูล ทุกเมนู | ทุกเครือข่าย + เน็ตมือถือ |
| ทีม SW | ทุกโมดูลที่เปิดใช้ (ไม่เห็นต้นทุน, อนุมัติค่าใช้จ่ายไม่ได้) | เฉพาะ Wi-Fi บริษัท |
| ทีม GC | งาน (Work), HR, คลังออนไลน์ เท่านั้น (การ์ดอื่นเห็นแต่กดไม่ได้) | เฉพาะ Wi-Fi บริษัท |

Wi-Fi บริษัท = รายการ Public IP ใน ตั้งค่า → "เครือข่ายที่พนักงานใช้ระบบได้" (setting `allowed_networks`; ว่าง = ไม่จำกัด) — ตรวจทุกหน้ารวมหน้าพิมพ์ ผ่าน `getSession()`

## AI อ่านบิล (โมดูลค่าใช้จ่าย)

ใน Vercel → Settings → Environment Variables เพิ่ม

| ตัวแปร | ค่า |
|---|---|
| `ANTHROPIC_API_KEY` | คีย์จาก https://console.anthropic.com (ค่าใช้จ่ายประมาณ 0.3–1 บาท/บิล) |
| `ANTHROPIC_MODEL` | (ไม่บังคับ) ค่าเริ่มต้น `claude-sonnet-5-5` |

ไม่ใส่ก็ใช้งานได้ — ระบบจะให้กรอกบิลเอง (ปุ่ม AI จะซ่อน)

## ช่องนำเข้าค่าใช้จ่ายจากภายนอก (Claude อ่านสลิป/บิลจาก Google Drive หรือแชท)

`POST /api/expenses/import` + header `Authorization: Bearer <ERP_IMPORT_TOKEN>` — ตัวแปรใน Vercel:

| ตัวแปร | ค่า |
|---|---|
| `ERP_IMPORT_TOKEN` | รหัสลับยาวๆ ตั้งเอง (ใช้ยืนยันว่าเป็น Claude ของเรา) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → service_role (secret) |

สลิปโอน (kind=slip) → บันทึกเป็น "จ่ายแล้ว" ทันที อนุมัติในนาม pahkahmah@gmail.com · บิล (kind=bill) → "รออนุมัติ" · กันซ้ำด้วยเลขอ้างอิงธนาคาร

## ติดตั้งครั้งแรก (ทำครั้งเดียว ~20 นาที)

### 1) Supabase — สร้างฐานข้อมูล
1. เปิดโปรเจกต์ `pkm-erp` ใน Supabase → **SQL Editor** → New query
2. รันไฟล์ใน `supabase/migrations/` **ตามลำดับ ทีละไฟล์** (คัดลอกทั้งไฟล์ วาง กด Run):
   - `0001_foundation_hr.sql` — ตารางทั้งหมดของรากฐาน + HR, สิทธิ์ (RLS), ข้อมูลตั้งต้น: 2 ทีม, พนักงาน 6 คน, admin 2 บัญชี, พิกัดโชว์รูม, เวลางาน, โควต้าลา
   - `0002_stock.sql` — โมดูลคลังใหญ่ + สมุดรายชื่อ + ที่เก็บรูป (storage bucket `stock-images`) + สินค้า 189 รายการ / รายชื่อ 452 ราย พร้อมยอดยกมา
   - `0003_defects_manual.sql` — บันทึก/ลบของเสียย้อนหลัง
   - `0004_attendance_requests.sql` — คำขอแก้เวลาเข้า-ออก (ลืมเช็คอิน/เช็คเอาท์)
   - `0005_work.sql` — โมดูลงาน: ห้องงาน 7 ห้อง (ตามกลุ่ม LINE) สั่งงาน เช็คลิสต์ คอมเมนต์+รูปแบบสด งานประจำ แจ้งเตือน
   - `0006_room_chat.sql` — แชทประจำห้อง (realtime) + ตัวนับยังไม่อ่าน + แปลงข้อความเป็นงาน
   - `0007_sales.sql`, `0008_contact_discount.sql` (GP%/ส่วนลดประจำลูกค้า), `0009_expenses.sql` (ค่าใช้จ่าย/เจ้าหนี้/หัก ณ ที่จ่าย), `0010_wht_standalone.sql` (50 ทวิ เลขที่แบบ FlowAccount WT+YYYYMM+ลำดับ, ออกใบเดี่ยว), `0011_intercompany.sql` (ยอดขายออนไลน์รายสินค้า, ใบเบิกซื้อ TKS→PKM ปิดเดือน, เลขที่เอกสาร TKS แบบ RC6910-0001), `0012_purchasing.sql` (จัดซื้อ: PR → อนุมัติ → PO → รับของเข้าคลัง → บิลค่าใช้จ่าย), `0013_production.sql` (การผลิต: BOM, ใบสั่งผลิต, เบิกวัสดุตัดสต็อก, รับสินค้า, ค่าจ้าง/ต้นทุน, วัสดุประเภทอุปกรณ์), `0014_team_rooms.sql` (GC ROOM / SW ROOM), `0015_chat_mentions.sql` (@mention ในแชท + แจ้งเตือน), `0016_store_deliveries.sql` (ตารางส่งสินค้าห้าง 7 ขั้นตอน, จัดการห้าง, สร้าง job), `0017_room_leads.sql` (หัวหน้าห้อง ★ โอน/แก้/ตรวจรับงานในห้อง), `0018_gc_calendar.sql` (ปฏิทินงานทีม, หัวข้อ Routine รายคน, storyboard หลายรูป, งานประจำรายเดือน/สัปดาห์แรก/วันเบิ้ล), `0019_review_rules.sql` (หัวหน้าห้องตรวจรับงานลูกทีม งานของตัวเองให้ผู้บริหารตรวจ), `0020_company_calendar.sql` (ปฏิทินบริษัท: ออกบูธ นัดหมาย ประชุมซ้ำ 5ส), `0021_holidays.sql` (วันหยุดประจำปี 2569–2570), `0022_signature_stamp.sql` (ลายเซ็น/ตราประทับบนเอกสาร, reply ในแชท), `0023_sw_delivery_stages.sql` (SW ROOM: เตรียมส่ง → ส่งแล้ว → ถึงแล้ว → เข้าระบบ), `0024_consignment.sql` (คลังฝากขายแยกต่อห้าง: โอนด้วยใบส่งของชั่วคราว ตัดด้วยใบกำกับ รับคืน กระทบยอด), `0025_room_notes_gallery.sql` (โน้ตและแกลเลอรีอัลบั้มในทุกห้อง), `0026_push_and_claude.sql` (แจ้งเตือนเด้ง + ช่องเชื่อม Claude), `0027_move_thanakrit_routine.sql` (ย้าย Routine content ของธนกฤตไปห้อง CONTENT), `0028_parent_room_leads.sql` (หัวหน้าห้องหลักมีสิทธิ์หัวหน้าในห้องย่อยของทีม), `0029_sw_three_deadlines.sql` (งานส่งห้าง: กำหนดจัดเสร็จ / ถึงห้าง / อัพเข้าระบบ), `0030_sw_step_back.sql` (ปุ่มย้อนขั้นส่งห้าง), `0031_sw_arrive_due_plus5.sql` (ปรับกำหนดถึงห้างงานเดิม +5 วัน), `0032_swap_checklist_6_7.sql` (สลับเช็คลิสต์ข้อ 6–7 งานส่งห้างเดิม), `0033_purchase_files.sql` (แนบไฟล์ใบเสนอราคา/รูปใน PR-PO), `0034_corporate_orders.sql` + `0034b_corporate_import.sql` (ออเดอร์ลูกค้า Corporate ห้อง OPERATION + นำเข้า 104 ออเดอร์จากชีต), `0035_multi_assignee.sql` (งานเดียวหลายผู้รับงาน), `0036_payroll.sql` (PAYROLL: เงินเดือน OT ประกันสังคม ภาษี สลิป — ล็อกด้วยรหัสผ่านอีกชั้น), `0036b_payroll_password_fix.sql`, `0037_payroll_late_toggle.sql` (ปุ่มเปิด/ปิดหักสาย), `0038_payroll_absence_toggle.sql` (ปุ่มเปิด/ปิดหักขาดงาน), `0039_payroll_wht.sql` (50 ทวิ จาก PAYROLL รายเดือน + สรุปทั้งปี), `0040_expense_edit_delete.sql` (แก้ไข/ลบค่าใช้จ่าย), `0041_expense_slips.sql` (แนบสลิป + จ่ายหลายใบ + บันทึกด่วน), `0042_booth_category.sql`, `0043_expense_to_stock.sql` (บันทึกค่าใช้จ่ายเข้าสต็อก + คลังอุปกรณ์ Display), `0044_expense_line_discount.sql` (ส่วนลดรายบรรทัด), `0045_expense_deposit.sql` (มัดจำหักยอดจ่าย), `0046_expense_deposit_split, 0047_expense_paid_date_edit, 0048_wht_sync_payee, 0049_wht_company_pays, 0050_room_read_receipts, 0051_mention_admins, 0052_checklist_due, 0053_checklist_cross_dept, 0054_comment_mentions, 0055_task_read_receipts, 0056_user_names, 0057_chat_push_all, 0058_checklist_admin_assignee, 0059_task_forward, 0060_comment_reply, 0061_room_unread, 0062_task_work_type, 0063_due_postpone, 0064_delivery_asn_step, 0065_message_acks, 0066_corp_spec, 0067_task_visibility_participants, 0068_task_undo_status, 0069_chat_upgrade, 0070_fix_room_chat_load, 0071_task_visible_mentioned, 0072_task_unread_counts, 0073_payroll_ot_manual, 0074_task_done_images, 0075_wht_cert_edit, 0076_wht_row6_default, 0077_restricted_viewers, 0078_payroll_viewer, 0079_deactivate_peerapong, 0080_transfer_peerapong_tasks, 0081_user_avatars, 0082_ploypailin_rooms, 0083_unpay_expense, 0084_wht_once_to_forever, 0085_pp36, 0086_wht_postcodes, 0087_wht_postcodes_2, 0088_ploypailin_modules, 0089_wht_renumber_on_month_change, 0090_routines_to_ploypailin, 0091_comment_notify_dedupe, 0092_read_receipts_mention_reminder, 0093_work_speed.sql` (จ่ายมัดจำก่อน แยกบิลส่วนที่เหลือ) — โมดูลขาย: บริษัท 2 แห่ง (PKM จด VAT / TKS ไม่จด), เอกสารขายครบชุด เลขที่แบบ FlowAccount, ตัดสต็อกเมื่อออกใบส่งของ, ใบเสร็จตัดลูกหนี้, ยอดขายออนไลน์ 7 ช่องทาง
3. **Project Settings → API** จด `Project URL` และ `anon public` key

### 2) Google Sign-in
1. ไปที่ [Google Cloud Console](https://console.cloud.google.com/) → สร้าง project (หรือใช้ของเดิม) → **APIs & Services → Credentials → Create credentials → OAuth client ID** (Web application)
   - ถ้ายังไม่เคยตั้ง OAuth consent screen ให้ตั้งเป็น *External*, ใส่ชื่อแอป "PKM ERP" และอีเมลติดต่อ
   - **Authorized redirect URIs** ใส่: `https://<PROJECT-REF>.supabase.co/auth/v1/callback` (ดูค่าจริงได้ใน Supabase → Authentication → Providers → Google)
2. จด **Client ID** และ **Client Secret**
3. Supabase → **Authentication → Providers → Google** → เปิด Enable, วาง Client ID / Secret → Save
4. Supabase → **Authentication → URL Configuration**
   - Site URL: `https://pkm-erp.vercel.app` (หรือโดเมนจริงเมื่อมี)
   - Redirect URLs: เพิ่ม `https://pkm-erp.vercel.app/auth/callback` และ `http://localhost:3000/auth/callback`

### 3) Vercel — Deploy
1. [vercel.com](https://vercel.com) → **Add New → Project** → Import repo `pahkahmahai-hub/pkm-erp`
2. **Environment Variables** ใส่ 2 ค่า:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon key
3. Deploy → ได้ URL เช่น `https://pkm-erp.vercel.app`
4. กลับไปข้อ 2.4 ให้ Site URL / Redirect URL ตรงกับ URL ที่ได้

### 4) เข้าใช้งานครั้งแรก
- เปิดเว็บ → **เข้าสู่ระบบด้วย Google** ด้วย `pahkahmah@gmail.com` (admin)
- ไป **ตั้งค่า** ตรวจพิกัด/เวลางาน/โควต้า และเพิ่มวันหยุดบริษัท
- ไป **พนักงาน** ตรวจคนที่ติดธง "ต้องตรวจข้อมูล" (จันทกาญจน์, พีรพงษ์)
- พนักงานเปิดเว็บบนมือถือ → ล็อกอิน Gmail ของตัวเอง → **เช็คอิน** (เบราว์เซอร์จะขออนุญาต Location ครั้งแรก)

> แนะนำให้พนักงาน "Add to Home Screen" บน iPhone/Android จะได้เปิดเหมือนแอป

---

## รันในเครื่อง (สำหรับพัฒนา)
```bash
cp .env.example .env.local   # ใส่ค่า Supabase
npm install
npm run dev                  # http://localhost:3000
```

## โครงสร้างโค้ด
```
supabase/migrations/   SQL schema + RLS + seed (รันใน Supabase)
src/proxy.ts           ตรวจ session ทุก request, redirect ไป /login
src/lib/session.ts     โหลดผู้ใช้ + บทบาท (admin / staff)
src/lib/report.ts      คำนวณรายงานรายเดือน
src/components/        AppShell (เมนูโมดูล), BrandLogo, ui
src/app/(app)/hr/      checkin · attendance · leave · ot · employees · reports
src/app/(app)/settings เว็บตั้งค่า (admin)
public/brand/          โลโก้แบรนด์
```

## โมดูลคลังใหญ่ — วิธีใช้สั้นๆ
- **รับเข้า**: เลือก/เพิ่มซัพพลายเออร์ → ใส่เลขใบส่งของ → เพิ่มสินค้าทีละบรรทัด (ยิงบาร์โค้ดได้) → แต่ละบรรทัดเลือก *ดี → เข้าคลัง* หรือ *เสีย → รอพิจารณา / รอส่งคืน* → บันทึก (ของดีเข้าสต็อกทันที ของเสียไปหน้า "ของเสีย")
- **ใบเบิก**: กรอกเอง หรือกด *อัปโหลด PDF จาก FlowAccount* (ใบส่งสินค้า/ใบกำกับ) ระบบอ่านเลขที่เอกสาร ลูกค้า และรายการ แล้วจับคู่สินค้าด้วยบาร์โค้ด → ตรวจ → บันทึก = ตัดสต็อก
- **ปรับยอด**: ในหน้าสินค้า ใส่ยอดใหม่ + เหตุผล ระบบเก็บชื่อผู้ปรับและผลต่าง
- **ของเสีย**: รอพิจารณา → รอส่งคืน → ส่งคืนแล้ว / ตัดทิ้ง / ใช้ได้ (กลับเข้าสต็อก)
- **ลายผ้า & แพคเกจจิ้ง**: เพิ่มรายการ อัปโหลดรูป รับเข้า/เบิกออก ดูคงเหลือ
- เลขที่เอกสาร: `RC-YYMM-NNN` (รับเข้า), `IS-YYMM-NNN` (ใบเบิก) ปี พ.ศ.
- FlowAccount Open API (ดึงเอกสารตรงไม่ต้องอัปโหลด PDF) — เตรียมช่องไว้แล้ว เพิ่มได้เมื่อมี API Key

## โมดูลขาย — วิธีใช้สั้นๆ
- เลือกบริษัทที่ออกเอกสาร (ปากาม้า = มี VAT, ทีฆาซอร์ส = ไม่มี VAT บังคับ) → ลูกค้าจากสมุดรายชื่อ → เพิ่มสินค้าจากคลัง (ราคาขายขึ้นเอง) หรือรายการอิสระ → เลือกโหมด VAT (รวม/ก่อน/ไม่มี) ส่วนลดท้ายบิล มัดจำ หัก ณ ที่จ่าย → **บันทึกร่าง** → ตรวจ → **ออกเอกสาร**
- ใบส่งของ/ใบกำกับ และใบส่งของชั่วคราว ที่ติ๊ก "ตัดสต็อก" จะสร้างใบเบิกคลังอัตโนมัติตอนออกเอกสาร
- ปุ่ม "สร้างเอกสารต่อ" คัดลอกรายการไปใบถัดไป (QT → INV → RE ฯลฯ) และอ้างอิงเลขที่ให้; ใบเสร็จที่สร้างจากใบส่งของจะตัดลูกหนี้เมื่อกด "รับเงินแล้ว"
- เลขที่: `QT/TD/INV/BL/RE/CN/DN` + ปี ค.ศ. + เดือน + ลำดับ 4 หลัก แยกชุดต่อบริษัท (กรอกเลขเองได้ตอนบันทึกเอกสารที่ออกจาก FlowAccount)
- พิมพ์: ปุ่ม "พิมพ์ / PDF" เปิดหน้าเอกสาร 2 หน้า (ต้นฉบับ/สำเนา) → Ctrl+P → Save as PDF
- ยอดขายออนไลน์: กรอกต่อวันต่อแพลตฟอร์ม (ออเดอร์ ยอด ค่าธรรมเนียม) ติ๊ก "เข้า TKS" เมื่อแพลตฟอร์มนั้นออกใบเสร็จในนามทีฆาซอร์สแล้ว

## กฎธุรกิจที่ฝังอยู่ในระบบ (แก้ได้ที่หน้าตั้งค่า)
- รหัสพนักงาน `PKM-YYTTNN` — YY = พ.ศ. 2 หลักของปีที่เข้า, TT = ทีม (01 SW, 02 GC), NN = ลำดับ — ระบบออกให้อัตโนมัติ
- เวลางาน 08:30–17:30 · ผ่อนผันสาย 15 นาที · วันทำงาน จ–ศ (เสาร์-อาทิตย์ไม่นับขาด)
- เช็คอินได้ทุกที่ แต่ถ้าห่างโชว์รูมเกิน 200 ม. จะติดสถานะ "นอกพื้นที่" ให้ admin เห็น
- ลา: ป่วย 30 / กิจ 6 / พักร้อน 6 วันต่อปี · ลาครึ่งวันได้ · admin 2 คนอนุมัติได้ทั้งคู่
- OT: พนักงานยื่นล่วงหน้าหรือย้อนหลังได้ admin อนุมัติและปรับชั่วโมงได้
- ขาด = วันทำงานที่ผ่านมาแล้ว ซึ่งไม่มีเช็คอินและไม่มีใบลาที่อนุมัติ
- สิทธิ์: พนักงานเห็นเฉพาะข้อมูลตัวเอง + รายชื่อเพื่อนร่วมงานแบบย่อ · ไม่เก็บเลขบัตรประชาชน

## เพิ่มโมดูลถัดไป
1. เพิ่มตารางใน `supabase/migrations/0002_<module>.sql` พร้อม RLS (ใช้ `public.is_admin()` / `public.my_employee_id()`)
2. สร้างโฟลเดอร์ `src/app/(app)/<module>/`
3. เพิ่มเมนูใน `src/components/AppShell.tsx` (`MODULES`)

## แจ้งเตือนเด้ง (Web Push) และช่องเชื่อม Claude — 0026

- รัน `0026_push_and_claude.sql` แล้วรันไฟล์ค่าลับ `0026_secrets.sql` (ส่งให้ผู้ดูแลแยก ไม่อยู่ใน repo) — ไม่ต้องตั้งค่าใน Vercel
- แจ้งเตือน: trigger บน `work_notifications` → `pg_net` เรียก `/api/push/dispatch` → ส่ง Web Push ด้วยกุญแจ VAPID ใน `app_secrets`; ผู้ใช้กด "เปิดแจ้งเตือน" ที่หน้า งาน → แจ้งเตือน (ทีละเครื่อง; iPhone ต้องเพิ่มไปยังหน้าจอโฮมก่อน)
- Claude: custom connector URL `https://pkm-erp.vercel.app/api/mcp/<claude_token>` (MCP แบบ JSON, อ่านอย่างเดียว: คน ห้อง แชท งาน ปฏิทินบริษัท ตารางส่งห้าง โน้ต) — เปลี่ยน token = แก้ `app_secrets.claude_token` ลิงก์เก่าใช้ไม่ได้ทันที
