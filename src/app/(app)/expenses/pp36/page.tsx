import Link from "next/link";
import { FileSpreadsheet, Printer, FileText, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { Header } from "@/components/ui";
import { fmtDate, todayBkk } from "@/lib/format";
import { DateInput } from "@/components/DateInput";
import { pp36Vat } from "@/lib/expenses/types";
import { parsePp36, loadPp36, loadPp36Unpaid, pp36Qs, thMonth, pp36Deadline } from "@/lib/expenses/pp36";
import { markPp36Filed } from "../actions";

export const dynamic = "force-dynamic";
const fmt = (n: number) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function Pp36Page({ searchParams }: { searchParams: Promise<{ month?: string; co?: string; error?: string; filed?: string }> }) {
  const sp = await searchParams;
  const f = parsePp36(sp);
  const session = await getSession();
  const sb = await createClient();
  const [{ rows, error: loadErr }, unpaid, { data: cos }] = await Promise.all([loadPp36(sb, f), loadPp36Unpaid(sb, f.co), sb.from("companies").select("id, code, name_th").order("code")]);
  const base = rows.reduce((a, r) => a + Number(r.net_before_vat), 0);
  const vat = rows.reduce((a, r) => a + pp36Vat(Number(r.net_before_vat)), 0);
  const dl = pp36Deadline(f.ym);
  const allFiled = rows.length > 0 && rows.every((r) => r.pp36_filed_date);
  const qs = pp36Qs(f);
  const back = `/expenses/pp36?${qs}`;
  return (
    <div className="space-y-6">
      <Link href="/expenses" className="inline-flex items-center gap-1 text-sm font-semibold text-purple hover:underline">← กลับหน้าค่าใช้จ่ายรวม</Link>
      <Header crumbs={[{ href: "/expenses", label: "ค่าใช้จ่าย" }]} title="ภ.พ.36 — VAT ค่าบริการต่างประเทศ"
        sub="นำส่ง VAT 7% แทนผู้ให้บริการต่างประเทศ (ม.83/6(2)) เช่น ค่าโฆษณา Facebook / Google / TikTok · นับตามเดือนที่จ่ายเงิน" />
      {(sp.error || loadErr) && <div className="rounded-xl bg-red/10 text-red text-sm px-4 py-3">{sp.error ?? (loadErr?.includes("pp36") ? "ยังไม่ได้รัน SQL 0085 (ภ.พ.36)" : loadErr)}</div>}
      {sp.filed && <div className="rounded-xl bg-green/10 text-green text-sm px-4 py-3">บันทึกสถานะการยื่นแล้ว</div>}
      <div className="rounded-xl bg-lavender/30 text-sm px-4 py-3">
        วิธีใช้: ตอนบันทึกบิลค่าใช้จ่ายของผู้ให้บริการต่างประเทศ ให้ติ๊ก <b>“ต้องยื่น ภ.พ.36”</b> ในบิล → เมื่อกดจ่ายแล้ว รายการจะมาอยู่ในเดือนที่จ่ายเงินที่หน้านี้
      </div>
      <form className="card p-4 flex flex-wrap items-end gap-3">
        <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">เดือนที่จ่ายเงิน</span><input type="month" name="month" defaultValue={f.ym} className="input" /></label>
        <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">บริษัท (ผู้นำส่ง)</span><select name="co" defaultValue={f.co} className="input"><option value="">ทุกบริษัท</option>{(cos ?? []).map((c) => <option key={c.id as string} value={c.id as string}>{c.code as string} · {c.name_th as string}</option>)}</select></label>
        <button className="btn-primary px-6"><Search size={16} /> ดู</button>
        <div className="ml-auto text-xs text-ink-soft text-right">ยื่นงวด {thMonth(f.ym)} ภายใน <b className="text-ink">{fmtDate(dl.paper)}</b> (กระดาษ)<br />หรือ <b className="text-ink">{fmtDate(dl.online)}</b> (ยื่นออนไลน์)</div>
      </form>
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="card p-5"><div className="text-xs text-ink-soft font-semibold">จำนวนรายการ</div><div className="font-display text-2xl font-bold">{rows.length}</div><div className="text-xs text-ink-soft">{thMonth(f.ym)}</div></div>
        <div className="card p-5"><div className="text-xs text-ink-soft font-semibold">ยอดที่จ่าย (ฐานภาษี)</div><div className="font-display text-2xl font-bold">฿{fmt(base)}</div></div>
        <div className="card p-5 border-teal"><div className="text-xs text-ink-soft font-semibold">VAT 7% ที่ต้องนำส่ง</div><div className="font-display text-2xl font-bold text-teal">฿{fmt(vat)}</div><div className="text-xs">{rows.length === 0 ? "" : allFiled ? <span className="text-green font-semibold">✓ ยื่นแล้ว</span> : <span className="text-[#b45309] font-semibold">ยังไม่ได้บันทึกว่ายื่น</span>}</div></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-soft mr-1">สำหรับสำนักบัญชี:</span>
        <a href={`/print/pp36/form?${qs}`} target="_blank" className={`btn-outline text-sm ${rows.length ? "" : "pointer-events-none opacity-40"}`}><FileText size={14} /> พิมพ์แบบ ภ.พ.36 (ทุกรายการ)</a>
        <a href={`/print/pp36/summary?${qs}`} target="_blank" className={`btn-outline text-sm ${rows.length ? "" : "pointer-events-none opacity-40"}`}><Printer size={14} /> พิมพ์สรุป + ใบเสร็จ</a>
        <a href={`/expenses/pp36/export?${qs}`} className={`btn-outline text-sm ${rows.length ? "" : "pointer-events-none opacity-40"}`}><FileSpreadsheet size={14} /> Excel สรุป</a>
      </div>
      <div className="card overflow-x-auto"><table className="tbl text-[13px]">
        <thead><tr><th>EXP / บริษัท</th><th>ผู้ให้บริการ</th><th>ประเทศ</th><th>Invoice</th><th>วันที่จ่าย</th><th className="text-right">ยอดตาม invoice</th><th className="text-right">ยอดที่จ่าย (บาท)</th><th className="text-right">VAT 7%</th><th>ยื่นแล้ว</th></tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.id}>
            <td><Link href={`/expenses/${r.id}`} className="font-mono text-xs text-purple hover:underline">{r.exp_no}</Link><div className="text-[10px] text-ink-soft">{r.companies?.code}</div></td>
            <td className="font-medium">{r.supplier_name}{r.description && <div className="text-xs text-ink-soft font-normal truncate max-w-[220px]">{r.description}</div>}</td>
            <td className="text-xs">{r.pp36_country ?? <span className="text-[#b45309]">⚠ ไม่ระบุ</span>}</td>
            <td className="text-xs">{r.bill_no ?? "—"}<div className="text-[10px] text-ink-soft">{fmtDate(r.bill_date)}</div></td>
            <td className="text-xs whitespace-nowrap">{fmtDate(r.paid_date)}</td>
            <td className="text-right text-xs">{r.pp36_currency ? <>{fmt(Number(r.pp36_fx_amount ?? 0))} {r.pp36_currency}<div className="text-[10px] text-ink-soft">@ {Number(r.pp36_fx_rate ?? 0)}</div></> : "THB"}</td>
            <td className="text-right">{fmt(Number(r.net_before_vat))}</td>
            <td className="text-right font-bold text-teal">{fmt(pp36Vat(Number(r.net_before_vat)))}</td>
            <td className="text-xs whitespace-nowrap">{r.pp36_filed_date ? <span className="text-green">✓ {fmtDate(r.pp36_filed_date)}</span> : "—"}</td>
          </tr>)}
          {!rows.length && <tr><td colSpan={9} className="text-center text-ink-soft py-8">ไม่มีรายการ ภ.พ.36 ที่จ่ายเงินในเดือนนี้</td></tr>}
        </tbody>
        {rows.length > 0 && <tfoot><tr className="font-bold"><td colSpan={6}>รวม {rows.length} รายการ</td><td className="text-right">{fmt(base)}</td><td className="text-right text-teal">{fmt(vat)}</td><td /></tr></tfoot>}
      </table></div>
      {session.isAdmin && rows.length > 0 && (
        <form action={markPp36Filed.bind(null, rows.map((r) => r.id), back)} className="card p-4 flex flex-wrap items-end gap-3 text-sm">
          <div className="font-semibold">บันทึกว่ายื่น ภ.พ.36 งวด {thMonth(f.ym)} แล้ว</div>
          <label className="space-y-1"><span className="block text-xs text-ink-soft">วันที่ยื่น (ว่าง = ยกเลิกสถานะ)</span><DateInput name="filed_date" defaultValue={rows.find((r) => r.pp36_filed_date)?.pp36_filed_date ?? todayBkk()} className="input py-1.5" /></label>
          <button className="btn-outline">บันทึก</button>
        </form>
      )}
      {unpaid.length > 0 && (
        <div className="card p-4 space-y-2">
          <div className="text-sm font-semibold">บิล ภ.พ.36 ที่ยังไม่จ่าย ({unpaid.length}) — จะเข้างวดของเดือนที่จ่ายจริง</div>
          <ul className="text-sm divide-y divide-line">{unpaid.map((r) => <li key={r.id} className="py-1.5 flex flex-wrap gap-x-3"><Link href={`/expenses/${r.id}`} className="font-mono text-xs text-purple">{r.exp_no}</Link><span>{r.supplier_name}</span><span className="text-ink-soft text-xs">บิล {fmtDate(r.bill_date)} · {r.status === "approved" ? "รอจ่าย" : r.status === "pending" ? "รออนุมัติ" : "ร่าง"}</span><span className="ml-auto">{fmt(Number(r.net_before_vat))} · VAT {fmt(pp36Vat(Number(r.net_before_vat)))}</span></li>)}</ul>
        </div>
      )}
    </div>
  );
}
