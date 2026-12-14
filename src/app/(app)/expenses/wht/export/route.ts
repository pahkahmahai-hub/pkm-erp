import * as XLSX from "xlsx";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import type { WhtCertificate } from "@/lib/expenses/types";
import { parseWhtFilter, loadWhtCerts } from "@/lib/expenses/whtQuery";

export const dynamic = "force-dynamic";

const COND = ["", "หัก ณ ที่จ่าย", "ออกให้ตลอดไป", "ออกให้ครั้งเดียว", "อื่นๆ"];
const dmy = (d: string) => { const [y, m, dd] = d.split("-"); return `${dd}/${m}/${Number(y) + 543}`; };

/** Excel สรุปรายการหัก ณ ที่จ่าย สำหรับคีย์ใบแนบ ภ.ง.ด.3 / ภ.ง.ด.53 — แยกชีตตามแบบ */
export async function GET(req: Request) {
  const url = new URL(req.url);
  await getSession();
  const sb = await createClient();
  const f = parseWhtFilter(Object.fromEntries(url.searchParams));
  const rows = ((await loadWhtCerts(sb, f, "*, companies(code)")) as (WhtCertificate & { companies: { code: string } })[]).sort((a, b) => a.cert_no.localeCompare(b.cert_no));
  const head = ["ลำดับ", "เลขที่หนังสือรับรอง", "บริษัทผู้หัก", "เลขประจำตัวผู้เสียภาษี (ผู้ถูกหัก)", "สาขา", "ชื่อผู้ถูกหัก", "ที่อยู่", "วันที่จ่าย", "ประเภทเงินได้", "อัตราภาษี (%)", "จำนวนเงินที่จ่าย", "ภาษีที่หัก", "เงื่อนไข", "หมายเหตุ"];
  const sheet = (list: typeof rows) => {
    const aoa: (string | number)[][] = [head, ...list.map((r, i) => [i + 1, r.cert_no, r.companies?.code ?? "", r.payee_tax_id ?? "", r.payee_branch ?? "", r.payee_name, r.payee_address ?? "", dmy(r.pay_date), r.income_type ?? "", Number(r.wht_pct), Number(r.income_amount), Number(r.wht_amount), COND[r.payer_condition ?? 1] ?? "", r.note ?? ""])];
    aoa.push(["", "", "", "", "", "รวม", "", "", "", "", list.reduce((s, r) => s + Number(r.income_amount), 0), list.reduce((s, r) => s + Number(r.wht_amount), 0), "", ""]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [6, 16, 8, 18, 8, 30, 50, 12, 26, 8, 14, 12, 14, 20].map((w) => ({ wch: w }));
    for (let r = 1; r < aoa.length; r++) for (const c of [10, 11]) { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell) cell.z = "#,##0.00"; }
    return ws;
  };
  const wb = XLSX.utils.book_new();
  const groups: [string, typeof rows][] = [["ภ.ง.ด.3", rows.filter((r) => r.form === "pnd3")], ["ภ.ง.ด.53", rows.filter((r) => r.form === "pnd53")], ["ภ.ง.ด.1", rows.filter((r) => r.form === "pnd1" || r.form === "pnd1a")]];
  for (const [name, list] of groups) if (list.length) XLSX.utils.book_append_sheet(wb, sheet(list), name);
  const summary = [["สรุปหัก ณ ที่จ่าย", f.allMonths ? "ทุกเดือน" : f.ym], ...(f.q ? [["คำค้น", f.q]] : []), [], ["แบบ", "จำนวนฉบับ", "เงินที่จ่าย", "ภาษีที่หัก"],
    ...groups.map(([n, l]) => [n, l.length, l.reduce((s, r) => s + Number(r.income_amount), 0), l.reduce((s, r) => s + Number(r.wht_amount), 0)])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "สรุป");
  wb.SheetNames.unshift(wb.SheetNames.pop()!);
  if (!rows.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head]), "ไม่มีรายการ");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  const fname = `WHT_${f.allMonths ? "all" : f.ym}${f.form ? "_" + f.form : ""}.xlsx`;
  return new NextResponse(buf, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${fname}"` } });
}
