import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { WhtForm } from "@/components/expenses/WhtForm";
import { expenseEditorData } from "@/lib/expenses/queries";
import { updateWhtCert } from "../../../actions";

export const dynamic = "force-dynamic";

export default async function EditWht({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const [{ data: w }, { companies, suppliers }] = await Promise.all([
    supabase.from("wht_certificates").select("*").eq("id", id).maybeSingle(),
    expenseEditorData(supabase),
  ]);
  if (!w) notFound();
  const payroll = w.form === "pnd1" || w.form === "pnd1a" || !!w.payroll_line_id;
  return (
    <div className="space-y-6">
      <Header title={`แก้ไขหนังสือรับรอง ${w.cert_no}`} sub="เลขที่เอกสารและบริษัทผู้หักคงเดิม · แก้แล้วพิมพ์ใบใหม่ได้ทันที" crumbs={[{ href: "/expenses/wht", label: "หัก ณ ที่จ่าย" }]} />
      {error && <div className="rounded-xl bg-red/10 text-red text-sm px-4 py-3">{error}</div>}
      {w.expense_id && <div className="rounded-xl bg-yellow/20 text-sm px-4 py-3">ใบนี้ผูกกับบิลค่าใช้จ่าย — แก้ที่นี่จะไม่เปลี่ยนตัวบิล (ถ้ายอดบิลผิด ให้แก้ที่ <Link href={`/expenses/${w.expense_id}`} className="underline font-semibold">บิล</Link> ด้วย)</div>}
      {payroll ? (
        <div className="card p-6 text-sm">ใบนี้เป็นใบเงินเดือน (ภ.ง.ด.1) — แก้ตัวเลขที่หน้างวดเงินเดือน แล้วกด “ออก 50 ทวิ งวดนี้” ใหม่</div>
      ) : (
        <form action={updateWhtCert.bind(null, id)} className="space-y-6">
          <WhtForm companies={companies} suppliers={suppliers} defaults={{
            company_id: w.company_id, lockCompany: true, payee_name: w.payee_name, payee_tax_id: w.payee_tax_id ?? "", payee_address: w.payee_address ?? "", payee_branch: w.payee_branch ?? "",
            form: w.form as "pnd3" | "pnd53", amount: Number(w.income_amount), pct: Number(w.wht_pct), wht_amount: Number(w.wht_amount), income_type: w.income_type ?? "", pay_date: w.pay_date,
            payer: Number(w.payer_condition ?? 1), income_row: Number(w.income_row ?? 5), note: w.note,
          }} />
          <div className="flex gap-3"><button className="btn-primary">บันทึกการแก้ไข</button><Link href="/expenses/wht" className="btn-ghost">ยกเลิก</Link></div>
        </form>
      )}
    </div>
  );
}
