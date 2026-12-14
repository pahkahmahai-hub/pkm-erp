"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession, requireAdmin } from "@/lib/session";

const nul = (v: FormDataEntryValue | null) => { const s = (v ?? "").toString().trim(); return s === "" ? null : s; };
const num = (v: FormDataEntryValue | null) => { const s = nul(v); return s === null ? 0 : Number(s); };

function commonArgs(formData: FormData) {
  return {
    p_supplier: nul(formData.get("supplier_id")),
    p_supplier_name: String(formData.get("supplier_name") ?? "").trim(),
    p_supplier_tax_id: nul(formData.get("supplier_tax_id")),
    p_supplier_address: nul(formData.get("supplier_address")),
    p_supplier_branch: nul(formData.get("supplier_branch")),
    p_supplier_is_company: formData.get("supplier_type") === "company",
    p_category: nul(formData.get("category_id")),
    p_bill_no: nul(formData.get("bill_no")),
    p_bill_date: nul(formData.get("bill_date")),
    p_due_date: nul(formData.get("due_date")),
    p_description: nul(formData.get("description")),
    p_vat_mode: nul(formData.get("vat_mode")) ?? "none",
    p_discount: num(formData.get("discount_amount")),
    p_wht_pct: num(formData.get("wht_pct")),
    p_pay_round: nul(formData.get("pay_round")),
    p_note: nul(formData.get("note")),
    p_items: JSON.parse(String(formData.get("items") ?? "[]")),
  };
}

/** ส่วนลดรายบรรทัด (0044) — ส่งต่อหลังสร้าง/แก้บิล */
async function applyLineDiscounts(supabase: Awaited<ReturnType<typeof createClient>>, id: string, formData: FormData): Promise<string | null> {
  const items = JSON.parse(String(formData.get("items") ?? "[]")) as { discount?: number }[];
  const d = items.map((i) => Number(i.discount) || 0);
  if (d.some((x) => x > 0)) {
    const { error } = await supabase.rpc("set_expense_item_discounts", { p_id: id, p_discounts: d });
    if (error) return `บันทึกส่วนลดรายบรรทัดไม่ได้: ${error.message}`;
  }
  // มัดจำ (0045) — ส่งเมื่อมีช่องนี้ในฟอร์ม
  if (formData.has("deposit_amount")) {
    const amt = Number(formData.get("deposit_amount")) || 0; const note = nul(formData.get("deposit_note"));
    if (amt > 0 || note || formData.get("deposit_had") === "1") {
      const { error } = await supabase.rpc("set_expense_deposit", { p_id: id, p_amount: amt, p_note: note });
      if (error) return `บันทึกมัดจำไม่ได้: ${error.message}`;
    }
  }
  // ผู้รับภาระภาษี (0049)
  if (formData.has("wht_payer") && (formData.get("wht_payer") !== "1" || formData.get("wht_payer_had") === "1")) {
    const { error } = await supabase.rpc("set_expense_wht_payer", { p_id: id, p_payer: Number(formData.get("wht_payer")) || 1 });
    if (error) return `บันทึกผู้ออกภาษีไม่ได้: ${error.message}`;
  }
  // ภ.พ.36 (0085) — ค่าบริการผู้ประกอบการต่างประเทศ
  if (formData.get("pp36_present") === "1") {
    const on = formData.get("pp36") === "1";
    if (on || formData.get("pp36_had") === "1") {
      const { error } = await supabase.rpc("set_expense_pp36", { p_id: id, p_on: on, p_country: nul(formData.get("pp36_country")), p_currency: nul(formData.get("pp36_currency")),
        p_fx_amount: nul(formData.get("pp36_fx_amount")) ? Number(formData.get("pp36_fx_amount")) : null, p_fx_rate: nul(formData.get("pp36_fx_rate")) ? Number(formData.get("pp36_fx_rate")) : null });
      if (error) return error.message.includes("set_expense_pp36") ? "ยังไม่ได้รัน SQL 0085 (ภ.พ.36)" : `บันทึก ภ.พ.36 ไม่ได้: ${error.message}`;
    }
  }
  // จ่ายมัดจำรอบแรก (0046) — แยกยอดคงเหลือไปบิลใหม่
  const split = Number(formData.get("split_deposit")) || 0;
  if (split > 0) {
    const { error } = await supabase.rpc("split_expense_deposit", { p_id: id, p_deposit: split, p_due: nul(formData.get("split_due")), p_round: nul(formData.get("split_round")) });
    if (error) return `แยกมัดจำไม่ได้: ${error.message}`;
    revalidatePath("/expenses/payables");
  }
  return null;
}

export async function createExpense(formData: FormData) {
  await getSession();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_expense", {
    p_company: formData.get("company_id"),
    ...commonArgs(formData),
    p_files: JSON.parse(String(formData.get("files") ?? "[]")),
    p_ai: formData.get("ai_json") ? JSON.parse(String(formData.get("ai_json"))) : null,
    p_submit: formData.get("submit_mode") !== "draft",
  });
  if (error) redirect(`/expenses/new?error=${encodeURIComponent(error.message)}`);
  const dErr = await applyLineDiscounts(supabase, data.id, formData);
  revalidatePath("/expenses");
  redirect(`/expenses/${data.id}?created=1${dErr ? `&error=${encodeURIComponent(dErr)}` : ""}`);
}

export async function updateExpense(id: string, formData: FormData) {
  await getSession();
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_expense", { p_id: id, ...commonArgs(formData) });
  if (error) redirect(`/expenses/${id}/edit?error=${encodeURIComponent(error.message)}`);
  const dErr = await applyLineDiscounts(supabase, id, formData);
  if (dErr) redirect(`/expenses/${id}/edit?error=${encodeURIComponent(dErr)}`);
  revalidatePath(`/expenses/${id}`);
  redirect(`/expenses/${id}?saved=1`);
}

export async function reviewExpense(id: string, decision: "approved" | "rejected", formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_expense", { p_id: id, p_decision: decision, p_note: nul(formData.get("note")), p_pay_round: nul(formData.get("pay_round")) });
  if (error) redirect(`/expenses/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/expenses");
  redirect(`/expenses/${id}?reviewed=1`);
}

export async function payExpense(id: string, formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("pay_expense", { p_id: id, p_paid_date: nul(formData.get("paid_date")), p_method: nul(formData.get("paid_method")), p_ref: nul(formData.get("paid_ref")), p_issue_wht: formData.get("wht_box") === "1" ? formData.get("issue_wht") === "on" : true });
  if (error) redirect(`/expenses/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/expenses");
  const back = nul(formData.get("back"));
  redirect(back ?? `/expenses/${id}?paid=1`);
}

export async function cancelExpense(id: string, formData: FormData) {
  await getSession();
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_expense", { p_id: id, p_reason: nul(formData.get("reason")) });
  if (error) redirect(`/expenses/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/expenses");
  redirect(`/expenses/${id}?cancelled=1`);
}

/** ลบค่าใช้จ่ายถาวร (0040) */
export async function deleteExpense(id: string) {
  await getSession();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_expense", { p_id: id });
  if (error) redirect(`/expenses/${id}?error=${encodeURIComponent(error.message)}`);
  const paths = ((data ?? []) as unknown[]).map((x) => (typeof x === "string" ? x : (x as { delete_expense?: string }).delete_expense)).filter(Boolean) as string[];
  if (paths.length) await supabase.storage.from("expense-files").remove(paths);
  revalidatePath("/expenses");
  redirect("/expenses?deleted=1");
}

export async function saveCategory(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = nul(formData.get("id"));
  const row = { code: String(formData.get("code")).trim(), name: String(formData.get("name")).trim(), wht_pct: num(formData.get("wht_pct")), wht_income_type: nul(formData.get("wht_income_type")), sort_order: num(formData.get("sort_order")) || 100, is_active: formData.get("is_active") !== "off" };
  const { error } = id ? await supabase.from("expense_categories").update(row).eq("id", id) : await supabase.from("expense_categories").insert(row);
  if (error) redirect(`/expenses/categories?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/expenses/categories");
  redirect("/expenses/categories?saved=1");
}

/** Signed URLs for private bill images (1 hour). */
export async function signExpenseFiles(paths: string[]) {
  await getSession();
  const supabase = await createClient();
  if (!paths.length) return [];
  const { data } = await supabase.storage.from("expense-files").createSignedUrls(paths, 3600);
  return (data ?? []).map((d) => d.signedUrl ?? "");
}

// ---------- withholding tax certificates (standalone) ----------
export async function createWhtCert(formData: FormData) {
  await getSession();
  const supabase = await createClient();
  const amount = num(formData.get("income_amount")); const pct = num(formData.get("wht_pct"));
  const { data, error } = await supabase.rpc("create_wht_cert", {
    p_company: formData.get("company_id"), p_form: formData.get("form"),
    p_payee_name: String(formData.get("payee_name") ?? "").trim(), p_payee_tax_id: nul(formData.get("payee_tax_id")), p_payee_address: nul(formData.get("payee_address")), p_payee_branch: nul(formData.get("payee_branch")),
    p_pay_date: nul(formData.get("pay_date")), p_income_row: Math.round(num(formData.get("income_row"))) || 5, p_income_type: nul(formData.get("income_type")),
    p_income_amount: amount, p_wht_pct: pct, p_wht_amount: nul(formData.get("wht_amount")) ? num(formData.get("wht_amount")) : null,
    p_payer_condition: Math.round(num(formData.get("payer_condition"))) || 1, p_note: nul(formData.get("note")), p_expense: nul(formData.get("expense_id")),
  });
  if (error) redirect(`/expenses/wht/new?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/expenses/wht");
  redirect(`/expenses/wht?created=${data.id}`);
}

/** แก้ไขหนังสือรับรองที่ออกแล้ว (0075) — เลขที่เดิม */
export async function updateWhtCert(id: string, formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const amount = num(formData.get("income_amount")); const pct = num(formData.get("wht_pct"));
  const { error } = await supabase.rpc("update_wht_cert", {
    p_id: id, p_form: formData.get("form"),
    p_payee_name: String(formData.get("payee_name") ?? "").trim(), p_payee_tax_id: nul(formData.get("payee_tax_id")), p_payee_address: nul(formData.get("payee_address")), p_payee_branch: nul(formData.get("payee_branch")),
    p_pay_date: nul(formData.get("pay_date")), p_income_row: Math.round(num(formData.get("income_row"))) || 5, p_income_type: nul(formData.get("income_type")),
    p_income_amount: amount, p_wht_pct: pct, p_wht_amount: nul(formData.get("wht_amount")) ? num(formData.get("wht_amount")) : null,
    p_payer_condition: Math.round(num(formData.get("payer_condition"))) || 1, p_note: nul(formData.get("note")),
  });
  if (error) redirect(`/expenses/wht/${id}/edit?error=${encodeURIComponent(error.message.includes("update_wht_cert") ? "ยังไม่ได้รัน SQL 0075" : error.message)}`);
  revalidatePath("/expenses/wht");
  redirect(`/expenses/wht?updated=${id}`);
}

export async function deleteWhtCert(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_wht_cert", { p_id: id });
  if (error) redirect(`/expenses/wht?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/expenses/wht");
  redirect("/expenses/wht");
}

// ---------------- บันทึกด่วน + จ่ายพร้อมสลิป (0041) ----------------
export interface QuickExpenseInput {
  company_id: string; supplier_id: string | null; supplier_name: string; category_id: string | null; description: string | null;
  amount: number; vat_mode: "inclusive" | "exclusive" | "none"; wht_pct: number; bill_no: string | null; bill_date: string;
  files: { path: string; kind: string }[]; pay_now: boolean; paid_date: string | null; paid_method: string; paid_ref: string | null;
}

/** บันทึกค่าใช้จ่ายจากมือถือ: ผู้บริหาร + "จ่ายแล้ว" → สร้าง → อนุมัติ → จ่าย ในครั้งเดียว · ไม่งั้นส่งรออนุมัติ */
export async function quickExpense(input: QuickExpenseInput): Promise<{ id?: string; error?: string }> {
  const session = await getSession();
  const supabase = await createClient();
  if (!input.supplier_name.trim()) return { error: "ใส่ชื่อร้าน/ซัพพลายเออร์" };
  if (!(input.amount > 0)) return { error: "ใส่ยอดเงิน" };
  let sup: { tax_id?: string | null; address?: string | null; branch_code?: string | null; entity_type?: string | null } | null = null;
  if (input.supplier_id) { const { data } = await supabase.from("contacts").select("tax_id, address, branch_code, entity_type").eq("id", input.supplier_id).maybeSingle(); sup = data; }
  const { data: e, error } = await supabase.rpc("create_expense", {
    p_company: input.company_id, p_supplier: input.supplier_id, p_supplier_name: input.supplier_name.trim(), p_supplier_tax_id: sup?.tax_id ?? null, p_supplier_address: sup?.address ?? null,
    p_supplier_branch: sup?.branch_code ?? null, p_supplier_is_company: sup ? sup.entity_type !== "บุคคลธรรมดา" : true, p_category: input.category_id, p_bill_no: input.bill_no, p_bill_date: input.bill_date,
    p_due_date: null, p_description: input.description, p_vat_mode: input.vat_mode, p_discount: 0, p_wht_pct: input.wht_pct || 0, p_pay_round: null, p_note: null,
    p_items: [{ description: input.description || "ค่าใช้จ่าย", qty: 1, unit_price: input.amount }], p_files: input.files, p_ai: null, p_submit: true,
  });
  if (error) return { error: error.message };
  if (session.isAdmin) {   // ผู้บริหารบันทึกเอง = อนุมัติในตัว → ไปอยู่ "เตรียมจ่าย" หรือจ่ายเลย
    const r1 = await supabase.rpc("review_expense", { p_id: e.id, p_decision: "approved", p_note: input.pay_now ? "บันทึกด่วน — จ่ายแล้ว" : "บันทึกด่วน", p_pay_round: null });
    if (r1.error) return { id: e.id, error: r1.error.message };
  }
  if (input.pay_now && session.isAdmin) {
    const r2 = await supabase.rpc("pay_expense", { p_id: e.id, p_paid_date: input.paid_date ?? input.bill_date, p_method: input.paid_method || "โอน", p_ref: input.paid_ref, p_issue_wht: true });
    if (r2.error) return { id: e.id, error: r2.error.message };
  }
  revalidatePath("/expenses");
  return { id: e.id };
}

/** จ่ายหลายใบพร้อมแนบสลิปเดียวกัน (หรือใบเดียว) */
export async function payWithSlip(ids: string[], slips: { path: string; kind: string }[], paidDate: string | null, method: string, ref: string | null): Promise<{ error?: string; paid?: number }> {
  await requireAdmin();
  const supabase = await createClient();
  let paid = 0;
  for (const id of ids) {
    if (slips.length) { const a = await supabase.rpc("add_expense_files", { p_id: id, p_files: slips }); if (a.error) return { error: a.error.message, paid }; }
    const { error } = await supabase.rpc("pay_expense", { p_id: id, p_paid_date: paidDate, p_method: method || "โอน", p_ref: ref, p_issue_wht: true });
    if (error) return { error: error.message, paid };
    paid++;
  }
  revalidatePath("/expenses"); revalidatePath("/expenses/payables");
  return { paid };
}

/** แนบไฟล์เพิ่ม (สลิป/บิล) ในรายการที่มีอยู่ */
export async function attachExpenseFiles(id: string, files: { path: string; kind: string }[]): Promise<{ error?: string }> {
  await getSession();
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_expense_files", { p_id: id, p_files: files });
  if (error) return { error: error.message };
  revalidatePath(`/expenses/${id}`);
  return {};
}

// ---------------- บันทึกเข้าสต็อก (0043) ----------------
export interface StockLineIn { item_id: string; target: "product" | "material"; product_id?: string | null; material_id?: string | null; kind?: string; new_name?: string; unit?: string; qty: number }
export async function expenseToStock(id: string, lines: StockLineIn[]): Promise<{ error?: string; materials?: number; products?: number }> {
  await getSession();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("expense_to_stock", { p_expense: id, p_lines: lines });
  if (error) return { error: error.message };
  revalidatePath(`/expenses/${id}`); revalidatePath("/stock/materials");
  const r = data as { materials: number; products: number };
  return { materials: r.materials, products: r.products };
}

// ---------------- แยกจ่ายมัดจำ (0046) ----------------
export async function splitExpenseDeposit(id: string, deposit: number, due: string, round: string | null): Promise<{ error?: string; childId?: string }> {
  await getSession();
  const supabase = await createClient();
  const { error } = await supabase.rpc("split_expense_deposit", { p_id: id, p_deposit: deposit, p_due: due, p_round: round });
  if (error) return { error: error.message };
  const { data: c } = await supabase.from("expenses").select("id").eq("parent_expense_id", id).maybeSingle();
  revalidatePath("/expenses"); revalidatePath(`/expenses/${id}`); revalidatePath("/expenses/payables");
  return { childId: c?.id as string | undefined };
}

// ---------------- ออก 50 ทวิ จากบิลที่จ่ายแล้ว ตามวันที่โอน (1 คลิก) ----------------
export async function whtFromExpense(id: string) {
  await getSession();
  const supabase = await createClient();
  const { data: e } = await supabase.from("expenses").select("*, expense_categories(wht_income_type)").eq("id", id).maybeSingle();
  if (!e) redirect(`/expenses/${id}?error=${encodeURIComponent("ไม่พบรายการ")}`);
  const x = e as Record<string, unknown> & { expense_categories: { wht_income_type: string | null } | null };
  if (!(Number(x.wht_amount) > 0)) redirect(`/expenses/${id}?error=${encodeURIComponent("บิลนี้ไม่มีหัก ณ ที่จ่าย")}`);
  const { data: w, error } = await supabase.rpc("create_wht_cert", {
    p_company: x.company_id, p_form: x.supplier_is_company ? "pnd53" : "pnd3", p_payee_name: x.supplier_name, p_payee_tax_id: x.supplier_tax_id ?? null,
    p_payee_address: x.supplier_address ?? null, p_payee_branch: x.supplier_branch ?? null, p_pay_date: x.paid_date ?? x.bill_date, p_income_row: 6,
    p_income_type: x.expense_categories?.wht_income_type ?? "ค่าจ้างทำของ", p_income_amount: Number(x.net_before_vat), p_wht_pct: Number(x.wht_pct),
    p_wht_amount: Number(x.wht_amount), p_payer_condition: 1, p_note: null, p_expense: id,
  });
  if (error) redirect(`/expenses/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath(`/expenses/${id}`); revalidatePath("/expenses/wht");
  redirect(`/expenses/${id}?wht=${(w as { id: string }).id}`);
}

// ---------------- แก้วันที่จ่าย (0047) ----------------
export async function editPaidDate(id: string, formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_expense_paid_date", { p_id: id, p_date: nul(formData.get("paid_date")), p_method: nul(formData.get("paid_method")), p_ref: String(formData.get("paid_ref") ?? ""), p_sync_wht: formData.get("sync_wht") === "on" });
  if (error) redirect(`/expenses/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath(`/expenses/${id}`); revalidatePath("/expenses"); revalidatePath("/expenses/wht");
  redirect(`/expenses/${id}?saved=1`);
}

/** ยกเลิกการจ่าย (0083) — กลับเป็น "รอจ่าย" */
export async function unpayExpense(id: string, formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("unpay_expense", { p_id: id, p_delete_wht: formData.get("delete_wht") === "on" });
  if (error) redirect(`/expenses/${id}?error=${encodeURIComponent(error.message.includes("unpay_expense") ? "ยังไม่ได้รัน SQL 0083" : error.message)}`);
  revalidatePath(`/expenses/${id}`); revalidatePath("/expenses"); revalidatePath("/expenses/wht");
  redirect(`/expenses/${id}?unpaid=1`);
}

/** ภ.พ.36 (0085) — บันทึกว่ายื่นแล้ว / ยกเลิก (วันที่ว่าง) */
export async function markPp36Filed(ids: string[], back: string, formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_pp36_filed", { p_ids: ids, p_date: nul(formData.get("filed_date")) });
  if (error) redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(error.message)}`);
  revalidatePath("/expenses/pp36");
  redirect(`${back}${back.includes("?") ? "&" : "?"}filed=1`);
}
