import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { PrintButton } from "@/components/sales/PrintButton";
import { parsePp36, loadPp36 } from "@/lib/expenses/pp36";
import { Pp36Sheet, Pp36Styles } from "@/components/expenses/Pp36Sheet";

export const dynamic = "force-dynamic";
/** แบบ ภ.พ.36 — 1 รายการจ่าย ต่อ 1 หน้า A4 */
export default async function Pp36Form({ searchParams }: { searchParams: Promise<{ month?: string; co?: string; id?: string }> }) {
  await getSession();
  const sp = await searchParams;
  const f = parsePp36(sp);
  const sb = await createClient();
  let { rows } = await loadPp36(sb, f);
  if (sp.id) rows = rows.filter((r) => r.id === sp.id);
  return (
    <>
      <title>{`ภ.พ.36 ${f.ym} (${rows.length} ฉบับ)`}</title>
      <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <Pp36Styles />
      <PrintButton />
      {rows.length ? rows.map((r) => <Pp36Sheet key={r.id} r={r} />) : <div className="sheet">ไม่มีรายการ ภ.พ.36 ในเดือนนี้</div>}
    </>
  );
}
