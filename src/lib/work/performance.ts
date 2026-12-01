// ผลงานรายคน — ใช้ร่วมกันระหว่างหน้า "ผลงาน", รายงาน PDF (/print/performance) และไฟล์ Excel
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionInfo as Session } from "@/lib/types";
import type { Task } from "@/lib/work/types";
import { loadDirectory, myLeadRoomIds, isOverdue, isFutureRoutine, type DirEmp } from "@/lib/work/queries";
import { fmtDateShort } from "@/lib/format";
import { unitOf } from "@/lib/work/workType";

export type Period = "week" | "month" | "year";
const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const TH_D = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const bkkDate = (ts: string | null) => (ts ? new Date(new Date(ts).getTime() + 7 * 3600e3).toISOString().slice(0, 10) : null);

/** ช่วงเวลา [start, end) + ป้ายชื่อ + ช่องย่อยสำหรับกราฟ */
export function range(p: Period, anchor: string) {
  const d = new Date(`${anchor}T00:00:00Z`);
  if (p === "week") {
    const start = addDays(anchor, -((d.getUTCDay() + 6) % 7)); const end = addDays(start, 7);
    const buckets = Array.from({ length: 7 }, (_, i) => ({ label: TH_D[i], from: addDays(start, i), to: addDays(start, i + 1) }));
    return { start, end, label: `สัปดาห์ ${fmtDateShort(start)} – ${fmtDateShort(addDays(end, -1))}`, prev: addDays(start, -7), next: end, buckets };
  }
  if (p === "month") {
    const start = `${anchor.slice(0, 7)}-01`; const nd = new Date(`${start}T00:00:00Z`); nd.setUTCMonth(nd.getUTCMonth() + 1); const end = iso(nd);
    const pd = new Date(`${start}T00:00:00Z`); pd.setUTCMonth(pd.getUTCMonth() - 1);
    const buckets: { label: string; from: string; to: string }[] = [];
    for (let s = start, w = 1; s < end; s = addDays(s, 7), w++) buckets.push({ label: `สัปดาห์ ${w}`, from: s, to: addDays(s, 7) < end ? addDays(s, 7) : end });
    return { start, end, label: `${TH_M[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`, prev: iso(pd), next: end, buckets };
  }
  const y = d.getUTCFullYear(); const start = `${y}-01-01`; const end = `${y + 1}-01-01`;
  const buckets = TH_M.map((m, i) => ({ label: m, from: `${y}-${String(i + 1).padStart(2, "0")}-01`, to: i === 11 ? end : `${y}-${String(i + 2).padStart(2, "0")}-01` }));
  return { start, end, label: `ปี ${y + 543}`, prev: `${y - 1}-06-01`, next: end, buckets };
}
export type Range = ReturnType<typeof range>;

/** ใครดูผลงานของใครได้: ตัวเอง · หัวหน้าห้องดูลูกทีมในห้อง · ผู้บริหารดูทุกคน */
export async function allowedEmployees(supabase: SupabaseClient, session: Session, dir?: DirEmp[]) {
  const D = dir ?? (await loadDirectory(supabase));
  let allowed: string[] = session.employee ? [session.employee.id] : [];
  if (session.isAdmin) allowed = D.map((e) => e.id);
  else {
    const lead = await myLeadRoomIds(supabase);
    if (lead.length) {
      const { data: mem } = await supabase.from("work_room_members").select("employee_id").in("room_id", lead);
      allowed = [...new Set([...allowed, ...((mem ?? []) as { employee_id: string }[]).map((m) => m.employee_id)])];
    }
  }
  return { dir: D, allowed };
}

export interface DoneRow {
  id: string; task_no: number; title: string; status: string; due_date: string | null; done_at: string | null; reviewed_at: string | null; updated_at: string;
  work_type: string | null; work_qty: number | null; work_rooms: { name: string; color: string } | null;
  done_images?: { url: string; name?: string | null }[] | null;   // 0074
  finished: string; sent: string; onTime: boolean | null;
}
export interface PersonalPerf {
  done: DoneRow[]; openCount: number; overdueOpen: number; postponed: number;
  withDue: number; onTime: number; late: number; pct: number | null;
  byType: [string, { n: number; qty: number; unit: string }][];
  qtyByUnit: [string, number][];   // เช่น [["SKU", 25], ["ชิ้น", 4]]
}

/** ผลงานของพนักงาน 1 คนในช่วงเวลา (นับงานที่ตรวจรับแล้ว · ผู้ร่วมงานนับด้วย) */
export async function loadPersonalPerformance(supabase: SupabaseClient, emp: string, R: Range, today: string): Promise<PersonalPerf> {
  const who = `assignee_id.eq.${emp},co_assignee_ids.cs.{${emp}}`;
  const cols = "id, task_no, title, status, due_date, done_at, reviewed_at, updated_at, work_type, work_qty, work_rooms(name, color)";
  const accQ = (c: string) => supabase.from("work_tasks").select(c)
      .or(who).eq("status", "accepted").gte("updated_at", `${addDays(R.start, -1)}T00:00:00+07:00`).order("updated_at", { ascending: false }).limit(1000);
  // รูปผลงาน (0074) — ถ้ายังไม่ได้รัน SQL ก็ดึงแบบเดิม
  const accWithImgs = accQ(`${cols}, done_images`).then((r) => (r.error ? accQ(cols) : r));
  const [{ data: acc }, { data: open }, { data: pp }] = await Promise.all([
    accWithImgs,
    supabase.from("work_tasks").select("*, work_rooms(key)").or(who).not("status", "in", "(accepted,cancelled)"),
    supabase.from("work_due_changes").select("decided_at, work_tasks(assignee_id, co_assignee_ids)").eq("status", "approved")
      .gte("decided_at", `${R.start}T00:00:00+07:00`).lt("decided_at", `${R.end}T00:00:00+07:00`).limit(2000),
  ]);
  const done: DoneRow[] = ((acc ?? []) as unknown as Omit<DoneRow, "finished" | "sent" | "onTime">[]).map((t) => {
    const finished = bkkDate(t.reviewed_at ?? t.done_at ?? t.updated_at)!;
    const sent = bkkDate(t.done_at ?? t.reviewed_at ?? t.updated_at)!;
    return { ...t, finished, sent, onTime: t.due_date ? sent <= t.due_date : null };
  }).filter((t) => t.finished >= R.start && t.finished < R.end);
  // ค้าง = ไม่นับงานประจำของสัปดาห์หน้า · เลยกำหนด = ใช้กำหนดของขั้นปัจจุบัน
  const o = ((open ?? []) as Task[]).filter((t) => !isFutureRoutine(t, today));
  const postponed = ((pp ?? []) as unknown as { work_tasks: { assignee_id: string | null; co_assignee_ids: string[] | null } | null }[])
    .filter((c) => c.work_tasks && (c.work_tasks.assignee_id === emp || (c.work_tasks.co_assignee_ids ?? []).includes(emp))).length;
  const withDue = done.filter((t) => t.onTime !== null);
  const onTime = withDue.filter((t) => t.onTime).length;
  const types = done.reduce<Record<string, { n: number; qty: number; unit: string }>>((a, t) => {
    const k = t.work_type ?? "ไม่ระบุประเภท"; a[k] = a[k] ?? { n: 0, qty: 0, unit: unitOf(t.work_type) }; a[k].n++; a[k].qty += Number(t.work_qty ?? 0); return a;
  }, {});
  const units = done.reduce<Record<string, number>>((a, t) => { if (t.work_qty) { const u = unitOf(t.work_type); a[u] = (a[u] ?? 0) + Number(t.work_qty); } return a; }, {});
  return {
    done, openCount: o.length, overdueOpen: o.filter((t) => isOverdue(t)).length, postponed,
    withDue: withDue.length, onTime, late: withDue.length - onTime, pct: withDue.length ? Math.round((onTime / withDue.length) * 100) : null,
    byType: Object.entries(types).sort((a, b) => b[1].n - a[1].n),
    qtyByUnit: Object.entries(units).sort((a, b) => b[1] - a[1]),
  };
}

export const parsePeriod = (sp: { p?: string; d?: string }, today: string) => {
  const p: Period = sp.p === "month" || sp.p === "year" ? sp.p : "week";
  const anchor = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;
  return { p, anchor, R: range(p, anchor) };
};
