import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { getSession } from "@/lib/session";
import { deleteWhtCert } from "../actions";
import { WhtDelete } from "@/components/expenses/WhtDelete";
import { fmtDate } from "@/lib/format";
import { whtMissing, type WhtCertificate } from "@/lib/expenses/types";

import { monthBkk } from "@/lib/today";

export const dynamic = "force-dynamic";
const fmt = (n: number) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2 });

export default async function WhtList({ searchParams }: { searchParams: Promise<{ month?: string; created?: string; updated?: string; error?: string }> }) {
  const { month, created, updated, error } = await searchParams;
  const session = await getSession();
  const ym = month ?? monthBkk();
  const from = `${ym}-01`; const to = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).toISOString().slice(0, 10);
  const supabase = await createClient();
  const { data } = await supabase.from("wht_certificates").select("*, companies(code)").gte("pay_date", from).lte("pay_date", to).order("cert_no");
  type Row = WhtCertificate & { companies: { code: string } };
  const rows = (data ?? []) as Row[];
  const by = (f: "pnd3" | "pnd53") => rows.filter((r) => r.form === f);
  const sum = (l: Row[]) => l.reduce((a, r) => a + Number(r.wht_amount), 0);
  return (
    <div className="space-y-6">
      <Header title="หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)" sub="สรุปรายเดือนสำหรับยื่น ภ.ง.ด.3 (บุคคล) และ ภ.ง.ด.53 (นิติบุคคล) ภายในวันที่ 7 ของเดือนถัดไป"
        action={<div className="flex items-center gap-2"><form><input type="month" name="month" defaultValue={ym} className="input" /><button className="btn-ghost ml-2">ดู</button></form><Link href="/expenses/wht/new" className="btn-primary"><Plus size={16} /> ออกหนังสือรับรอง</Link></div>} />
      {error && <div className="rounded-xl bg-red/10 text-red text-sm px-4 py-3">{error}</div>}
      {updated && <div className="rounded-xl bg-green/10 text-green text-sm px-4 py-3">บันทึกการแก้ไขแล้ว — <a href={`/print/wht/${updated}`} target="_blank" className="underline font-semibold">พิมพ์ใบใหม่</a></div>}
      {created && <div className="rounded-xl bg-green/10 text-green text-sm px-4 py-3">ออกหนังสือรับรองแล้ว — <a href={`/print/wht/${created}`} target="_blank" className="underline font-semibold">พิมพ์</a></div>}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="card p-5"><div className="text-xs text-ink-soft font-semibold">ภ.ง.ด.3 — บุคคลธรรมดา</div><div className="font-display text-2xl font-bold">฿{fmt(sum(by("pnd3")))}</div><div className="text-xs text-ink-soft">{by("pnd3").length} ฉบับ</div></div>
        <div className="card p-5"><div className="text-xs text-ink-soft font-semibold">ภ.ง.ด.53 — นิติบุคคล</div><div className="font-display text-2xl font-bold">฿{fmt(sum(by("pnd53")))}</div><div className="text-xs text-ink-soft">{by("pnd53").length} ฉบับ</div></div>
      </div>
      <div className="card overflow-x-auto"><table className="tbl">
        <thead><tr><th>เลขที่</th><th>แบบ</th><th>วันที่จ่าย</th><th>ผู้ถูกหัก</th><th>เลขผู้เสียภาษี</th><th>ประเภทเงินได้</th><th className="text-right">ฐานเงินได้</th><th className="text-right">%</th><th className="text-right">ภาษีที่หัก</th><th></th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td className="font-mono text-xs">{r.cert_no}<div className="text-[10px] text-ink-soft">{r.companies.code}</div></td><td className="text-xs">{r.form === "pnd53" ? "ภ.ง.ด.53" : r.form === "pnd1" ? "ภ.ง.ด.1 (เงินเดือน)" : r.form === "pnd1a" ? "ภ.ง.ด.1ก (ทั้งปี)" : "ภ.ง.ด.3"}</td><td>{fmtDate(r.pay_date)}</td><td className="font-medium">{r.payee_name}</td><td className="font-mono text-xs">{r.payee_tax_id ?? "—"}{(() => { const m = r.form === "pnd1" || r.form === "pnd1a" ? [] : whtMissing({ name: r.payee_name, tax_id: r.payee_tax_id, address: r.payee_address }); return m.length > 0 && <Link href={r.expense_id ? `/expenses/${r.expense_id}/edit` : `/print/wht/${r.id}`} title={`ขาด: ${m.join(", ")}`} className="block mt-0.5 font-sans text-[10px] font-semibold text-[#b45309] bg-yellow/25 rounded px-1 whitespace-nowrap w-fit">⚠ ขาด{m.join(", ").replace("เลขผู้เสียภาษีไม่ครบ 13 หลัก", "เลข 13 หลัก")}</Link>; })()}</td><td className="text-xs">{r.income_type}</td><td className="text-right">{fmt(r.income_amount)}</td><td className="text-right">{Number(r.wht_pct)}</td><td className="text-right font-bold">{fmt(r.wht_amount)}</td><td className="whitespace-nowrap"><div className="flex items-center gap-2"><a href={`/print/wht/${r.id}`} target="_blank" className="text-xs text-purple underline">พิมพ์</a>{r.expense_id && <Link href={`/expenses/${r.expense_id}`} className="text-xs text-ink-soft">บิล</Link>}
            {session.isAdmin && r.form !== "pnd1" && r.form !== "pnd1a" && <Link href={`/expenses/wht/${r.id}/edit`} className="text-xs text-purple font-semibold">✎ แก้ไข</Link>}
            {session.isAdmin && <WhtDelete action={deleteWhtCert.bind(null, r.id)} label={`ลบ ${r.cert_no}`} warning={`ลบหนังสือรับรอง ${r.cert_no} (${r.payee_name} · ภาษี ${fmt(r.wht_amount)} บาท) — ลบแล้วกู้คืนไม่ได้ และเลขที่นี้จะไม่ถูกนำกลับมาใช้ซ้ำ${r.expense_id ? " · บิลที่ผูกไว้จะกลับเป็น “ยังไม่ออกหนังสือรับรอง”" : ""}`} />}</div></td></tr>)}
          {!rows.length && <tr><td colSpan={10} className="text-center text-ink-soft py-8">ไม่มีการหัก ณ ที่จ่ายในเดือนนี้</td></tr>}</tbody></table></div>
    </div>
  );
}
