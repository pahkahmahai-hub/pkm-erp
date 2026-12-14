import type { createClient } from "@/lib/supabase/server";
import { monthBkk } from "@/lib/today";

export type WhtFilter = { ym: string; q: string; allMonths: boolean; form: "" | "pnd3" | "pnd53" | "pnd1"; sort: "cert" | "date"; dir: "asc" | "desc" };

/** อ่านตัวกรองหน้า 50 ทวิ (เดือน / คำค้น / ทุกเดือน / แบบ) จาก query string */
export function parseWhtFilter(sp: { month?: string | null; q?: string | null; all?: string | null; form?: string | null; sort?: string | null; dir?: string | null }): WhtFilter {
  const ym = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : monthBkk();
  const q = (sp.q ?? "").trim();
  const form = (["pnd3", "pnd53", "pnd1"].includes(sp.form ?? "") ? sp.form : "") as WhtFilter["form"];
  const allMonths = sp.all === "1" && !!q;
  const sort = sp.sort === "cert" ? "cert" : "date";   // ค่าเริ่มต้น: เรียงตามวันที่จ่าย
  const dir = sp.dir === "asc" || sp.dir === "desc" ? sp.dir : allMonths ? "desc" : "asc";
  return { ym, q, allMonths, form, sort, dir };
}

export function whtFilterQs(f: WhtFilter, extra: Record<string, string> = {}) {
  const p = new URLSearchParams({ month: f.ym, ...(f.q ? { q: f.q } : {}), ...(f.allMonths ? { all: "1" } : {}), ...(f.form ? { form: f.form } : {}), sort: f.sort, dir: f.dir, ...extra });
  return p.toString();
}

export async function loadWhtCerts(sb: Awaited<ReturnType<typeof createClient>>, f: WhtFilter, select = "*, companies(code)") {
  const from = `${f.ym}-01`;
  const to = new Date(Date.UTC(Number(f.ym.slice(0, 4)), Number(f.ym.slice(5, 7)), 0)).toISOString().slice(0, 10);
  let query = sb.from("wht_certificates").select(select);
  if (!f.allMonths) query = query.gte("pay_date", from).lte("pay_date", to);
  if (f.form === "pnd1") query = query.in("form", ["pnd1", "pnd1a"]);
  else if (f.form) query = query.eq("form", f.form);
  if (f.q) { const k = f.q.replace(/[,()%*\\]/g, " ").trim(); query = query.or(`payee_name.ilike.*${k}*,payee_tax_id.ilike.*${k}*,cert_no.ilike.*${k}*`); }
  const asc = f.dir === "asc";
  query = f.sort === "date" ? query.order("pay_date", { ascending: asc }).order("cert_no", { ascending: asc }) : query.order("cert_no", { ascending: asc });
  const { data } = await query;
  return (data ?? []) as unknown[];
}
