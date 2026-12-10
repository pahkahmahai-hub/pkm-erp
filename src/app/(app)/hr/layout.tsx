import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { canAccessModule } from "@/lib/access";

export default async function HrLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!canAccessModule(session, "hr") && !canAccessModule(session, "payroll")) redirect("/?denied=hr");
  return <>{children}</>;
}
