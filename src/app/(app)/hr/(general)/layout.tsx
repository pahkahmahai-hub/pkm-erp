import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { canAccessModule } from "@/lib/access";

/** หน้า HR ทั่วไป (ทะเบียน · เวลา · ลา · OT · รายงาน) — บัญชีที่ได้สิทธิ์แค่ "เงินเดือน" จะถูกพาไปหน้าเงินเดือน */
export default async function HrGeneralLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!canAccessModule(session, "hr")) redirect(canAccessModule(session, "payroll") ? "/hr/payroll" : "/?denied=hr");
  return <>{children}</>;
}
