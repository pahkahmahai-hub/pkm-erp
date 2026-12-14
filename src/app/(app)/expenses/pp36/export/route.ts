import * as XLSX from "xlsx";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { pp36Vat } from "@/lib/expenses/types";
import { parsePp36, loadPp36, thMonth } from "@/lib/expenses/pp36";

export const dynamic = "force-dynamic";
const dmy = (d: string | null) => { if (!d) return ""; const [y, m, dd] = d.split("-"); return `${dd}/${m}/${Number(y) + 543}`; };

/** Excel สรุป ภ.พ.36 รายเดือน (ตามวันที่จ่ายเงิน) */
export async function GET(req: Request) {
  await getSession();
  const url = new URL(req.url);
  const f = parsePp36(Object.fromEntries(url.searchParams));
  const sb = await createClient();
  const { rows } = await loadPp36(sb, f);
  const head = ["ลำดับ", "บริษัทผู้นำส่ง", "เลขผู้เสียภาษี (ผู้นำส่ง)", "เลขที่ EXP", "ผู้ให้บริการต่างประเทศ", "ที่อยู่ผู้ให้บริการ", "ประเทศ", "เลขที่ invoice", "วันที่ invoice", "วันที่จ่ายเงิน", "รายละเอียดบริการ", "สกุลเงิน", "ยอดตาม invoice", "อัตราแลกเปลี่ยน", "ยอดที่จ่าย (บาท) = ฐานภาษี", "VAT 7% ที่ต้องนำส่ง", "วันที่ยื่น ภ.พ.36"];
  const aoa: (string | number)[][] = [[`สรุป ภ.พ.36 — จ่ายเงินเดือน ${thMonth(f.ym)}`], [], head,
    ...rows.map((r, i) => [i + 1, r.companies?.name_th ?? "", r.companies?.tax_id ?? "", r.exp_no, r.supplier_name, r.supplier_address ?? "", r.pp36_country ?? "", r.bill_no ?? "", dmy(r.bill_date), dmy(r.paid_date), r.description ?? "",
      r.pp36_currency ?? "THB", r.pp36_currency ? Number(r.pp36_fx_amount ?? 0) : Number(r.net_before_vat), r.pp36_currency ? Number(r.pp36_fx_rate ?? 0) : 1, Number(r.net_before_vat), pp36Vat(Number(r.net_before_vat)), dmy(r.pp36_filed_date ?? null)])];
  aoa.push(["", "", "", "", "รวม", "", "", "", "", "", "", "", "", "", rows.reduce((a, r) => a + Number(r.net_before_vat), 0), rows.reduce((a, r) => a + pp36Vat(Number(r.net_before_vat)), 0), ""]);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [6, 26, 16, 16, 30, 40, 14, 18, 12, 12, 30, 8, 14, 12, 18, 16, 14].map((w) => ({ wch: w }));
  for (let r = 3; r < aoa.length; r++) for (const c of [12, 14, 15]) { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell && typeof cell.v === "number") cell.z = "#,##0.00"; }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "ภ.พ.36");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return new NextResponse(buf, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="PP36_${f.ym}.xlsx"` } });
}
