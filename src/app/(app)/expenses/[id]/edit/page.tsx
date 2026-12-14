import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { ExpenseForm } from "@/components/expenses/ExpenseForm";
import { expenseEditorData, aiEnabled } from "@/lib/expenses/queries";
import { updateExpense, signExpenseFiles, unpayExpense } from "../../actions";
import { getSession } from "@/lib/session";
import type { Expense, ExpenseItem, ExpenseFile } from "@/lib/expenses/types";

export const dynamic = "force-dynamic";

export default async function EditExpense({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params; const { error } = await searchParams;
  const supabase = await createClient();
  const session = await getSession();
  const [{ data: e }, { data: items }, { data: files }, data, { count: childCount }] = await Promise.all([
    supabase.from("expenses").select("*").eq("id", id).maybeSingle(),
    supabase.from("expense_items").select("*").eq("expense_id", id).order("line_no"),
    supabase.from("expense_files").select("*").eq("expense_id", id),
    expenseEditorData(supabase),
    supabase.from("expenses").select("id", { count: "exact", head: true }).eq("parent_expense_id", id),
  ]);
  if (!e) notFound();
  const fl = (files ?? []) as ExpenseFile[];
  const urls = await signExpenseFiles(fl.map((f) => f.path));
  const action = updateExpense.bind(null, id);
  return (
    <div className="space-y-6">
      <Header crumbs={[{ href: "/expenses", label: "ค่าใช้จ่าย" }, { href: `/expenses/${id}`, label: e.exp_no as string }]} title={`แก้ไข ${e.exp_no}`} />
      {error && <div className="rounded-xl bg-red/10 text-red text-sm px-4 py-3">{error}</div>}
      {["approved", "paid"].includes(e.status as string) && <div className="rounded-xl bg-yellow/15 text-[#6b4f00] text-sm px-4 py-3">รายการนี้{e.status === "paid" ? "จ่ายเงินแล้ว" : "อนุมัติแล้ว"} — แก้ไขได้เฉพาะผู้บริหาร สถานะเดิมคงอยู่ · ถ้าแก้ยอด หนังสือรับรองหัก ณ ที่จ่ายที่ออกไปแล้วจะไม่เปลี่ยนตาม (แต่ชื่อ / เลขผู้เสียภาษี / ที่อยู่ / สาขา จะอัปเดตใน 50 ทวิ ให้อัตโนมัติ)</div>}
      {e.status === "paid" && session.isAdmin && (
        <form action={unpayExpense.bind(null, id)} className="rounded-xl border border-red/40 bg-red/5 px-4 py-3 text-sm flex flex-wrap items-center gap-3">
          <span className="font-semibold text-red">ยังไม่ได้จ่ายจริง?</span>
          <label className="flex items-center gap-1.5"><input type="checkbox" name="delete_wht" defaultChecked /> ลบ 50 ทวิ ที่ออกไปแล้วด้วย (ถ้ามี)</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" required /> ยืนยันว่ายังไม่ได้โอนเงิน</label>
          <button className="btn-outline border-red text-red py-1.5 ml-auto">↩ ยกเลิกการจ่าย กลับเป็นรอจ่าย</button>
        </form>
      )}
      <form action={action} className="space-y-6">
        <ExpenseForm {...data} expense={e as Expense} items={(items ?? []) as ExpenseItem[]} existingFiles={fl.map((f, i) => ({ path: f.path, url: urls[i] ?? "", name: f.path }))} aiEnabled={aiEnabled()} splitLocked={!!(e as { parent_expense_id?: string | null }).parent_expense_id || (childCount ?? 0) > 0} />
        <div className="flex gap-3"><button className="btn-primary">บันทึก</button><a href={`/expenses/${id}`} className="btn-ghost">ยกเลิก</a></div>
      </form>
    </div>
  );
}
