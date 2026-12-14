import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { PrintButton } from "@/components/sales/PrintButton";
import { pp36Vat } from "@/lib/expenses/types";
import { parsePp36, loadPp36, thMonth, pp36Deadline } from "@/lib/expenses/pp36";
import { fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";
const fmt = (n: number) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const isImg = (p: string) => /\.(jpe?g|png|webp|gif|heic)$/i.test(p);

/** สรุป ภ.พ.36 รายเดือน + แนบรูปใบเสร็จ/invoice (ไฟล์ PDF เป็นลิงก์ อายุ 7 วัน) */
export default async function Pp36Summary({ searchParams }: { searchParams: Promise<{ month?: string; co?: string }> }) {
  await getSession();
  const f = parsePp36(await searchParams);
  const sb = await createClient();
  const { rows } = await loadPp36(sb, f, true);
  const paths = rows.flatMap((r) => (r.expense_files ?? []).map((x) => x.path));
  const signed = new Map<string, string>();
  if (paths.length) { const { data } = await sb.storage.from("expense-files").createSignedUrls(paths, 7 * 86400); for (const s of data ?? []) if (s.path && s.signedUrl) signed.set(s.path, s.signedUrl); }
  const base = rows.reduce((a, r) => a + Number(r.net_before_vat), 0);
  const vat = rows.reduce((a, r) => a + pp36Vat(Number(r.net_before_vat)), 0);
  const cos = [...new Map(rows.map((r) => [r.company_id, r.companies])).values()];
  const dl = pp36Deadline(f.ym);
  return (
    <>
      <title>{`สรุป ภ.พ.36 ${f.ym}`}</title>
      <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet" />
      <style>{`
        @page{size:A4;margin:12mm}
        body{font-family:Sarabun,sans-serif;color:#000;margin:0;background:#eee;font-size:12.5px}
        .page{width:210mm;background:#fff;margin:8mm auto;padding:12mm;box-sizing:border-box}
        @media print{body{background:#fff}.page{margin:0;width:auto;padding:0}.noprint{display:none!important}.brk{break-before:page}}
        h1{font-size:19px;margin:0 0 2px} .sub{color:#444;margin-bottom:10px}
        table{width:100%;border-collapse:collapse} th,td{border:1px solid #999;padding:4px 6px;vertical-align:top} th{background:#f1eef8;font-weight:600;text-align:left}
        .r{text-align:right;white-space:nowrap} tfoot td{font-weight:700}
        .rc{border:1px solid #ccc;border-radius:6px;padding:8px;margin-top:10px;break-inside:avoid} .rc h3{margin:0 0 6px;font-size:13.5px}
        .rc img{max-width:100%;max-height:230mm;display:block;margin:6px auto;border:1px solid #eee}
      `}</style>
      <PrintButton />
      <div className="page">
        <h1>สรุปการนำส่งภาษีมูลค่าเพิ่ม ภ.พ.36 — จ่ายเงินเดือน {thMonth(f.ym)}</h1>
        <div className="sub">{cos.map((c) => `${c.name_th} (เลขผู้เสียภาษี ${c.tax_id ?? "-"})`).join(" · ") || "-"} · กำหนดยื่น {fmtDate(dl.paper)} (กระดาษ) / {fmtDate(dl.online)} (ออนไลน์)</div>
        <table>
          <thead><tr><th>#</th><th>ผู้ให้บริการต่างประเทศ / ประเทศ</th><th>Invoice</th><th>วันที่จ่าย</th><th className="r">ตาม invoice</th><th className="r">จ่าย (บาท)</th><th className="r">VAT 7%</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.id}><td>{i + 1}</td><td><b>{r.supplier_name}</b><br />{r.pp36_country ?? "-"}{r.description ? ` · ${r.description}` : ""}<br /><span style={{ color: "#666", fontSize: 11 }}>{r.exp_no} · {r.companies?.code}</span></td>
            <td>{r.bill_no ?? "-"}<br /><span style={{ fontSize: 11 }}>{fmtDate(r.bill_date)}</span></td><td>{fmtDate(r.paid_date)}</td>
            <td className="r">{r.pp36_currency ? `${fmt(Number(r.pp36_fx_amount ?? 0))} ${r.pp36_currency}` : "THB"}{r.pp36_currency && <><br /><span style={{ fontSize: 11 }}>@ {Number(r.pp36_fx_rate ?? 0)}</span></>}</td>
            <td className="r">{fmt(Number(r.net_before_vat))}</td><td className="r">{fmt(pp36Vat(Number(r.net_before_vat)))}</td></tr>)}</tbody>
          <tfoot><tr><td colSpan={5}>รวม {rows.length} รายการ</td><td className="r">{fmt(base)}</td><td className="r">{fmt(vat)}</td></tr></tfoot>
        </table>
        {rows.some((r) => (r.expense_files ?? []).length) && <h2 className="brk" style={{ fontSize: 16, margin: "14px 0 0" }}>เอกสารแนบ (invoice / ใบเสร็จ / สลิป)</h2>}
        {rows.filter((r) => (r.expense_files ?? []).length).map((r) => (
          <div key={r.id} className="rc"><h3>{r.exp_no} · {r.supplier_name} · จ่าย {fmtDate(r.paid_date)} · {fmt(Number(r.net_before_vat))} บาท</h3>
            {(r.expense_files ?? []).map((x) => { const u = signed.get(x.path); if (!u) return null;
              // eslint-disable-next-line @next/next/no-img-element
              return isImg(x.path) ? <img key={x.path} src={u} alt="" /> : <div key={x.path}>📄 <a href={u}>{x.path.split("/").pop()}</a> <span style={{ color: "#666", fontSize: 11 }}>(ไฟล์ PDF — เปิดลิงก์เพื่อพิมพ์แยก ลิงก์ใช้ได้ 7 วัน)</span></div>; })}
          </div>))}
      </div>
    </>
  );
}
