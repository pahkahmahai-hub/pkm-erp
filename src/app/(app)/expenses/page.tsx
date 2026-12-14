import Link from "next/link";
import { Plus, Search, X, SlidersHorizontal, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { Header, Stat } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { STATUS_TH, STATUS_BADGE, whtMissing, type Expense, type ExpenseStatus } from "@/lib/expenses/types";

import { monthBkk } from "@/lib/today";

export const dynamic = "force-dynamic";
const fmt = (n: number) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2 });
const TABS: { key: string; label: string }[] = [{ key: "", label: "ทั้งหมด" }, { key: "pending", label: "รออนุมัติ" }, { key: "approved", label: "รอจ่าย" }, { key: "paid", label: "จ่ายแล้ว" }, { key: "rejected", label: "ไม่อนุมัติ" }, { key: "draft", label: "ร่าง" }, { key: "wht_missing", label: "⚠ หัก ณ ที่จ่ายข้อมูลไม่ครบ" }];

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; month?: string; deleted?: string; fm?: string; df?: string; dt?: string; co?: string; cat?: string; wht?: string; round?: string; sort?: string; dir?: string }> }) {
  const sp = await searchParams;
  const { status = "", q = "", month, deleted } = sp;
  // ตัวกรองเพิ่มเติม: fm = เดือนบิล · df/dt = ช่วงวันที่บิล · co = บริษัท · cat = หมวด · wht = yes/no · round = รอบจ่าย
  const F = { fm: sp.fm ?? "", df: sp.df ?? "", dt: sp.dt ?? "", co: sp.co ?? "", cat: sp.cat ?? "", wht: sp.wht ?? "", round: sp.round ?? "" };
  // เรียง: paid = วันที่จ่าย (ค่าเริ่มต้น — บิลที่ยังไม่จ่ายอยู่บนสุด) · bill = วันที่บิล
  const sort = sp.sort === "bill" ? "bill" : "paid"; const dir = sp.dir === "asc" ? "asc" : "desc";
  const filtering = Object.values(F).some(Boolean) || !!q;
  const qs = (over: Record<string, string>) => { const p = new URLSearchParams(Object.entries({ status, q, ...F, sort: sort === "paid" ? "" : sort, dir: dir === "desc" ? "" : dir, ...over }).filter(([, v]) => v)); const t = p.toString(); return t ? `/expenses?${t}` : "/expenses"; };
  const monthEnd = (m: string) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const session = await getSession();
  const supabase = await createClient();
  const ym = month ?? monthBkk();
  const from = `${ym}-01`; const to = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).toISOString().slice(0, 10);
  let query = supabase.from("expenses").select("*, expense_categories(name), companies(code)").limit(200);
  query = sort === "paid"
    ? query.order("paid_date", { ascending: dir === "asc", nullsFirst: true }).order("bill_date", { ascending: dir === "asc" }).order("created_at", { ascending: dir === "asc" })
    : query.order("bill_date", { ascending: dir === "asc" }).order("created_at", { ascending: dir === "asc" });
  if (status === "wht_missing") query = query.gt("wht_amount", 0).neq("status", "cancelled").neq("status", "rejected");
  else if (status) query = query.eq("status", status);
  if (F.df || F.dt) { if (F.df) query = query.gte("bill_date", F.df); if (F.dt) query = query.lte("bill_date", F.dt); }
  else if (/^\d{4}-\d{2}$/.test(F.fm)) query = query.gte("bill_date", `${F.fm}-01`).lte("bill_date", monthEnd(F.fm));
  if (F.co) query = query.eq("company_id", F.co);
  if (F.cat) query = query.eq("category_id", F.cat);
  if (F.wht === "yes") query = query.gt("wht_amount", 0); else if (F.wht === "no") query = query.or("wht_amount.is.null,wht_amount.eq.0");
  if (F.round) query = query.eq("pay_round", F.round);
  if (q) query = query.or(`supplier_name.ilike.%${q}%,bill_no.ilike.%${q}%,exp_no.ilike.%${q}%,description.ilike.%${q}%`);
  const [{ data: rows }, { data: sum }, { data: cos }, { data: cats }] = await Promise.all([query, supabase.rpc("expense_summary", { p_from: from, p_to: to }),
    supabase.from("companies").select("id, code, name_th").order("code"), supabase.from("expense_categories").select("id, name").order("sort_order")]);
  // รอบจ่าย (วันที่ 1 และ 15) ย้อนหลัง 6 เดือน + ล่วงหน้า 2 เดือน
  const rounds: string[] = []; { const [y0, m0] = monthBkk().split("-").map(Number); for (let k = 2; k >= -6; k--) { const d = new Date(Date.UTC(y0, m0 - 1 + k, 1)); const ym2 = d.toISOString().slice(0, 7); rounds.push(`${ym2}-15`, `${ym2}-01`); } }
  type Row = Expense & { expense_categories: { name: string } | null; companies: { code: string } | null };
  const missOf = (r: Row) => (Number(r.wht_amount) > 0 ? whtMissing({ name: r.supplier_name, tax_id: r.supplier_tax_id, address: r.supplier_address }) : []);
  const list = ((rows ?? []) as Row[]).filter((r) => status !== "wht_missing" || missOf(r).length > 0);

  const sortTh = (key: "paid" | "bill", label: string) => {
    const on = sort === key; const next = on && dir === "desc" ? "asc" : "desc";
    return <Link href={qs({ sort: key === "paid" ? "" : key, dir: next === "desc" ? "" : next })} className={`inline-flex items-center gap-1 hover:text-purple ${on ? "text-purple" : ""}`} title="กดเพื่อเรียง">{label}{on ? (dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} className="opacity-40" />}</Link>;
  };
  return (
    <div className="space-y-6">
      <Header title="ค่าใช้จ่าย / เจ้าหนี้" sub={session.isAdmin ? "บิลซัพพลายเออร์ทั้งบริษัท · อนุมัติ · รอบจ่าย 1 และ 15" : "บิลที่คุณบันทึก — ผู้บริหารเป็นผู้อนุมัติและจ่าย"}
        action={<div className="flex gap-2"><Link href="/expenses/quick" className="btn-outline">📷 บันทึกด่วน</Link><Link href="/expenses/new" className="btn-primary"><Plus size={16} /> บันทึกบิลใหม่</Link></div>} />
      {deleted && <div className="rounded-xl bg-green/10 text-green text-sm px-4 py-3">ลบรายการค่าใช้จ่ายแล้ว</div>}
      {sum && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Stat label={`รออนุมัติ ${sum.pending_count} ใบ`} value={`฿${fmt(sum.pending_amount)}`} tone="yellow" href="/expenses?status=pending" />
          <Stat label={`รอจ่าย ${sum.approved_count} ใบ`} value={`฿${fmt(sum.approved_amount)}`} tone="teal" href="/expenses/payables" />
          <Stat label={`จ่ายแล้ว ${ym}`} value={`฿${fmt(sum.paid_amount)}`} tone="purple" />
          <Stat label={`VAT ซื้อ ${ym}`} value={`฿${fmt(sum.vat_in)}`} tone="coral" />
          <Stat label={`หัก ณ ที่จ่าย ${ym}`} value={`฿${fmt(sum.wht_total)}`} tone="coral" href="/expenses/wht" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => <Link key={t.key} href={qs({ status: t.key })} className={`px-3 py-1.5 rounded-full text-sm ${status === t.key ? "bg-purple text-white" : "bg-white border border-line hover:bg-cream"}`}>{t.label}</Link>)}
      </div>
      <form className="card p-4 space-y-3">
        <input type="hidden" name="status" value={status} />{sort !== "paid" && <input type="hidden" name="sort" value={sort} />}{dir !== "desc" && <input type="hidden" name="dir" value={dir} />}
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 flex-1 min-w-[240px]"><span className="block text-xs font-semibold text-ink-soft">ค้นหา</span>
            <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" /><input name="q" defaultValue={q} placeholder="ซัพพลายเออร์ / เลขบิล / เลข EXP / รายละเอียด" className="input pl-9 w-full" /></div></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">เดือนที่บิล</span><input type="month" name="fm" defaultValue={F.fm} className="input" /></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">หรือ วันที่บิล จาก</span><input type="date" name="df" defaultValue={F.df} className="input" /></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">ถึง</span><input type="date" name="dt" defaultValue={F.dt} className="input" /></label>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">บริษัท</span><select name="co" defaultValue={F.co} className="input"><option value="">ทุกบริษัท</option>{(cos ?? []).map((c) => <option key={c.id as string} value={c.id as string}>{c.code as string} · {c.name_th as string}</option>)}</select></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">หมวด</span><select name="cat" defaultValue={F.cat} className="input max-w-[240px]"><option value="">ทุกหมวด</option>{(cats ?? []).map((c) => <option key={c.id as string} value={c.id as string}>{c.name as string}</option>)}</select></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">หัก ณ ที่จ่าย</span><select name="wht" defaultValue={F.wht} className="input"><option value="">ทั้งหมด</option><option value="yes">มีหัก ณ ที่จ่าย</option><option value="no">ไม่มีหัก</option></select></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-ink-soft">รอบจ่าย</span><select name="round" defaultValue={F.round} className="input"><option value="">ทุกรอบ</option>{rounds.map((r) => <option key={r} value={r}>{fmtDate(r)}</option>)}</select></label>
          <div className="flex gap-2 ml-auto">
            <button className="btn-primary px-6"><SlidersHorizontal size={16} /> กรองข้อมูล</button>
            {filtering && <Link href={status ? `/expenses?status=${status}` : "/expenses"} className="btn-outline"><X size={14} /> ล้าง</Link>}
          </div>
        </div>
      </form>
      {filtering && <div className="text-sm text-ink-soft">พบ <b className="text-ink">{list.length}</b> รายการ{list.length >= 200 ? " (แสดง 200 รายการแรก — กรองให้แคบลงเพื่อดูครบ)" : ""} · ยอดบิลรวม <b className="text-ink">฿{fmt(list.reduce((a, r) => a + Number(r.grand_total), 0))}</b> · หัก ณ ที่จ่าย <b className="text-ink">฿{fmt(list.reduce((a, r) => a + Number(r.wht_amount || 0), 0))}</b> · จ่ายจริง <b className="text-ink">฿{fmt(list.reduce((a, r) => a + Number(r.net_pay), 0))}</b></div>}
      <div className="card overflow-x-auto lg:overflow-x-visible">
        <table className="tbl text-[13px]">
          <thead><tr><th>{sortTh("bill", "เลขที่ / วันที่บิล")}</th><th>ซัพพลายเออร์</th><th>หมวด</th><th className="text-right">ยอดบิล</th><th className="text-right">หัก ณ<br />ที่จ่าย</th><th className="text-right">จ่ายจริง</th><th>รอบจ่าย</th><th>{sortTh("paid", "วันที่จ่าย")}</th><th>สถานะ</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/expenses/${r.id}`} className="font-mono text-xs text-purple hover:underline">{r.exp_no}</Link><div className="text-[11px] whitespace-nowrap">{fmtDate(r.bill_date)}</div><div className="text-[10px] text-ink-soft">{r.companies?.code}{r.bill_no ? ` · บิล ${r.bill_no}` : ""}</div></td>
                <td><div className="font-medium">{r.supplier_name}{(r as { pp36?: boolean }).pp36 && <span className="ml-1 align-middle text-[10px] font-semibold text-teal bg-teal/10 rounded px-1">ภ.พ.36</span>}</div>{r.description && <div className="text-xs text-ink-soft truncate max-w-[220px]">{r.description}</div>}</td>
                <td className="text-xs max-w-[130px]">{r.expense_categories?.name ?? "—"}</td>
                <td className="text-right">{fmt(r.grand_total)}</td>
                <td className="text-right text-red">{Number(r.wht_amount) ? (Number(r.wht_payer ?? 1) === 1 ? `−${fmt(r.wht_amount)}` : <span className="text-[#7a4a00]">{fmt(r.wht_amount)}<span className="block text-[10px]">บริษัทออกให้</span></span>) : "—"}{missOf(r).length > 0 && <Link href={`/expenses/${r.id}/edit`} title={`ขาด: ${missOf(r).join(", ")}`} className="block mt-0.5 text-[10px] font-semibold text-[#b45309] bg-yellow/25 rounded px-1 whitespace-nowrap">⚠ ข้อมูลไม่ครบ</Link>}</td>
                <td className="text-right font-semibold">{fmt(r.net_pay)}</td>
                <td className="text-xs whitespace-nowrap">{r.pay_round ? fmtDate(r.pay_round) : "—"}</td>
                <td className="text-xs whitespace-nowrap">{r.paid_date ? <span className="text-green font-medium">{fmtDate(r.paid_date)}</span> : "—"}</td>
                <td><span className={STATUS_BADGE[r.status as ExpenseStatus]}>{STATUS_TH[r.status as ExpenseStatus]}</span></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={9} className="text-center text-ink-soft py-10">{status === "wht_missing" ? "ข้อมูลหัก ณ ที่จ่ายครบทุกบิลแล้ว 👍" : filtering ? "ไม่พบรายการตามตัวกรอง" : "ยังไม่มีรายการ — กด “บันทึกบิลใหม่” แล้วถ่ายรูปบิลได้เลย"}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
