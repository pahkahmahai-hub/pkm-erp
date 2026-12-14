import { pp36Vat } from "@/lib/expenses/types";
import { thaiBaht } from "@/lib/sales/types";
import type { Pp36Row } from "@/lib/expenses/pp36";

const fmt = (n: number) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TH_M = ["", "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const thLong = (d: string | null) => { if (!d) return ""; const [y, m, dd] = d.split("-").map(Number); return `${dd} ${TH_M[m]} ${y + 543}`; };

function Digits({ v, n, groups }: { v?: string | null; n?: number; groups?: number[] }) {
  const d = (v ?? "").replace(/\D/g, "").split("");
  const g = groups ?? [n ?? d.length];
  let k = 0;
  return <span className="tin">{g.map((len, gi) => <span key={gi} className="tg">{gi > 0 && <span className="dash" />}<span className="grp">{Array.from({ length: len }, (_, j) => <span key={j} className="dg">{d[k++] ?? ""}</span>)}</span></span>)}</span>;
}
const Chk = ({ on }: { on: boolean }) => <span className="chk">{on ? "✓" : ""}</span>;
const Amt = ({ v }: { v: number | null }) => { const s = v == null ? ["", ""] : fmt(v).split("."); return <span className="amt"><span className="b">{s[0]}</span><span className="s">{s[1]}</span></span>; };

export function Pp36Sheet({ r }: { r: Pp36Row }) {
  const co = r.companies; const base = Number(r.net_before_vat); const vat = pp36Vat(base);
  const branch = (co.branch ?? "").includes("ใหญ่") || !co.branch ? "00000" : (co.branch.match(/\d+/)?.[0] ?? "").padStart(5, "0");
  return (
    <div className="sheet">
      <div className="top"><div className="code">ภ.พ.36</div>
        <div className="ttl"><div className="h">แบบนำส่งภาษีมูลค่าเพิ่ม</div><div className="s">ตามมาตรา 83/5 มาตรา 83/6 หรือมาตรา 83/7 แห่งประมวลรัษฎากร</div></div>
        <div className="kind"><div><Chk on /> ยื่นปกติ</div><div><Chk on={false} /> ยื่นเพิ่มเติมครั้งที่ <span className="dot w40" /></div></div></div>

      <div className="box"><div className="sec">ผู้นำส่งภาษี</div>
        <div className="ln"><b>เลขประจำตัวผู้เสียภาษีอากร</b><Digits v={co.tax_id} groups={[1, 4, 5, 2, 1]} /><b style={{ marginLeft: 14 }}>สาขาที่</b><Digits v={branch} n={5} /></div>
        <div className="ln"><b>ชื่อ</b><span className="fill">{co.name_th}</span></div>
        <div className="ln"><b>ที่อยู่</b><span className="fill">{co.address_th}</span></div>
        <div className="ln"><b>โทรศัพท์</b><span className="fill w200">{co.phone ?? co.mobile ?? ""}</span></div>
      </div>

      <div className="box"><div className="sec">มีหน้าที่นำส่งภาษีมูลค่าเพิ่มในกรณี</div>
        <div className="ln"><Chk on /> <b>(1) จ่ายเงินค่าซื้อสินค้าหรือค่าบริการ</b> ให้แก่ผู้ประกอบการ ดังนี้</div>
        <div className="ind">
          <div className="ln"><b>ชื่อผู้ประกอบการ</b><span className="fill">{r.supplier_name}</span></div>
          <div className="ln"><b>ที่อยู่ / ประเทศ</b><span className="fill">{[r.supplier_address, r.pp36_country].filter(Boolean).join(" · ")}</span></div>
          <div className="ln"><b>เลขที่ใบแจ้งหนี้ / Invoice</b><span className="fill w160">{r.bill_no ?? ""}</span><b>ลงวันที่</b><span className="fill w160">{thLong(r.bill_date)}</span></div>
          <div className="ln"><b>วันที่จ่ายเงิน</b><span className="fill w200">{thLong(r.paid_date)}</span>{r.pp36_currency && <><b>ตาม Invoice</b><span className="fill">{fmt(Number(r.pp36_fx_amount ?? 0))} {r.pp36_currency} × {Number(r.pp36_fx_rate ?? 0)} บาท</span></>}</div>
          <div className="ln"><b>ค่าบริการ</b><span className="fill">{r.description ?? ""}</span></div>
          <div className="opts">
            <div><Chk on={false} /> ผู้ประกอบการที่อยู่นอกราชอาณาจักรที่เข้ามาประกอบกิจการในราชอาณาจักรเป็นการชั่วคราว และไม่ได้จดทะเบียนภาษีมูลค่าเพิ่ม</div>
            <div><Chk on /> ผู้ประกอบการที่ได้ให้บริการในต่างประเทศ และได้มีการใช้บริการนั้นในราชอาณาจักร</div>
            <div><Chk on={false} /> อื่นๆ (ระบุ) <span className="dot w200" /></div>
          </div>
        </div>
        <div className="ln"><Chk on={false} /> (2) รับโอนสินค้าหรือรับโอนสิทธิในบริการที่ได้รับอัตราภาษีร้อยละ 0</div>
        <div className="ln"><Chk on={false} /> (3) ขายทอดตลาดทรัพย์สินของผู้ประกอบการจดทะเบียน</div>
      </div>

      <div className="box"><div className="sec">การคำนวณภาษี</div>
        <table className="calc"><thead><tr><th /><th>บาท</th><th>สต.</th></tr></thead><tbody>
          <tr><td>1. จำนวนเงินที่จ่าย</td><td colSpan={2}><Amt v={base} /></td></tr>
          <tr><td>2. ภาษีมูลค่าเพิ่มที่ต้องนำส่ง (ร้อยละ 7 ของ 1.)<div className="words">({thaiBaht(vat)})</div></td><td colSpan={2}><Amt v={vat} /></td></tr>
          <tr><td>3. เงินเพิ่ม (ถ้ามี)</td><td colSpan={2}><Amt v={null} /></td></tr>
          <tr><td>4. เบี้ยปรับ (ถ้ามี)</td><td colSpan={2}><Amt v={null} /></td></tr>
          <tr className="tot"><td>5. รวมภาษีที่ต้องชำระ (2. + 3. + 4.)<div className="words">({thaiBaht(vat)})</div></td><td colSpan={2}><Amt v={vat} /></td></tr>
        </tbody></table>
      </div>

      <div className="sign">
        <div>ข้าพเจ้าขอรับรองว่า รายการที่แจ้งไว้ข้างต้นนี้ เป็นรายการที่ถูกต้องและครบถ้วนทุกประการ</div>
        <div className="sl">ลงชื่อ <span className="dot w220" /> ผู้นำส่ง</div>
        <div className="sl">( <span className="dot w220">{co.signer_name ?? ""}</span> )</div>
        <div className="sl">ตำแหน่ง <span className="dot w160" /> ยื่นวันที่ <span className="dot w40" /> เดือน <span className="dot w90" /> พ.ศ. <span className="dot w50" /></div>
      </div>
      <div className="foot">{r.exp_no} · พิมพ์จาก PKM ERP เพื่อใช้กรอก/ประกอบการยื่นแบบ ภ.พ.36 — ยื่นภายใน 7 วันนับแต่วันสิ้นเดือนที่จ่ายเงิน (ยื่นทางอินเทอร์เน็ตได้ถึงวันที่ 15)</div>
    </div>
  );
}


export function Pp36Styles() {
  return (
    <>
      <style>{`
        @page{size:A4;margin:8mm 9mm}
        body{font-family:Sarabun,sans-serif;color:#000;margin:0;background:#eee;font-size:12.4px;line-height:1.45}
        .sheet{width:210mm;background:#fff;margin:8mm auto;padding:9mm 10mm;box-sizing:border-box}
        @media print{body{background:#fff}.sheet{margin:0;width:auto;padding:0}.sheet+.sheet{break-before:page}.noprint{display:none!important}}
        .top{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:10px;border:1.6px solid #000;border-radius:6px;padding:6px 10px}
        .code{font-size:22px;font-weight:700;border:1.4px solid #000;border-radius:6px;padding:2px 10px}
        .ttl{text-align:center} .ttl .h{font-size:18px;font-weight:700} .ttl .s{font-size:12px}
        .kind{font-size:12px;line-height:1.8}
        .box{border:1.2px solid #000;border-radius:6px;padding:5px 10px 7px;margin-top:6px}
        .sec{font-weight:700;font-size:13px;margin-bottom:2px;text-decoration:underline}
        .ln{display:flex;align-items:flex-end;gap:6px;margin-top:4px;flex-wrap:nowrap}
        .ln b{font-weight:600;white-space:nowrap}
        .fill{flex:1;min-width:0;border-bottom:1px dotted #000;padding:0 4px;min-height:17px}
        .w160{flex:0 0 160px} .w200{flex:0 0 200px}
        .dot{display:inline-block;border-bottom:1px dotted #000;min-height:15px;vertical-align:bottom;text-align:center} .w40{width:40px} .w50{width:50px} .w90{width:90px} .w160{width:160px} .w200{width:200px} .w220{width:220px}
        .ind{margin-left:22px}
        .opts{margin-top:5px;line-height:1.75}
        .chk{display:inline-grid;place-items:center;width:13px;height:13px;border:1px solid #000;font-size:11px;line-height:1;margin-right:5px;font-weight:700;vertical-align:-2px}
        .tin{display:inline-flex;align-items:center;margin-left:4px} .tg{display:inline-flex;align-items:center}
        .grp{display:inline-flex;border:1px solid #000;height:18px} .dg{width:13px;display:grid;place-items:center;font-size:11.5px} .dg+.dg{border-left:1px dotted #000}
        .dash{display:inline-block;width:5px;border-top:1px solid #000}
        .calc{width:100%;border-collapse:collapse;margin-top:2px} .calc th{font-size:11px;font-weight:600;text-align:center} .calc th:first-child{width:auto}
        .calc td{padding:4px 4px;border-bottom:1px dotted #999;vertical-align:top} .calc td:nth-child(2){width:190px}
        .amt{display:grid;grid-template-columns:1fr 38px;border:1px solid #000;height:20px} .amt .b{text-align:right;padding-right:6px;border-right:1px solid #000;font-weight:600} .amt .s{text-align:center;font-weight:600}
        .words{font-size:11.5px;color:#222;margin-top:1px}
        .tot td{font-weight:700;border-bottom:none}
        .sign{margin-top:10px;text-align:center;line-height:2.1}
        .sl{margin-top:2px}
        .foot{margin-top:10px;font-size:10px;color:#555;border-top:1px solid #ccc;padding-top:4px}
      `}</style>
    </>
  );
}
