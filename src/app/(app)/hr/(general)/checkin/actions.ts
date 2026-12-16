"use server";
import { createClient } from "@/lib/supabase/server";
import type { Attendance } from "@/lib/types";

/** เช็คอิน/เอาท์ผ่านเซิร์ฟเวอร์ — ใช้ session ที่ระบบต่ออายุให้แล้ว (แก้ปัญหาเปิดแอปค้างไว้ทั้งวันแล้ว token หมดอายุ) */
export async function doCheckAction(kind: "in" | "out", lat: number, lng: number, note: string | null): Promise<{ row?: Attendance; error?: string }> {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { error: "หมดเวลาเข้าสู่ระบบ — กรุณารีเฟรชหน้าแล้วลองใหม่" };
  const { data, error } = await supabase.rpc("do_check", { p_kind: kind, p_lat: lat, p_lng: lng, p_note: note });
  if (error) return { error: error.message };
  return { row: data as Attendance };
}
