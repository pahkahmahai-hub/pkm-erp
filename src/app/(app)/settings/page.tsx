import { Fragment } from "react";
import { MODULES } from "@/lib/modules";
import Link from "next/link";
import { AvatarUpload } from "@/components/AvatarUpload";
import { requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { saveGeneral, saveLeaveTypes, addHoliday, deleteHoliday, addUser, toggleUser, updateUser, deleteUser, saveNetworks } from "./actions";
import { clientIp, type AllowedNetwork } from "@/lib/network";
import type { AppUser, LeaveType } from "@/lib/types";
import { DateInput } from "@/components/DateInput";

export const dynamic = "force-dynamic";

const DOW = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; edit?: string }> }) {
  const session = await requireAdmin();
  const { saved, error, edit } = await searchParams;
  const supabase = await createClient();

  const { data: empList } = await supabase.from("employees").select("id, emp_code, first_name, last_name").order("emp_code");
  const [{ data: settings }, { data: lt }, { data: holidays }, { data: users }] = await Promise.all([
    supabase.from("settings").select("key, value"),
    supabase.from("leave_types").select("*").order("sort_order"),
    supabase.from("holidays").select("*").order("holiday_date"),
    supabase.from("app_users").select("*, employees(first_name, last_name, emp_code)").order("role").order("email"),
  ]);
  const S = Object.fromEntries((settings ?? []).map((s) => [s.key, s.value])) as Record<string, unknown>;
  const office = S.office_location as { name: string; lat: number; lng: number; radius_m: number };
  const hours = S.work_hours as { start: string; end: string };
  const grace = Number(S.late_grace_minutes ?? 0);
  const workdays = (S.workdays as number[]) ?? [1, 2, 3, 4, 5];
  const company = S.company as { name_th: string };
  const nets = ((S.allowed_networks as AllowedNetwork[] | undefined) ?? []);
  const netOn = S.network_restriction === true;
  const myIp = await clientIp();

  return (
    <div className="space-y-8">
      <Header title="ตั้งค่าระบบ" sub={company?.name_th} />
      {saved && <div className="rounded-xl bg-green/10 text-green text-sm px-4 py-3">บันทึกแล้ว</div>}
      {error && <div className="rounded-xl bg-red/10 text-red text-sm px-4 py-3">{error}</div>}

      <form action={saveGeneral} className="card p-6 space-y-5">
        <h2 className="font-display font-bold">จุดเช็คอินและเวลางาน</h2>
        <div className="grid md:grid-cols-4 gap-4">
          <div className="md:col-span-2"><label className="label">ชื่อสถานที่</label><input name="office_name" defaultValue={office?.name} className="input" /></div>
          <div><label className="label">Latitude</label><input name="lat" type="number" step="any" defaultValue={office?.lat} className="input font-mono" /></div>
          <div><label className="label">Longitude</label><input name="lng" type="number" step="any" defaultValue={office?.lng} className="input font-mono" /></div>
          <div><label className="label">รัศมี (เมตร)</label><input name="radius_m" type="number" defaultValue={office?.radius_m} className="input" /></div>
          <div><label className="label">เวลาเข้างาน</label><input name="start" type="time" defaultValue={hours?.start} className="input" /></div>
          <div><label className="label">เวลาเลิกงาน</label><input name="end" type="time" defaultValue={hours?.end} className="input" /></div>
          <div><label className="label">ผ่อนผันสาย (นาที)</label><input name="grace" type="number" defaultValue={grace} className="input" /></div>
        </div>
        <div>
          <label className="label">วันทำงาน</label>
          <div className="flex gap-2 flex-wrap">
            {DOW.map((d, i) => (
              <label key={i} className="flex items-center gap-1.5 text-sm rounded-xl border border-line px-3 py-2 bg-white">
                <input type="checkbox" name={`wd_${i + 1}`} defaultChecked={workdays.includes(i + 1)} className="accent-purple" /> {d}
              </label>
            ))}
          </div>
        </div>
        <button className="btn-primary">บันทึก</button>
      </form>

      <form action={saveNetworks} id="network" className="card p-6 space-y-4">
        <div>
          <h2 className="font-display font-bold">เครือข่ายที่พนักงานใช้ระบบได้ (Wi-Fi บริษัท)</h2>
          <p className="text-xs text-ink-soft mt-1">พนักงานเข้าระบบได้เฉพาะเมื่อ Public IP ตรงกับรายการนี้ · ผู้บริหาร (admin) ใช้ได้ทุกเครือข่ายและเน็ตมือถือ</p>
        </div>
        <label className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm border ${netOn ? "bg-green/10 border-green/30" : "bg-cream border-line"}`}>
          <input type="checkbox" name="network_restriction" defaultChecked={netOn} className="h-4 w-4 accent-purple" />
          <span><b>{netOn ? "เปิดใช้อยู่" : "ปิดอยู่"}</b> — เปิดใช้ข้อจำกัดเครือข่ายสำหรับพนักงาน <span className="text-xs text-ink-soft">(ปิด = ทุกคนใช้ได้ทุกที่ · เปิดได้เมื่อตั้ง Wi-Fi ครบแล้ว ต้องมี IP อย่างน้อย 1 รายการ)</span></span>
        </label>
        <div className="rounded-xl bg-cream px-4 py-3 text-sm flex flex-wrap items-center gap-3">
          <span>IP ของเครื่องคุณตอนนี้: <b className="font-mono">{myIp || "ไม่ทราบ"}</b></span>
          <span className="text-xs text-ink-soft">— ถ้าตอนนี้ต่อ Wi-Fi บริษัทอยู่ ให้คัดลอกเลขนี้ใส่ช่องด้านล่าง (ทำทีละ Wi-Fi ทั้ง 2 ตัว)</span>
        </div>
        <div className="space-y-2">
          {[...nets, { label: "", ip: "" }, ...(nets.length === 0 ? [{ label: "", ip: "" }] : [])].map((n, i) => (
            <div key={i} className="grid grid-cols-[1fr_220px] gap-2">
              <input name="net_label" defaultValue={n.label} className="input" placeholder={i === 0 ? "ชื่อ เช่น Wi-Fi โชว์รูม ชั้น 1" : "ชื่อเครือข่ายใหม่ (เว้นว่างถ้าไม่ใช้)"} />
              <input name="net_ip" defaultValue={n.ip} className="input font-mono" placeholder={i === 0 && !n.ip ? myIp || "เช่น 171.97.12.34" : "IP หรือ 171.97.12.0/24"} />
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3"><button className="btn-primary">บันทึกเครือข่าย</button><span className="text-xs text-ink-soft">ลบ: ล้างช่อง IP แล้วบันทึก · รองรับ IP เดี่ยว, ขึ้นต้น (171.97.12.) หรือ CIDR (/24)</span></div>
        <p className="text-[11px] text-ink-soft">หมายเหตุ: ถ้าอินเทอร์เน็ตบริษัทเป็น IP แบบเปลี่ยนได้ (Dynamic) เลขอาจเปลี่ยนเมื่อเราเตอร์รีสตาร์ท — พนักงานจะเห็นหน้า “ใช้ได้เฉพาะ Wi-Fi บริษัท” ให้ผู้บริหารเข้าหน้านี้แล้วอัปเดตเลขใหม่ (หรือขอ Fixed IP จากผู้ให้บริการเน็ต)</p>
      </form>

      <div className="grid lg:grid-cols-2 gap-6">
        <form action={saveLeaveTypes} className="card p-6 space-y-4">
          <h2 className="font-display font-bold">โควต้าการลา (วัน/ปี)</h2>
          {((lt ?? []) as LeaveType[]).map((t) => (
            <div key={t.code} className="flex items-center gap-3">
              <input type="hidden" name="code" value={t.code} />
              <span className="w-28 text-sm">{t.name_th}</span>
              <input name={`quota_${t.code}`} type="number" step="0.5" defaultValue={t.quota_days} className="input w-28" />
            </div>
          ))}
          <button className="btn-primary">บันทึก</button>
        </form>

        <section className="card p-6 space-y-4">
          <h2 className="font-display font-bold">วันหยุดบริษัท</h2>
          <form action={addHoliday} className="flex gap-2">
            <DateInput name="holiday_date" className="input w-44" required />
            <input name="name" className="input" placeholder="ชื่อวันหยุด" required />
            <button className="btn-outline whitespace-nowrap">เพิ่ม</button>
          </form>
          <ul className="divide-y divide-line text-sm">
            {holidays?.map((h) => (
              <li key={h.holiday_date} className="py-2 flex justify-between">
                <span>{fmtDate(h.holiday_date, { weekday: "short" })} · {h.name}</span>
                <form action={deleteHoliday.bind(null, h.holiday_date)}><button className="text-xs text-red">ลบ</button></form>
              </li>
            ))}
            {!holidays?.length && <li className="py-4 text-ink-soft text-center">ยังไม่ได้เพิ่มวันหยุด</li>}
          </ul>
        </section>
      </div>

      <section className="card p-6 space-y-4">
        <h2 id="users" className="font-display font-bold scroll-mt-4">บัญชีผู้ใช้</h2>
        <form action={addUser} className="grid sm:grid-cols-[1fr_1fr_auto_auto] gap-2">
          <input name="email" type="email" className="input" placeholder="อีเมล Gmail" required />
          <input name="display_name" className="input" placeholder="ชื่อที่แสดง" />
          <select name="role" className="input w-32"><option value="staff">พนักงาน</option><option value="admin">ผู้ดูแล</option></select>
          <button className="btn-outline">เพิ่มบัญชี</button>
        </form>
        <p className="text-xs text-ink-soft">บัญชีพนักงานปกติจะถูกสร้างจากหน้าทะเบียนพนักงาน — ที่นี่ใช้เพิ่มผู้ดูแลหรือบัญชีพิเศษ</p>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>อีเมล</th><th>ชื่อ</th><th>พนักงาน</th><th>บทบาท</th><th>สถานะ</th><th>ล็อกอินล่าสุด</th><th></th></tr></thead>
            <tbody>
              {(users as (AppUser & { employees: { first_name: string; last_name: string; emp_code: string } | null })[] | null)?.map((u) => {
                const isMe = u.id === session.appUser.id;
                const linked = new Set(((users ?? []) as { id: string; employee_id: string | null }[]).filter((x) => x.id !== u.id && x.employee_id).map((x) => x.employee_id));
                return (<Fragment key={u.id}>
                  <tr className={edit === u.id ? "bg-lavender/20" : ""}>
                    <td className="text-xs">{u.email}{isMe && <span className="badge-off ml-1">คุณ</span>}</td>
                    <td><AvatarUpload userId={u.id} url={u.avatar_url ?? null} name={u.display_name ?? (u.employees ? u.employees.first_name : "")} /></td>
                    <td className="text-xs">{u.employees ? `${u.employees.emp_code} ${u.employees.first_name}` : "—"}</td>
                    <td><span className={u.role === "admin" ? "badge-approved" : "badge-off"}>{u.role === "admin" ? "ผู้ดูแล" : (u.modules ?? []).length ? "จำกัดสิทธิ์" : "พนักงาน"}</span>{(u.modules ?? []).length > 0 && <div className="text-[10px] text-ink-soft mt-0.5">{(u.modules as string[]).map((k) => k === "payroll" ? "เงินเดือน" : MODULES.find((m) => m.key === k)?.name ?? k).join(" · ")}{u.read_only ? " · ดูอย่างเดียว" : ""}</div>}</td>
                    <td>{u.is_active ? <span className="badge-ok">ใช้งาน</span> : <span className="badge-rejected">ระงับ</span>}</td>
                    <td className="text-xs text-ink-soft">{u.auth_user_id ? fmtDateTime(u.last_login_at) : "ยังไม่เคย"}</td>
                    <td className="whitespace-nowrap">
                      <div className="flex gap-2 items-center">
                        <Link href={edit === u.id ? "/settings#users" : `/settings?edit=${u.id}#users`} className="text-xs font-semibold text-purple underline">{edit === u.id ? "ปิด" : "✎ แก้ไข"}</Link>
                        {!isMe && <form action={toggleUser.bind(null, u.id, !u.is_active)}><button className="text-xs text-red">{u.is_active ? "ระงับ" : "เปิดใช้"}</button></form>}
                      </div>
                    </td>
                  </tr>
                  {edit === u.id && (
                    <tr className="bg-lavender/20"><td colSpan={7}>
                      <form action={updateUser.bind(null, u.id)} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 py-2">
                        <div><label className="label">อีเมล (Gmail ที่ใช้ล็อกอิน)</label><input name="email" type="email" defaultValue={u.email} disabled={!!u.auth_user_id} className="input" />{u.auth_user_id && <p className="text-[11px] text-ink-soft mt-1">ล็อกอินแล้ว เปลี่ยนอีเมลไม่ได้</p>}</div>
                        <div><label className="label">ชื่อที่แสดง</label><input name="display_name" defaultValue={u.display_name ?? ""} className="input" /></div>
                        <div><label className="label">ผูกกับพนักงาน</label>
                          <select name="employee_id" defaultValue={u.employee_id ?? ""} className="input">
                            <option value="">— ไม่ผูก (บัญชีพิเศษ / บอท) —</option>
                            {((empList ?? []) as { id: string; emp_code: string; first_name: string; last_name: string }[]).map((e) => <option key={e.id} value={e.id} disabled={linked.has(e.id)}>{e.emp_code} {e.first_name} {e.last_name}{linked.has(e.id) ? " (ผูกบัญชีอื่นแล้ว)" : ""}</option>)}
                          </select></div>
                        <div><label className="label">บทบาท</label><select name="role" defaultValue={u.role} disabled={isMe} className="input"><option value="staff">พนักงาน</option><option value="admin">ผู้ดูแล</option></select></div>
                        <div><label className="label">สถานะ</label><select name="is_active" defaultValue={u.is_active ? "1" : "0"} disabled={isMe} className="input"><option value="1">ใช้งาน</option><option value="0">ระงับ</option></select>{isMe && <p className="text-[11px] text-ink-soft mt-1">บัญชีของคุณเอง เปลี่ยนบทบาท/สถานะไม่ได้</p>}</div>
                        {!isMe && <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-line bg-white p-3 space-y-2">
                          <div className="text-sm font-semibold">จำกัดสิทธิ์ (บัญชีพิเศษ เช่น สำนักงานบัญชี)</div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            <span className="text-ink-soft">เข้าได้เฉพาะ:</span>
                            {MODULES.filter((m) => !m.external && m.status === "live").map((m) => <label key={m.key} className="flex items-center gap-1.5"><input type="checkbox" name="modules" value={m.key} defaultChecked={(u.modules ?? []).includes(m.key)} className="accent-purple" /> {m.name}</label>)}
                            <label className="flex items-center gap-1.5"><input type="checkbox" name="modules" value="payroll" defaultChecked={(u.modules ?? []).includes("payroll")} className="accent-purple" /> เงินเดือน (HR)</label>
                          </div>
                          <p className="text-[11px] text-ink-soft">ไม่ติ๊กเลย = ใช้สิทธิ์ตามปกติ (ตามทีม/บทบาท)</p>
                          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                            <label className="flex items-center gap-1.5"><input type="checkbox" name="read_only" defaultChecked={!!u.read_only} className="accent-purple" /> ดูอย่างเดียว (แก้ไข/เพิ่ม/ลบไม่ได้)</label>
                            <label className="flex items-center gap-1.5"><input type="checkbox" name="can_see_cost" defaultChecked={!!u.can_see_cost} className="accent-purple" /> เห็นราคาทุน</label>
                          </div>
                        </div>}
                        <div className="flex items-end gap-2"><button className="btn-primary">บันทึก</button><Link href="/settings#users" className="btn-outline">ยกเลิก</Link></div>
                      </form>
                      {!isMe && !u.auth_user_id && <form action={deleteUser.bind(null, u.id)} className="pb-2"><button className="text-xs text-red underline">ลบบัญชีนี้ (ยังไม่เคยล็อกอิน — เพิ่มผิดลบได้)</button></form>}
                    </td></tr>
                  )}
                </Fragment>);
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
