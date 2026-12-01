import * as XLSX from "xlsx";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { allowedEmployees, loadPersonalPerformance, parsePeriod } from "@/lib/work/performance";
import { todayBkk } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Performance Report รายคน เป็น Excel (สรุป + รายการงาน) */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const session = await getSession();
  const supabase = await createClient();
  const today = todayBkk();
  const { R } = parsePeriod({ p: url.searchParams.get("p") ?? undefined, d: url.searchParams.get("d") ?? undefined }, today);
  const { dir, allowed } = await allowedEmployees(supabase, session);
  const q = url.searchParams.get("emp");
  const emp = q && allowed.includes(q) ? q : session.employee?.id;
  if (!emp || !allowed.includes(emp)) return new NextResponse("forbidden", { status: 403 });
  const perf = await loadPersonalPerformance(supabase, emp, R, today);
  const d = dir.find((x) => x.id === emp);
  const name = d ? (d.nickname ?? d.first_name) : "";
  const wb = XLSX.utils.book_new();
  const summary: (string | number)[][] = [
    ["Performance Report", name], ["ช่วงเวลา", R.label], ["ออกรายงาน", today], [],
    ["งานที่เสร็จ (ตรวจรับแล้ว)", perf.done.length],
    ...perf.qtyByUnit.map(([u, n]) => [`จำนวนที่เสร็จ (${u})`, n] as (string | number)[]),
    ["งานที่มีกำหนดส่ง", perf.withDue], ["ส่งทันเวลา", perf.onTime], ["ส่งช้า", perf.late], ["% ทันเวลา", perf.pct ?? "—"],
    ["งานค้างอยู่", perf.openCount], ["เลยกำหนด (ค้าง)", perf.overdueOpen], ["ขอเลื่อนกำหนด (อนุมัติ)", perf.postponed], [],
    ["ประเภทงาน", "จำนวนงาน", "จำนวน", "หน่วย"], ...perf.byType.map(([k, v]) => [k, v.n, v.qty, v.unit]),
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(summary); ws1["!cols"] = [{ wch: 28 }, { wch: 22 }, { wch: 10 }, { wch: 8 }];
  XLSX.utils.book_append_sheet(wb, ws1, "สรุป");
  const ws2 = XLSX.utils.json_to_sheet([...perf.done].sort((a, b) => a.finished.localeCompare(b.finished)).map((t) => ({
    "เลขงาน": t.task_no, "งาน": t.title, "ห้อง": t.work_rooms?.name ?? "", "ประเภทงาน": t.work_type ?? "", "จำนวน": t.work_qty ?? "",
    "กำหนดส่ง": t.due_date ?? "", "วันที่ส่งงาน": t.sent, "วันที่ตรวจรับ": t.finished, "ผล": t.onTime === null ? "ไม่มีกำหนด" : t.onTime ? "ทันเวลา" : "ช้า", "รูปผลงาน": (t.done_images ?? []).map((m) => m.url).join("\n"),
  })));
  ws2["!cols"] = [{ wch: 8 }, { wch: 48 }, { wch: 14 }, { wch: 16 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, ws2, "รายการงาน");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  const file = `performance-${name}-${R.start}.xlsx`;
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file)}` } });
}
