import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/sales/PrintButton";
import { allowedEmployees, loadPersonalPerformance, parsePeriod } from "@/lib/work/performance";
import { fmtDateShort, todayBkk } from "@/lib/format";

export const dynamic = "force-dynamic";

const C = { purple: "#45286e", soft: "#6b6280", line: "#e6e0ef", lav: "#f1ecf8", green: "#16a34a", red: "#dc2626", yellow: "#b7791f" };

/** Performance Report รายคน — กดพิมพ์ / บันทึกเป็น PDF */
export default async function PerformanceReport({ searchParams }: { searchParams: Promise<{ p?: string; d?: string; emp?: string }> }) {
  const sp = await searchParams;
  const session = await getSession();
  const supabase = await createClient();
  const today = todayBkk();
  const { p, R } = parsePeriod(sp, today);
  const { dir, allowed } = await allowedEmployees(supabase, session);
  const emp = sp.emp && allowed.includes(sp.emp) ? sp.emp : session.employee?.id;
  if (!emp || !allowed.includes(emp)) notFound();
  const [perf, { data: e }] = await Promise.all([
    loadPersonalPerformance(supabase, emp, R, today),
    supabase.from("employees").select("emp_code, title, first_name, last_name, nickname, position").eq("id", emp).maybeSingle(),
  ]);
  const d = dir.find((x) => x.id === emp);
  const name = e ? `${e.title ?? ""}${e.first_name} ${e.last_name ?? ""}`.trim() : d?.first_name ?? "—";
  const nick = e?.nickname ?? d?.nickname;
  const box = (label: string, value: string, color: string, sub?: string) => (
    <div style={{ flex: 1, border: `1px solid ${C.line}`, borderRadius: 10, padding: "10px 12px", minWidth: 0 }}>
      <div style={{ fontSize: 11, color: C.soft }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color, fontFamily: "Montserrat, 'IBM Plex Sans Thai'" }}>{value}</div>
      {sub && <div style={{ fontSize: 10, color: C.soft }}>{sub}</div>}
    </div>
  );
  const th: React.CSSProperties = { textAlign: "left", padding: "6px 6px", borderBottom: `2px solid ${C.purple}`, fontSize: 11, color: C.purple, whiteSpace: "nowrap" };
  const td: React.CSSProperties = { padding: "5px 6px", borderBottom: `1px solid ${C.line}`, fontSize: 11, verticalAlign: "top" };
  return (
    <div style={{ background: "#f3f0f8", minHeight: "100vh", padding: 20, fontFamily: "'IBM Plex Sans Thai', sans-serif", color: "#1f1630" }}>
      <style>{`@media print { .noprint { display:none !important } body { background:#fff } .sheet { box-shadow:none !important; margin:0 !important } } @page { size: A4; margin: 12mm } tr { break-inside: avoid }`}</style>
      <PrintButton />
      <div className="sheet" style={{ background: "#fff", maxWidth: 800, margin: "12px auto", padding: "28px 32px", boxShadow: "0 2px 12px rgba(0,0,0,.08)", borderRadius: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: `3px solid ${C.purple}`, paddingBottom: 10 }}>
          <div>
            <div style={{ fontFamily: "Montserrat", fontWeight: 700, fontSize: 20, color: C.purple, letterSpacing: 1 }}>PERFORMANCE REPORT</div>
            <div style={{ fontSize: 13, color: C.soft }}>รายงานผลการปฏิบัติงาน · PAHKAHMAH (THAILAND) CO.,LTD.</div>
          </div>
          <div style={{ textAlign: "right", fontSize: 12 }}>
            <div style={{ fontWeight: 700 }}>{R.label}</div>
            <div style={{ color: C.soft }}>{fmtDateShort(R.start)} – {fmtDateShort(new Date(new Date(`${R.end}T00:00:00Z`).getTime() - 864e5).toISOString().slice(0, 10))}</div>
            <div style={{ color: C.soft, fontSize: 10 }}>ออกรายงาน {fmtDateShort(today)}</div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 24, margin: "14px 0", fontSize: 13 }}>
          <div><span style={{ color: C.soft }}>พนักงาน:</span> <b>{name}</b>{nick ? ` (${nick})` : ""}</div>
          {e?.emp_code && <div><span style={{ color: C.soft }}>รหัส:</span> {e.emp_code}</div>}
          {e?.position && <div><span style={{ color: C.soft }}>ตำแหน่ง:</span> {e.position}</div>}
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
          {box("งานที่เสร็จ (ตรวจรับแล้ว)", String(perf.done.length), C.purple)}
          {box("จำนวนที่เสร็จ", perf.qtyByUnit.length ? perf.qtyByUnit.map(([u, q]) => `${q.toLocaleString()} ${u}`).join(" · ") : "—", C.purple, "รวมจากช่องจำนวนในงาน")}
          {box("ส่งตรงเวลา", perf.pct === null ? "—" : `${perf.pct}%`, perf.pct === null ? C.soft : perf.pct >= 90 ? C.green : perf.pct >= 70 ? C.yellow : C.red, `ตรง ${perf.onTime} · ช้า ${perf.late} จาก ${perf.withDue} งานที่มีกำหนด`)}
        </div>
        <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
          {box("งานค้างอยู่ (ณ วันออกรายงาน)", String(perf.openCount), C.yellow)}
          {box("เลยกำหนด (ค้าง)", String(perf.overdueOpen), perf.overdueOpen ? C.red : C.green)}
          {box("ขอเลื่อนกำหนด (อนุมัติ)", String(perf.postponed), C.soft, "ในช่วงเวลานี้")}
        </div>

        {perf.byType.length > 0 && (<>
          <div style={{ fontWeight: 700, color: C.purple, margin: "4px 0 6px" }}>แยกตามประเภทงาน</div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 18 }}>
            <thead><tr><th style={th}>ประเภทงาน</th><th style={{ ...th, textAlign: "right" }}>จำนวนงาน</th><th style={{ ...th, textAlign: "right" }}>จำนวน (SKU/ชิ้น)</th></tr></thead>
            <tbody>{perf.byType.map(([k, v]) => <tr key={k}><td style={td}>{k}</td><td style={{ ...td, textAlign: "right" }}>{v.n}</td><td style={{ ...td, textAlign: "right" }}>{v.qty ? `${v.qty.toLocaleString()} ${v.unit}` : "—"}</td></tr>)}</tbody>
          </table>
        </>)}

        <div style={{ fontWeight: 700, color: C.purple, margin: "4px 0 6px" }}>รายการงานที่เสร็จ ({perf.done.length}){perf.done.some((t) => (t.done_images ?? []).length) ? <span style={{ fontWeight: 400, fontSize: 11, color: C.soft }}> · พร้อมรูปผลงานตอนจบงาน</span> : null}</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={th}>เลขที่</th><th style={th}>งาน</th><th style={th}>ห้อง</th><th style={th}>ประเภท / จำนวน</th><th style={th}>กำหนดส่ง</th><th style={th}>ส่งงาน</th><th style={th}>ผล</th></tr></thead>
          <tbody>
            {[...perf.done].sort((a, b) => a.finished.localeCompare(b.finished)).map((t) => (
              <tr key={t.id}>
                <td style={{ ...td, fontFamily: "monospace", whiteSpace: "nowrap" }}>#{t.task_no}</td>
                <td style={td}>{t.title}
                  {(t.done_images ?? []).length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {(t.done_images ?? []).slice(0, 6).map((m, i) => <img key={i} src={m.url} alt="" style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 6, border: `1px solid ${C.line}` }} />)}
                      {(t.done_images ?? []).length > 6 && <span style={{ fontSize: 10, color: C.soft, alignSelf: "center" }}>+{(t.done_images ?? []).length - 6} รูป</span>}
                    </div>
                  )}
                </td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{t.work_rooms?.name ?? ""}</td>
                <td style={td}>{t.work_type ? `${t.work_type}${t.work_qty ? ` · ${t.work_qty}` : ""}` : "—"}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{t.due_date ? fmtDateShort(t.due_date) : "—"}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDateShort(t.sent)}</td>
                <td style={{ ...td, whiteSpace: "nowrap", fontWeight: 600, color: t.onTime === null ? C.soft : t.onTime ? C.green : C.red }}>{t.onTime === null ? "—" : t.onTime ? "ทันเวลา" : "ช้า"}</td>
              </tr>
            ))}
            {!perf.done.length && <tr><td colSpan={7} style={{ ...td, textAlign: "center", color: C.soft, padding: 18 }}>ยังไม่มีงานที่ตรวจรับแล้วในช่วงนี้</td></tr>}
          </tbody>
        </table>

        <div style={{ fontSize: 10, color: C.soft, marginTop: 10 }}>หมายเหตุ: นับงานที่ตรวจรับแล้วในช่วงเวลานี้ (รวมงานที่เป็นผู้ร่วมงาน) · ทันเวลา = กดส่งงานภายในวันกำหนดส่ง · จำนวน SKU/ชิ้น มาจากช่อง “ประเภทงาน + จำนวน” ที่กรอกตอนสั่งงาน</div>

        <div style={{ display: "flex", justifyContent: "space-around", marginTop: 44, fontSize: 12, textAlign: "center" }}>
          {["พนักงาน", "หัวหน้างาน", "ผู้บริหาร"].map((r) => <div key={r}><div style={{ borderBottom: "1px dotted #888", width: 170, height: 28 }} /><div style={{ marginTop: 4 }}>{r}</div><div style={{ color: C.soft, fontSize: 10 }}>วันที่ ____/____/______</div></div>)}
        </div>
      </div>
    </div>
  );
}
