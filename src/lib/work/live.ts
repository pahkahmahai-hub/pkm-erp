"use client";
/**
 * งานที่เบราว์เซอร์ทำซ้ำบ่อยๆ (ดึงข้อความใหม่ · คนอ่าน · อีโมจิ · ตัวเลขแจ้งเตือน)
 * คุยกับ Supabase โดยตรง — ไม่ผ่านเซิร์ฟเวอร์ Vercel (เดิมทำให้ Fluid Active CPU เกินโควตาจนเว็บถูกพัก)
 * สิทธิ์เหมือนเดิมทุกอย่าง เพราะ Supabase ตรวจ RLS ด้วย session ของผู้ใช้คนเดิม
 */
import { createClient } from "@/lib/supabase/client";

let _sb: ReturnType<typeof createClient> | null = null;
const sb = () => (_sb ??= createClient());

/** หยุดถามเมื่อไม่ได้ดูหน้าจอ (แท็บซ่อน / ล็อกจอ) */
export const visible = () => typeof document === "undefined" || document.visibilityState === "visible";

export async function liveFetchNewer(table: "work_comments" | "work_room_messages", column: "task_id" | "room_id", value: string, after: string) {
  const { data } = await sb().from(table).select("*, app_users(display_name, email)").eq(column, value).gt("created_at", after).order("created_at").limit(100);
  return (data ?? []) as Record<string, unknown>[];
}

type Reader = { user_id: string; name: string; last_read_at: string; employee_id?: string | null };
export async function liveRoomReadStatus(roomId: string): Promise<Reader[]> {
  const { data } = await sb().rpc("room_read_status", { p_room: roomId });
  return (data ?? []) as Reader[];
}
export async function liveTaskReadStatus(taskId: string): Promise<Reader[]> {
  const { data } = await sb().rpc("task_read_status", { p_task: taskId });
  return (data ?? []) as Reader[];
}
export async function liveMarkTaskRead(taskId: string) { await sb().rpc("mark_task_read", { p_task: taskId }); }
export async function liveMarkRoomRead(roomId: string, meId: string) {
  const now = new Date().toISOString();
  await sb().from("work_room_reads").upsert({ room_id: roomId, user_id: meId, last_read_at: now });
  await sb().from("work_notifications").update({ read_at: now }).eq("user_id", meId).eq("room_id", roomId).is("task_id", null).is("read_at", null);
}

export async function liveMessageAcks(kind: "room" | "comment", ids: string[]) {
  const { data } = await sb().rpc("message_acks", { p_kind: kind, p_ids: ids });
  return (data ?? []) as { message_id: string; user_id: string; name: string; created_at: string; emoji?: string | null }[];
}

/** แจ้งเตือนที่ยังไม่อ่าน (RLS ให้เห็นเฉพาะของตัวเองอยู่แล้ว) */
export async function liveNotifCount(): Promise<{ all: number; mentions: number }> {
  const [a, m] = await Promise.all([
    sb().from("work_notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    sb().from("work_notifications").select("id", { count: "exact", head: true }).is("read_at", null).eq("kind", "mention"),
  ]);
  return { all: a.count ?? 0, mentions: m.error ? 0 : m.count ?? 0 };
}
export interface RoomUnread { key: string; name: string; color: string; unread: number; last_at: string | null }
export async function liveRoomUnread(): Promise<RoomUnread[]> {
  const { data, error } = await sb().rpc("my_room_unread");
  return error ? [] : ((data ?? []) as RoomUnread[]);
}
export async function liveBadge(): Promise<number> {
  const [n, rooms] = await Promise.all([liveNotifCount(), liveRoomUnread()]);
  return n.all + rooms.reduce((s, r) => s + (r.unread || 0), 0);
}
