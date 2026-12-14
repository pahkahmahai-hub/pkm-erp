import Link from "next/link";
import { Plus, Search, X, Printer, FileSpreadsheet, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { getSession } from "@/lib/session";
import { deleteWhtCert } from "../actions";
import { WhtDelete } from "@/components/expenses/WhtDelete";
import { fmtDate } from "@/lib/format";
import { whtMissing, type WhtCertificate } from "@/lib/expenses/types";

import { parseWhtFilter, loadWhtCerts, whtFilterQs } from "@/lib/expenses/whtQuery";

export const dynamic = "force-dynamic";
const fmt = (n: number) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2 });

export default async function WhtList({ searchParams }: { searchParams: Promise<{ month?: string; q?: string; all?: string; form?: string; sort?: string; dir?: string; created?: string; updated?: string; error?: string }> }) {
  const { month, q: qRaw, all, form, sort, dir, created, updated, error } = await searchParams;
  const session = await getSession();
  const f = parseWhtFilter({ month, q: qRaw, all, form, sort, dir });
  const { ym, q, allMonths } = f;
  const supabase = await createClient();
  const data = await loadWhtCerts(supabase, f);
  const sortTh = (key: "cert" | "date", label: string) => {
    const on = f.sort === key; const next = on && f.dir === "asc" ? "desc" : "asc";
    return <Link href={`/expenses/wht?${whtFilterQs({ ...f, sort: key, dir: next })}`} className={`inline-flex items-center gap-1 hover:text-purple ${on ? "text-purple" : ""}`} title="กดเพื่อเรียง">{label}{on ? (f.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} className="opacity-40" />}</Link>;
  };
  type Row = WhtCertificate & { companies: { code: string } };
  const rows = (data ?? []) as Row[];
  const by = (f: "pnd3" | "pnd53") => rows.filter((r) => r.form === f);
  const sum = (l: Row[]) => l.reduce((a, r) => a + Number(r.wht_amount), 0);
  return (
    <div className="space-y-6">
      <Link href="/expenses" className="inline-flex items-center gap-1 text-sm font-semibold text-purple hover:underline">← กลับหน้าค่าใช้จ่ายรวม</Link>
      <Header crumbs={[{ href: "/expenses", label: "ค่าใช้จ่าย" }]} title="หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)" sub="สรุปรายเดือนสำหรับยื่น ภ.ง.ด.3 (บุคคล) และ ภ.ง.ด.53 (นิติบุคคล) ภายในวันที่ 7 ของเดือนถัดไป"
        action={<Link href="/expenses/wht/new" className="btn-primary"><Plus size={16} /> ออกหนังสือรับรอง</Link>} />
      <form className="card p-4 flex flex-wrap items-end gap-3">
        <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">เดือนที่จ่าย</span><input type="month" name="month" defaultValue={ym} className="input" /></label>
        <label className="space-y-1 flex-1 min-w-[240px]"><span className="block text-xs font-semibold text-ink-soft">ค้นหาผู้ถูกหัก</span>
          <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" /><input name="q" defaultValue={q} placeholder="ชื่อผู้ถูกหัก / เลขผู้เสียภาษี / เลขที่ WT" className="input pl-9 w-full" /></div></label>
        <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">แบบ</span><select name="form" defaultValue={f.form} className="input"><option value="">ทั้งหมด</option><option value="pnd3">ภ.ง.ด.3 (บุคคล)</option><option value="pnd53">ภ.ง.ด.53 (นิติบุคคล)</option><option value="pnd1">ภ.ง.ด.1 (เงินเดือน)</option></select></label>
        <label className="flex items-center gap-2 text-sm pb-2.5"><input type="checkbox" name="all" value="1" defaultChecked={all === "1"} className="accent-purple" /> ค้นทุกเดือน</label>
        <input type="hidden" name="sort" value={f.sort} /><input type="hidden" name="dir" value={f.dir} />
        <button className="btn-primary px-6"><Search size={16} /> ค้นหา</button>
        {(q || month || f.form) && <Link href="/expenses/wht" className="btn-outline"><X size={14} /> ล้าง</Link>}
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-soft mr-1">สำหรับสำนักบัญชี ({rows.length} ฉบับตามตัวกรอง):</span>
        <a href={`/print/wht/batch?${whtFilterQs(f)}`} target="_blank" className={`btn-outline text-sm ${rows.length ? "" : "pointer-events-none opacity-40"}`}><Printer size={14} /> พิมพ์ทั้งหมด / บันทึก PDF</a>
        <a href={`/expenses/wht/export?${whtFilterQs(f)}`} className={`btn-outline text-sm ${rows.length ? "" : "pointer-events-none opacity-40"}`}><FileSpreadsheet size={14} /> Excel สรุป ภ.ง.ด.3 / 53</a>
      </div>
      {q && <div className="text-sm text-ink-soft">ผลค้นหา “<b className="text-ink">{q}</b>” {allMonths ? "ทุกเดือน" : "ในเดือนที่เลือก"} — พบ {rows.length} ฉบับ</div>}
      {error && <div className="rounded-xl bg-red/10 text-red text-sm px-4 py-3">{error}</div>}
      {updated && <div className="rounded-xl bg-green/10 text-green text-sm px-4 py-3">บันทึกการแก้ไขแล้ว — <a href={`/print/wht/${updated}`} target="_blank" className="underline font-semibold">พิมพ์ใบใหม่</a></div>}
      {created && <div className="rounded-xl bg-green/10 text-green text-sm px-4 py-3">ออกหนังสือรับรองแล้ว — <a href={`/print/wht/${created}`} target="_blank" className="underline font-semibold">พิมพ์</a></div>}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="card p-5"><div className="text-xs text-ink-soft font-semibold">ภ.ง.ด.3 — บุคคลธรรมดา</div><div className="font-display text-2xl font-bold">฿{fmt(sum(by("pnd3")))}</div><div className="text-xs text-ink-soft">{by("pnd3").length} ฉบับ</div></div>
        <div className="card p-5"><div className="text-xs text-ink-soft font-semibold">ภ.ง.ด.53 — นิติบุคคล</div><div className="font-display text-2xl font-bold">฿{fmt(sum(by("pnd53")))}</div><div className="text-xs text-ink-soft">{by("pnd53").length} ฉบับ</div></div>
      </div>
      <div className="card overflow-x-auto"><table className="tbl">
        <thead><tr><th>{sortTh("cert", "เลขที่")}</th><th>แบบ</th><th>{sortTh("date", "วันที่จ่าย")}</th><th>ผู้ถูกหัก</th><th>เลขผู้เสียภาษี</th><th>ประเภทเงินได้</th><th className="text-right">ฐานเงินได้</th><th className="text-right">%</th><th className="text-right">ภาษีที่หัก</th><th></th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td className="font-mono text-xs">{r.cert_no}<div className="text-[10px] text-ink-soft">{r.companies.code}</div></td><td className="text-xs">{r.form === "pnd53" ? "ภ.ง.ด.53" : r.form === "pnd1" ? "ภ.ง.ด.1 (เงินเดือน)" : r.form === "pnd1a" ? "ภ.ง.ด.1ก (ทั้งปี)" : "ภ.ง.ด.3"}</td><td>{fmtDate(r.pay_date)}</td><td className="font-medium">{r.payee_name}</td><td className="font-mono text-xs">{r.payee_tax_id ?? "—"}{(() => { const m = r.form === "pnd1" || r.form === "pnd1a" ? [] : whtMissing({ name: r.payee_name, tax_id: r.payee_tax_id, address: r.payee_address }); return m.length > 0 && <Link href={r.expense_id ? `/expenses/${r.expense_id}/edit` : `/print/wht/${r.id}`} title={`ขาด: ${m.join(", ")}`} className="block mt-0.5 font-sans text-[10px] font-semibold text-[#b45309] bg-yellow/25 rounded px-1 whitespace-nowrap w-fit">⚠ ขาด{m.join(", ").replace("เลขผู้เสียภาษีไม่ครบ 13 หลัก", "เลข 13 หลัก")}</Link>; })()}</td><td className="text-xs">{r.income_type}</td><td className="text-right">{fmt(r.income_amount)}</td><td className="text-right">{Number(r.wht_pct)}</td><td className="text-right font-bold">{fmt(r.wht_amount)}</td><td className="whitespace-nowrap"><div className="flex items-center gap-2"><a href={`/print/wht/${r.id}`} target="_blank" className="text-xs text-purple underline">พิมพ์</a>{r.expense_id && <Link href={`/expenses/${r.expense_id}`} className="text-xs text-ink-soft">บิล</Link>}
            {session.isAdmin && r.form !== "pnd1" && r.form !== "pnd1a" && <Link href={`/expenses/wht/${r.id}/edit`} className="text-xs text-purple font-semibold">✎ แก้ไข</Link>}
            {session.isAdmin && <WhtDelete action={deleteWhtCert.bind(null, r.id)} label={`ลบ ${r.cert_no}`} warning={`ลบหนังสือรับรอง ${r.cert_no} (${r.payee_name} · ภาษี ${fmt(r.wht_amount)} บาท) — ลบแล้วกู้คืนไม่ได้ และเลขที่นี้จะไม่ถูกนำกลับมาใช้ซ้ำ${r.expense_id ? " · บิลที่ผูกไว้จะกลับเป็น “ยังไม่ออกหนังสือรับรอง”" : ""}`} />}</div></td></tr>)}
          {!rows.length && <tr><td colSpan={10} className="text-center text-ink-soft py-8">{q ? "ไม่พบรายการที่ค้นหา" : "ไม่มีการหัก ณ ที่จ่ายในเดือนนี้"}</td></tr>}</tbody></table></div>
    </div>
  );
}
