import type { SupabaseClient } from "@supabase/supabase-js";
import { effectiveDue, type Room, type Task } from "./types";
import { todayBkk } from "@/lib/format";

export const TASK_SELECT = "*, work_rooms(key, name, color), employees!work_tasks_assignee_id_fkey(first_name, nickname), app_users!work_tasks_created_by_fkey(display_name)";

/** Rooms visible to the user (RLS already filters tasks; rooms are listed for everyone, membership decides access) */
export async function myRooms(supabase: SupabaseClient, employeeId: string | null, isAdmin: boolean): Promise<Room[]> {
  const { data: rooms } = await supabase.from("work_rooms").select("*").eq("is_active", true).order("sort_order");
  if (isAdmin || !employeeId) return (rooms ?? []) as Room[];
  const [{ data: mem }, leads] = await Promise.all([
    supabase.from("work_room_members").select("room_id, is_lead").eq("employee_id", employeeId),
    myLeadRoomIds(supabase),
  ]);
  const member = new Set((mem ?? []).map((m) => m.room_id as string));
  const lead = new Set([...(mem ?? []).filter((m) => m.is_lead).map((m) => m.room_id as string), ...leads]);
  // หัวหน้าห้องหลักเห็นห้องย่อยของทีมด้วย (0028)
  return ((rooms ?? []) as Room[]).filter((r) => member.has(r.id) || lead.has(r.id)).map((r) => ({ ...r, is_lead: lead.has(r.id) }));
}

/** ห้องที่ฉันมีสิทธิ์หัวหน้า — รวมห้องย่อยของห้องหลักที่ฉันเป็น ★ (0028) */
export async function myLeadRoomIds(supabase: SupabaseClient): Promise<string[]> {
  const { data, error } = await supabase.rpc("my_lead_room_ids");
  return error ? [] : ((data ?? []) as string[]);
}

/** สิทธิ์ในห้อง (ตรวจในฐานข้อมูล: สมาชิก / หัวหน้า รวมหัวหน้าห้องหลัก) */
export async function roomRights(supabase: SupabaseClient, roomId: string, isAdmin: boolean) {
  if (isAdmin) return { isMember: true, isLead: false };
  const [{ data: m }, { data: l }] = await Promise.all([supabase.rpc("is_room_member", { p_room: roomId }), supabase.rpc("is_room_lead", { p_room: roomId })]);
  return { isMember: !!m, isLead: !!l };
}

/** งานประจำ (routine) ที่ยังไม่ถึงสัปดาห์นี้ — ซ่อนจากบอร์ด/รายการ (ยังเห็นในปฏิทิน) · สัปดาห์ = จันทร์–อาทิตย์ */
export function isFutureRoutine(t: Task, today = todayBkk()) {
  if (!t.routine_id) return false;
  const d = t.start_date ?? t.due_date;
  if (!d) return false;
  const dow = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7;
  const sunday = new Date(Date.parse(today + "T00:00:00Z") + (6 - dow) * 86400_000).toISOString().slice(0, 10);
  return d > sunday;
}

export function isOverdue(t: Task) {
  const due = effectiveDue(t);
  return !!due && due < todayBkk() && !["accepted", "cancelled", "done"].includes(t.status);
}

export async function ensureRoutines(supabase: SupabaseClient) {
  const { error } = await supabase.rpc("generate_routine_tasks_ahead");   // 0018: วันนี้ + ล่วงหน้า 14 วัน (plan_ahead)
  if (error) await supabase.rpc("generate_routine_tasks");                // ก่อนรัน 0018
}

// ---------------------------------------------------------------------
// Staff can only read their own row in `employees` (HR privacy), so nested
// employees(...) joins come back null for everyone else. Use the public
// `employee_directory` view (safe columns, visible to all) to fill names.
export interface DirEmp { id: string; first_name: string; nickname: string | null; emp_code: string }
export async function loadDirectory(supabase: SupabaseClient): Promise<DirEmp[]> {
  const { data } = await supabase.from("employee_directory").select("id, first_name, nickname, emp_code").order("emp_code");
  return (data ?? []) as DirEmp[];
}
/** fill row.employees from the directory when the join returned null */
export function fillEmployees<T extends { employees?: unknown }>(rows: T[] | null | undefined, dir: DirEmp[], idKey: keyof T): T[] {
  const map = new Map(dir.map((e) => [e.id, e]));
  return (rows ?? []).map((r) => (r.employees ? r : { ...r, employees: map.get(r[idKey] as unknown as string) ?? null }));
}

/** โหลดห้าง + สิทธิ์ของผู้ใช้ในห้อง (สมาชิก / หัวหน้า ★) — redirect ออกถ้าไม่ใช่สมาชิก */
export async function loadRoomAccess(supabase: SupabaseClient, key: string, session: { isAdmin: boolean; employee?: { id: string } | null }) {
  const { data: room } = await supabase.from("work_rooms").select("*").eq("key", key).maybeSingle();
  if (!room) return null;
  const rights = await roomRights(supabase, room.id, session.isAdmin);
  return { room: room as Room, ...rights };
}

/** ห้องเดียวกัน + ห้องแม่ + ห้องย่อย — ใช้ดึงหัวข้อ Routine ที่ตั้งไว้ในห้องแม่/ห้องย่อยมาใช้ร่วมกัน */
export async function roomFamilyIds(supabase: SupabaseClient, roomId: string): Promise<string[]> {
  const { data } = await supabase.from("work_rooms").select("id, key, parent_key");
  const all = (data ?? []) as { id: string; key: string; parent_key: string | null }[];
  const me = all.find((x) => x.id === roomId);
  if (!me) return [roomId];
  const ids = new Set([roomId]);
  if (me.parent_key) all.filter((x) => x.key === me.parent_key).forEach((x) => ids.add(x.id));
  all.filter((x) => x.parent_key === me.key).forEach((x) => ids.add(x.id));
  return [...ids];
}

/** user id → ชื่อที่แสดง (0056) — ใช้แสดงชื่อคนส่งในแชท/คอมเมนต์ */
export async function userNames(supabase: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await supabase.rpc("user_names");
  return Object.fromEntries(((data ?? []) as { user_id: string; name: string }[]).map((x) => [x.user_id, x.name]));
}

/** รูปโปรไฟล์ (0081) user id → url · ยังไม่รัน SQL = ไม่มีรูป ใช้ตัวอักษรแทน */
export async function userAvatars(supabase: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await supabase.rpc("user_avatars");
  if (error) return {};
  return Object.fromEntries(((data ?? []) as { user_id: string; avatar_url: string }[]).map((x) => [x.user_id, x.avatar_url]));
}

/** เติมจำนวนคอมเมนต์ที่ยังไม่อ่าน (วงกลมแดงบนการ์ด) — 0072 · ถ้ายังไม่ได้รัน SQL ก็แค่ไม่โชว์ */
export async function withUnread<T extends { id: string; unread?: number }>(supabase: SupabaseClient, tasks: T[]): Promise<T[]> {
  const ids = tasks.map((t) => t.id);
  if (!ids.length) return tasks;
  const out = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data, error } = await supabase.rpc("task_unread_counts", { p_ids: ids.slice(i, i + 300) });
    if (error) return tasks;
    for (const r of (data ?? []) as { task_id: string; unread: number }[]) out.set(r.task_id, r.unread);
  }
  for (const t of tasks) t.unread = out.get(t.id) ?? 0;
  return tasks;
}
