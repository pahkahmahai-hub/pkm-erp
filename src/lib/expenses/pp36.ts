import type { createClient } from "@/lib/supabase/server";
import { monthBkk } from "@/lib/today";
import type { Expense, Pp36Fields } from "@/lib/expenses/types";
import type { Company } from "@/lib/sales/types";

export type Pp36Row = Expense & Pp36Fields & { companies: Company; expense_files?: { path: string; kind: string }[] };
export type Pp36Filter = { ym: string; co: string };

export function parsePp36(sp: { month?: string | null; co?: string | null }): Pp36Filter {
  return { ym: sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : prevMonth(monthBkk()), co: sp.co ?? "" };
}
/** ค่าเริ่มต้น = เดือนก่อน (เดือนที่ต้องยื่นตอนต้นเดือนนี้) */
export function prevMonth(ym: string) { const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 2, 1)); return d.toISOString().slice(0, 7); }
export const monthEnd = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).toISOString().slice(0, 10);
export const pp36Qs = (f: Pp36Filter) => new URLSearchParams({ month: f.ym, ...(f.co ? { co: f.co } : {}) }).toString();

/** บิล ภ.พ.36 ที่จ่ายเงินในเดือนนั้น (ยื่นตามเดือนที่จ่าย) */
export async function loadPp36(sb: Awaited<ReturnType<typeof createClient>>, f: Pp36Filter, withFiles = false) {
  let q = sb.from("expenses").select(`*, companies(*)${withFiles ? ", expense_files(path, kind)" : ""}`).eq("pp36", true).eq("status", "paid")
    .gte("paid_date", `${f.ym}-01`).lte("paid_date", monthEnd(f.ym)).order("paid_date").order("exp_no");
  if (f.co) q = q.eq("company_id", f.co);
  const { data, error } = await q;
  return { rows: (data ?? []) as unknown as Pp36Row[], error: error?.message ?? null };
}

/** บิล ภ.พ.36 ที่ยังไม่จ่าย — จะไปอยู่ในเดือนที่จ่ายจริง */
export async function loadPp36Unpaid(sb: Awaited<ReturnType<typeof createClient>>, co: string) {
  let q = sb.from("expenses").select("*, companies(*)").eq("pp36", true).in("status", ["draft", "pending", "approved"]).order("bill_date");
  if (co) q = q.eq("company_id", co);
  const { data } = await q;
  return (data ?? []) as unknown as Pp36Row[];
}

export const thMonth = (ym: string) => new Date(ym + "-01T00:00:00").toLocaleDateString("th-TH", { month: "long", year: "numeric" });
/** กำหนดยื่น: กระดาษ 7 / ออนไลน์ 15 ของเดือนถัดไป */
export function pp36Deadline(ym: string) { const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 1)); const n = d.toISOString().slice(0, 7); return { paper: `${n}-07`, online: `${n}-15` }; }
