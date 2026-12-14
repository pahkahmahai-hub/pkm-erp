"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/session";

export async function saveGeneral(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const workdays = [1, 2, 3, 4, 5, 6, 7].filter((d) => formData.get(`wd_${d}`) === "on");
  const updates = [
    { key: "office_location", value: { name: formData.get("office_name"), lat: Number(formData.get("lat")), lng: Number(formData.get("lng")), radius_m: Number(formData.get("radius_m")) } },
    { key: "work_hours", value: { start: formData.get("start"), end: formData.get("end") } },
    { key: "late_grace_minutes", value: Number(formData.get("grace")) },
    { key: "workdays", value: workdays },
  ];
  for (const u of updates) {
    const { error } = await supabase.from("settings").update({ value: u.value }).eq("key", u.key);
    if (error) throw new Error(error.message);
  }
  revalidatePath("/settings");
  redirect("/settings?saved=1");
}

export async function saveLeaveTypes(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const codes = formData.getAll("code") as string[];
  for (const code of codes) {
    await supabase.from("leave_types").update({ quota_days: Number(formData.get(`quota_${code}`)) }).eq("code", code);
  }
  revalidatePath("/settings");
  redirect("/settings?saved=1");
}

export async function addHoliday(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("holidays").upsert({ holiday_date: formData.get("holiday_date"), name: formData.get("name") });
  revalidatePath("/settings");
}

export async function deleteHoliday(date: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("holidays").delete().eq("holiday_date", date);
  revalidatePath("/settings");
}

export async function addUser(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const email = String(formData.get("email")).trim().toLowerCase();
  const { error } = await supabase.from("app_users").insert({ email, role: formData.get("role"), display_name: (formData.get("display_name") as string) || null });
  if (error) redirect("/settings?error=" + encodeURIComponent(error.message));
  revalidatePath("/settings");
}

export async function setUserRole(id: string, role: "admin" | "staff") {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("app_users").update({ role }).eq("id", id);
  revalidatePath("/settings");
}

export async function toggleUser(id: string, active: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("app_users").update({ is_active: active }).eq("id", id);
  revalidatePath("/settings");
}

/** แก้ไขบัญชี: ชื่อ · อีเมล (เฉพาะบัญชีที่ยังไม่เคยล็อกอิน) · บทบาท · สถานะ · ผูกกับพนักงาน */
export async function updateUser(id: string, formData: FormData) {
  const session = await requireAdmin();
  const supabase = await createClient();
  const { data: u } = await supabase.from("app_users").select("id, auth_user_id, email").eq("id", id).maybeSingle();
  if (!u) redirect("/settings?error=" + encodeURIComponent("ไม่พบบัญชี"));
  const isMe = id === session.appUser.id;
  const upd: Record<string, unknown> = { display_name: String(formData.get("display_name") ?? "").trim() || null };
  const emp = String(formData.get("employee_id") ?? "");
  upd.employee_id = emp || null;
  if (!isMe) {
    upd.role = formData.get("role") === "admin" ? "admin" : "staff";
    upd.is_active = formData.get("is_active") === "1";
    // จำกัดสิทธิ์ (0077)
    const mods = formData.getAll("modules").map(String).filter(Boolean);
    upd.modules = mods.length ? mods : null;
    upd.read_only = formData.get("read_only") === "on";
    upd.can_see_cost = formData.get("can_see_cost") === "on";
  }
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (email && email !== u.email) {
    if (u.auth_user_id) redirect("/settings?edit=" + id + "&error=" + encodeURIComponent("บัญชีนี้ล็อกอินแล้ว เปลี่ยนอีเมลไม่ได้ — ให้เพิ่มบัญชีใหม่แล้วระงับบัญชีเดิม"));
    upd.email = email;
  }
  const { error } = await supabase.from("app_users").update(upd).eq("id", id);
  if (error) redirect("/settings?edit=" + id + "&error=" + encodeURIComponent(error.message.includes("modules") || error.message.includes("read_only") ? "ยังไม่ได้รัน SQL 0077" : error.message.includes("duplicate") ? "อีเมลหรือพนักงานนี้ผูกกับบัญชีอื่นอยู่แล้ว" : error.message));
  revalidatePath("/settings");
  redirect("/settings?saved=1#users");
}

/** ลบบัญชีที่ยังไม่เคยล็อกอิน (เพิ่มผิด) — บัญชีที่ใช้งานแล้วให้ใช้ "ระงับ" แทน */
export async function deleteUser(id: string) {
  const session = await requireAdmin();
  if (id === session.appUser.id) redirect("/settings?error=" + encodeURIComponent("ลบบัญชีตัวเองไม่ได้"));
  const supabase = await createClient();
  const { data: u } = await supabase.from("app_users").select("auth_user_id").eq("id", id).maybeSingle();
  if (u?.auth_user_id) redirect("/settings?error=" + encodeURIComponent("บัญชีนี้เคยล็อกอินแล้ว ลบไม่ได้ — ใช้ “ระงับ” แทน"));
  const { error } = await supabase.from("app_users").delete().eq("id", id);
  if (error) redirect("/settings?error=" + encodeURIComponent(error.message));
  revalidatePath("/settings");
  redirect("/settings?saved=1#users");
}

// ---------- allowed networks (staff may use the ERP only from these public IPs) ----------
export async function saveNetworks(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const labels = formData.getAll("net_label").map(String); const ips = formData.getAll("net_ip").map(String);
  const list = labels.map((label, i) => ({ label: label.trim(), ip: (ips[i] ?? "").trim() })).filter((n) => n.ip);
  const enabled = formData.get("network_restriction") === "on";
  const { error } = await supabase.from("settings").upsert([
    { key: "allowed_networks", value: list, description: "เครือข่าย (Public IP) ที่พนักงานใช้ระบบได้" },
    { key: "network_restriction", value: enabled && list.length > 0, description: "เปิดใช้ข้อจำกัดเครือข่ายสำหรับพนักงาน (true/false)" },
  ]);
  if (error) redirect(`/settings?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/settings");
  redirect("/settings?saved=1#network");
}

/** รูปโปรไฟล์ (0081) — url จากการอัปโหลดฝั่งเบราว์เซอร์ / null = ลบรูป */
export async function setUserAvatar(id: string, url: string | null) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("app_users").update({ avatar_url: url }).eq("id", id);
  if (error) return { error: error.message.includes("avatar_url") ? "ยังไม่ได้รัน SQL 0081" : error.message };
  revalidatePath("/settings");
  return { ok: true };
}
