-- 0088: พลอยไพลิน (pahkahmahonline@gmail.com) — เข้าได้เฉพาะ งาน (WORK) · งานบุคคล (HR) · คลังออนไลน์
--   ไม่เห็นคลังใหญ่ / ขาย / จัดซื้อ / การผลิต / ค่าใช้จ่าย · ไม่เห็นเงินเดือน (เห็นสลิปของตัวเองตามปกติ)
update public.app_users
   set modules = array['work', 'hr', 'online-stock'], read_only = false, can_see_cost = false
 where lower(email) = 'pahkahmahonline@gmail.com';

select email, display_name, role, modules, read_only, is_active from public.app_users where lower(email) = 'pahkahmahonline@gmail.com';
