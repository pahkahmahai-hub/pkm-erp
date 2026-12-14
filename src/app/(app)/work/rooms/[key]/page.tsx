import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Plus, Users } from "lucide-react";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { Header, type Crumb } from "@/components/ui";
import { TaskCard } from "@/components/work/TaskCard";
import { withUnread, TASK_SELECT, ensureRoutines, loadDirectory, fillEmployees, type DirEmp, roomRights, isFutureRoutine, userNames, userAvatars } from "@/lib/work/queries";
import { STATUS_TH, statusLabel, type Room, type RoomMember, type Task, type TaskStatus } from "@/lib/work/types";
import { RoomChat } from "./RoomChat";
import { markRoomRead, setRoomMember } from "../../actions";
import { RoomTabs } from "@/components/work/RoomTabs";
import type { ChatMessage } from "@/components/work/ChatBox";

export const dynamic = "force-dynamic";
const WORK: Crumb[] = [{ href: "/work", label: "งาน · ห้องหลัก" }];
const COLUMNS: TaskStatus[] = ["open", "in_progress", "returned", "done"];
const SW_COLUMNS: TaskStatus[] = ["open", "in_progress", "returned", "done", "prep", "shipped", "arrived"];   // อัพเข้าระบบเรียบร้อย → อยู่ในแท็บ "เสร็จแล้ว"

export default async function RoomPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ who?: string; history?: string; deleted?: string; tab?: string }> }) {
  const { key } = await params;
  const { who = "", history, deleted, tab = "tasks" } = await searchParams;
  const session = await getSession();
  const supabase = await createClient();
  await ensureRoutines(supabase);

  const { data: room } = await supabase.from("work_rooms").select("*").eq("key", key).maybeSingle();
  if (!room) notFound();
  const r = room as Room;
  const [{ data: members }, dir, { data: adminUsers }] = await Promise.all([
    supabase.from("work_room_members").select("*, employees(id, first_name, nickname, emp_code)").eq("room_id", r.id),
    loadDirectory(supabase),
    supabase.rpc("mentionable_admins"),
  ]);
  const mem = fillEmployees(members as RoomMember[], dir, "employee_id");
  // @mention targets: room members + admins (owners), label = nickname or first name
  const admins = ((adminUsers ?? []) as { user_id: string; employee_id: string | null; label: string }[]);
  const adminEmps = admins.filter((a) => a.employee_id).map((a) => dir.find((e) => e.id === a.employee_id) ?? null);
  // ผู้บริหารที่ไม่มีประวัติพนักงาน → @ ด้วยชื่อที่แสดงในระบบ (id = app_user id)
  const adminUserMembers = admins.filter((a) => !a.employee_id).map((a) => ({ employee_id: a.user_id, label: a.label.split(/\s+/)[0], first_name: "ผู้บริหาร", isUser: true }));
  const chatMembers = [...mem.map((m) => m.employees), ...adminEmps]
    .filter((e): e is DirEmp => !!e)
    .filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i)
    .map((e) => ({ employee_id: e.id, label: (e.nickname ?? e.first_name).replace(/\s+/g, ""), first_name: e.first_name }))
    .concat(adminUserMembers);
  if (!session.isAdmin && !mem.some((m) => m.employee_id === session.employee?.id) && !(await roomRights(supabase, r.id, false)).isMember) redirect("/work?denied=1");

  if (tab === "chat") {
    const { data: msgs } = await supabase.from("work_room_messages").select("*, app_users(display_name, email)").eq("room_id", r.id).order("created_at", { ascending: false }).limit(100);
    await markRoomRead(r.id);
    const muteRes = await supabase.from("work_room_mutes").select("room_id").eq("room_id", r.id).eq("user_id", session.appUser.id).maybeSingle();
    const muted = muteRes.error ? null : !!muteRes.data;   // null = ยังไม่ได้รัน 0069
    return (
      <div className="space-y-4">
        <Header crumbs={WORK} title={r.name} sub={r.description ?? undefined} action={<Link href={`/work/tasks/new?room=${r.key}`} className="btn-primary"><Plus size={16} /> สั่งงาน</Link>} />
        <RoomTabs roomKey={key} tab={tab === "chat" ? "chat" : "tasks"} />
        <RoomChat roomId={r.id} roomKey={r.key} initial={((msgs ?? []) as ChatMessage[]).reverse()} meId={session.appUser.id} members={chatMembers} names={await userNames(supabase)} avatars={await userAvatars(supabase)} muted={muted} canPinAll={session.isAdmin || mem.some((m) => m.employee_id === session.employee?.id && m.is_lead)} />
        <p className="text-xs text-ink-soft">สมาชิก: {mem.map((m) => (m.employees?.nickname ?? m.employees?.first_name) + (m.is_lead ? " ★" : "")).join(", ")} · พิมพ์ @ชื่อ เพื่อเอ่ยถึง แล้วกด “สั่งงานให้…” ใต้ข้อความเพื่อมอบหมายเป็นงานสั่ง</p>
      </div>
    );
  }

  let q = supabase.from("work_tasks").select(TASK_SELECT).eq("room_id", r.id);
  q = history ? q.in("status", ["accepted", "cancelled"]).order("reviewed_at", { ascending: false }).limit(200)
              : q.not("status", "in", "(accepted,cancelled)").order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(500);
  if (who) q = q.or(`assignee_id.eq.${who},co_assignee_ids.cs.{${who}}`);
  const { data } = await q;
  const tasks = fillEmployees(data as Task[], dir, "assignee_id").filter((t) => history || !isFutureRoutine(t));
  if (!history) await withUnread(supabase, tasks);   // งานประจำโชว์เฉพาะสัปดาห์นี้
  // ห้องที่มีงานประจำ: แยก "ใหม่" เป็น งานประจำ · รอเริ่ม / งานสั่ง · รอเริ่ม
  const splitNew = tasks.some((t) => t.routine_id);
  type BoardCol = { id: string; status: TaskStatus; label?: string; filter?: (t: Task) => boolean };
  const boardCols: BoardCol[] = (key === "sw-room" ? SW_COLUMNS : COLUMNS).flatMap((c): BoardCol[] =>
    c === "open" && splitNew
      ? [{ id: "open-routine", status: "open", label: "งานประจำ · รอเริ่ม", filter: (t) => !!t.routine_id }, { id: "open-assigned", status: "open", label: "งานสั่ง · รอเริ่ม", filter: (t) => !t.routine_id }]
      : [{ id: c, status: c }]);

  return (
    <div className="space-y-6">
      <Header crumbs={WORK} title={r.name} sub={r.description ?? undefined} action={<Link href={`/work/tasks/new?room=${r.key}`} className="btn-primary"><Plus size={16} /> สั่งงานในห้องนี้</Link>} />
      {deleted && <div className="rounded-xl bg-green/10 text-green text-sm px-4 py-3">ลบงานแล้ว</div>}
      <RoomTabs roomKey={key} tab={tab === "chat" ? "chat" : "tasks"} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="flex items-center gap-1 text-ink-soft"><Users size={14} /></span>
        <Link href={`/work/rooms/${key}${history ? "?history=1" : ""}`} className={!who ? "btn-primary py-1 px-3 text-xs" : "btn-outline py-1 px-3 text-xs"}>ทุกคน</Link>
        {mem.map((m) => (
          <span key={m.employee_id} className="inline-flex items-center">
            <Link href={`/work/rooms/${key}?who=${m.employee_id}${history ? "&history=1" : ""}`} className={who === m.employee_id ? "btn-primary py-1 px-3 text-xs" : "btn-outline py-1 px-3 text-xs"}>
              {m.employees?.nickname ?? m.employees?.first_name}{m.is_lead && " ★"}
            </Link>
            {session.isAdmin && <form action={setRoomMember.bind(null, r.id, m.employee_id, true, !m.is_lead)}><button className={`ml-0.5 h-6 w-6 rounded-full text-xs grid place-items-center ${m.is_lead ? "text-yellow bg-yellow/20" : "text-ink-soft/40 hover:text-yellow"}`} title={m.is_lead ? "ถอดจากหัวหน้าห้อง" : "ตั้งเป็นหัวหน้าห้อง (โอน/แก้งานของทุกคนในห้องได้)"}>★</button></form>}
          </span>
        ))}
        <span className="ml-auto flex gap-2">
          <Link href={`/work/rooms/${key}${who ? `?who=${who}` : ""}`} className={!history ? "btn-primary py-1 px-3 text-xs" : "btn-outline py-1 px-3 text-xs"}>ค้างอยู่</Link>
          <Link href={`/work/rooms/${key}?history=1${who ? `&who=${who}` : ""}`} className={history ? "btn-primary py-1 px-3 text-xs" : "btn-outline py-1 px-3 text-xs"}>เสร็จแล้ว</Link>
        </span>
      </div>

      {history ? (
        <div className="space-y-2">{tasks.map((t) => <TaskCard key={t.id} t={t} showRoom={false} />)}{!tasks.length && <div className="card p-6 text-center text-ink-soft text-sm">ยังไม่มีงานที่เสร็จ</div>}</div>
      ) : (
        <div className={key === "sw-room" ? "flex gap-3 overflow-x-auto pb-2 items-start" : `grid md:grid-cols-2 ${splitNew ? "xl:grid-cols-5" : "xl:grid-cols-4"} gap-4`}>
          {boardCols.map(({ id: colId, status: col, label, filter }) => {
            const list = tasks.filter((t) => t.status === col && (!filter || filter(t)));
            return (
              <div key={colId} className={`rounded-2xl border p-3 min-h-40 ${key === "sw-room" ? "w-[190px] shrink-0" : ""} ${col === "accepted" ? "bg-green/5 border-green/40" : "bg-white/60 border-line"}`}>
                <div className="flex items-center justify-between mb-2 px-1"><span className="font-semibold text-sm">{label ?? statusLabel(col, key)}{key === "sw-room" && ["prep", "shipped", "arrived"].includes(col) && <span className="ml-1 text-[10px] text-ink-soft">(ส่งห้าง)</span>}{col === "accepted" && <span className="ml-1 text-[10px] text-ink-soft">(7 วันล่าสุด)</span>}</span><span className="text-xs text-ink-soft">{list.length}</span></div>
                <div className="space-y-1.5">{list.map((t) => <TaskCard key={t.id} t={t} showRoom={false} compact />)}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

