import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import type { Company } from "@/lib/sales/types";
import type { WhtCertificate } from "@/lib/expenses/types";
import { WhtSheet } from "@/components/expenses/WhtSheet";
import { parseWhtFilter, loadWhtCerts } from "@/lib/expenses/whtQuery";

export const dynamic = "force-dynamic";

/** พิมพ์หนังสือรับรอง 50 ทวิ ทุกใบตามตัวกรอง — ใบละ 1 หน้า A4 (สั่งพิมพ์ครั้งเดียว / บันทึกเป็น PDF ไฟล์เดียว) */
export default async function PrintWhtBatch({ searchParams }: { searchParams: Promise<{ month?: string; q?: string; all?: string; form?: string }> }) {
  await getSession();
  const f = parseWhtFilter(await searchParams);
  const supabase = await createClient();
  const rows = (await loadWhtCerts(supabase, f, "*, companies(*)")) as (WhtCertificate & { companies: Company })[];
  rows.sort((a, b) => a.cert_no.localeCompare(b.cert_no));
  const title = `50ทวิ_${f.allMonths ? "ทุกเดือน" : f.ym}${f.form ? "_" + f.form : ""}_${rows.length}ใบ`;
  if (!rows.length) return <div style={{ fontFamily: "sans-serif", padding: 40 }}>ไม่มีหนังสือรับรองตามตัวกรองนี้</div>;
  return <>{rows.map((c, i) => <WhtSheet key={c.id} c={c} co={c.companies} bare={i > 0} title={title} />)}</>;
}
