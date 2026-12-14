import type { Company } from "@/lib/sales/types";
import type { WhtCertificate } from "@/lib/expenses/types";
import { thaiBaht } from "@/lib/sales/types";
import { PrintButton } from "@/components/sales/PrintButton";

const fmt0 = (n: number) => Math.trunc(Number(n)).toLocaleString("en-US");
const sat = (n: number) => String(Math.round((Number(n) - Math.trunc(Number(n))) * 100)).padStart(2, "0");
const dparts = (s: string) => { const d = new Date(s + "T00:00:00"); return [String(d.getDate()).padStart(2, "0"), String(d.getMonth() + 1).padStart(2, "0"), String(d.getFullYear())]; };
const dmy = (s: string) => dparts(s).join("/");

/** ข้อบนฟอร์ม 50 ทวิ (ตามประกาศกรมสรรพากร) */
export const WHT_ROWS: { row: number; label: string }[] = [
  { row: 1, label: "1. เงินเดือน ค่าจ้าง เบี้ยเลี้ยง โบนัส ฯลฯ ตามมาตรา 40 (1)" },
  { row: 2, label: "2. ค่าธรรมเนียม ค่านายหน้า ฯลฯ ตามมาตรา 40 (2)" },
  { row: 3, label: "3. ค่าแห่งลิขสิทธิ์ ฯลฯ ตามมาตรา 40 (3)" },
  { row: 4, label: "4. (ก) ดอกเบี้ย ฯลฯ ตามมาตรา 40 (4) (ก)  (ข) เงินปันผล เงินส่วนแบ่งกำไร ฯลฯ ตามมาตรา 40 (4) (ข)" },
  { row: 5, label: "5. การจ่ายเงินได้ที่ต้องหักภาษี ณ ที่จ่าย ตามคำสั่งกรมสรรพากรที่ออกตามมาตรา 3 เตรส เช่น รางวัล ส่วนลดหรือประโยชน์ใดๆ เนื่องจากการส่งเสริมการขาย รางวัลในการประกวด การแข่งขัน การชิงโชค ค่าแสดงของนักแสดงสาธารณะ ค่าจ้างทำของ ค่าโฆษณา ค่าเช่า ค่าขนส่ง ค่าบริการ ค่าเบี้ยประกันวินาศภัย ฯลฯ" },
  { row: 6, label: "6. อื่น ๆ (ระบุ)" },
];
export const PAYER_CONDITIONS = ["(1) หัก ณ ที่จ่าย", "(2) ออกให้ตลอดไป", "(3) ออกให้ครั้งเดียว", "(4) อื่น ๆ"];

/** ช่องเลขประจำตัว 13 หลัก แบ่งกลุ่ม 1-4-5-2-1 (เหมือนแบบฟอร์มกรมสรรพากร) */
function Tin({ v, groups = [1, 4, 5, 2, 1] }: { v?: string | null; groups?: number[] }) {
  const d = (v ?? "").replace(/\D/g, "").split("");
  let k = 0;
  return (
    <span className="tin">
      {groups.map((g, gi) => (
        <span key={gi} className="tg">
          {gi > 0 && <span className="dash" />}
          <span className="grp">{Array.from({ length: g }, (_, j) => <span key={j} className="dg">{d[k++] ?? ""}</span>)}</span>
        </span>
      ))}
    </span>
  );
}

/** แถวในตารางเงินได้: ข้อความซ้าย + ช่องวันที่ / เงิน (บาท|สต.) / ภาษี (บาท|สต.) ที่มีเส้นประให้กรอก */
function Row({ label, indent = 0, entry = false, v }: { label: React.ReactNode; indent?: number; entry?: boolean; v?: { d: string; a: number; t: number } | null }) {
  return (
    <div className="tr">
      <div className="lb" style={{ paddingLeft: 8 + indent * 18 }}>{label}</div>
      <div className={`cd ${entry ? "en" : ""}`}>{v?.d ?? ""}</div>
      <div className={`cb ${entry ? "en" : ""}`}>{v ? fmt0(v.a) : ""}</div>
      <div className={`cs ${entry ? "en" : ""}`}>{v ? sat(v.a) : ""}</div>
      <div className={`cb ${entry ? "en" : ""}`}>{v ? fmt0(v.t) : ""}</div>
      <div className={`cs ${entry ? "en" : ""}`}>{v ? sat(v.t) : ""}</div>
    </div>
  );
}

/** bare = เฉพาะตัวใบ (ใช้ในหน้าพิมพ์รวม — ใบแรกใส่ style/ปุ่มพิมพ์ ใบถัดไป bare) */
export function WhtSheet({ c, co, bare = false, title }: { c: WhtCertificate; co: Company; bare?: boolean; title?: string }) {
  const sigSrc = co.signature_path ?? (co.code === "PKM" ? "/brand/pkm-signature.png" : null);
  const stampSrc = co.stamp_path ?? (co.code === "PKM" ? "/brand/pkm-stamp.png" : null);
  const chk = (on: boolean) => <span className={`chk ${on ? "on" : ""}`}>{on ? "✓" : ""}</span>;
  const v = (r: number) => (r === c.income_row ? { d: dmy(c.pay_date), a: Number(c.income_amount), t: Number(c.wht_amount) } : null);
  const [dd, mm, yy] = dparts(c.pay_date);
  const isPnd1 = c.form === "pnd1" || c.form === "pnd1a";
  const forms: [string, boolean][] = [["(1) ภ.ง.ด.1ก", isPnd1], ["(2) ภ.ง.ด.1ก พิเศษ", false], ["(3) ภ.ง.ด.2", false], ["(4) ภ.ง.ด.3", c.form === "pnd3"], ["(5) ภ.ง.ด.2ก", false], ["(6) ภ.ง.ด.3ก", false], ["(7) ภ.ง.ด.53", c.form === "pnd53"]];

  return (
    <>
      {!bare && <>
      <title>{title ?? c.cert_no}</title>
      <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <style>{`
        @page{size:A4;margin:6mm 7mm}
        body{font-family:Sarabun,sans-serif;color:#000;margin:0;background:#eee;font-size:11.2px;line-height:1.36}
        .sheet{width:210mm;background:#fff;margin:8mm auto;padding:7mm 8mm;box-sizing:border-box}
        .frame{box-sizing:border-box;width:100%}
        @media print{body{background:#fff}.sheet{margin:0;width:100%;min-height:0;padding:0 1.5px 0 0}.noprint{display:none!important}.sheet+.sheet{break-before:page;page-break-before:always}}
        body[data-sig="0"] .sigimg, body[data-stamp="0"] .stampimg{display:none}
        .copies{display:grid;grid-template-columns:auto 1fr;gap:0 14px;font-size:9.8px;margin:0 0 3px 2px} .copies b{font-weight:700}
        .frame{border:1.6px solid #000;padding:6px 8px 8px}
        .head{display:grid;grid-template-columns:1fr auto 1fr;align-items:end}
        .head h1{font-size:17.5px;font-weight:700;margin:0;text-align:center;line-height:1.25} .head .s{font-size:12.5px;text-align:center}
        .head .no{font-size:12px;justify-self:end;line-height:1.55} .head .no span{display:inline-block;min-width:110px;border-bottom:1px dotted #000;text-align:center;font-size:10.5px}
        .box{border:1.2px solid #000;border-radius:6px;padding:3px 8px;margin-top:4px;box-sizing:border-box}
        .ln{display:flex;align-items:flex-end;gap:6px;white-space:nowrap}
        .ln b{font-size:11px}
        .fill{flex:1;min-width:0;border-bottom:1px dotted #000;padding:0 3px;min-height:14px;white-space:normal;overflow:hidden}
        .hint{font-size:8px;margin-left:24px;line-height:1.2;margin-bottom:2px}
        .tin{display:inline-flex;align-items:center;vertical-align:middle;margin-left:4px} .tg{display:inline-flex;align-items:center}
        .grp{display:inline-flex;border:1px solid #000;height:16px} .dg{width:11px;display:grid;place-items:center;font-size:10.2px} .dg+.dg{border-left:1px dotted #000}
        .dash{display:inline-block;width:5px;border-top:1px solid #000}
        .chk{display:inline-grid;place-items:center;width:12px;height:12px;border:1px solid #000;font-size:10px;line-height:1;margin-right:5px;font-weight:700}
        .forms{display:grid;grid-template-columns:repeat(4,auto);gap:2px 18px;align-items:center}
        .seq{display:inline-block;width:84px;height:18px;border:1px solid #000;vertical-align:middle;margin:0 6px}
        .wtbl{border:1.2px solid #000;border-radius:6px;margin-top:4px;overflow:hidden}
        .th,.tr{display:grid;grid-template-columns:1fr 96px 84px 18px 70px 18px}
        .th>div{font-weight:700;text-align:center;font-size:11.3px;line-height:1.2;padding:3px 2px;border-bottom:1.3px solid #000;display:grid;place-items:center}
        .th>div+div{border-left:1.3px solid #000} .th .sp{grid-column:span 2}
        .tr>div{padding:0 3px;min-height:16.6px;font-size:11.2px;line-height:1.3} .tr .lb{padding-right:8px}
        .tr>div:nth-child(n+2){border-left:1.3px solid #000;text-align:right;display:flex;align-items:flex-end;justify-content:flex-end}
        .tr .cd{justify-content:center!important} .tr .cs{border-left:1px solid #000!important;justify-content:flex-start!important;padding-left:2px}
        .tr .en{border-bottom:1px dotted #000}
        .tot{display:grid;grid-template-columns:1fr 84px 18px 70px 18px;border-top:1.3px solid #000}
        .tot>div{padding:3px 4px;text-align:right;font-weight:600} .tot .lb2{font-weight:700;font-size:11.5px;padding-right:10px}
        .tot .n{border:1.3px solid #000;border-top:0} .tot .n+.n{border-left:1px solid #000}
        .words{padding:3px 10px 4px;border-top:1.3px solid #000}
        .foot{display:grid;grid-template-columns:24% 1fr;gap:6px;margin-top:5px}
        .warn{display:grid;grid-template-columns:auto 1fr;gap:6px;font-size:10.4px;line-height:1.7}
        .cert{position:relative;padding:4px 10px 6px} .cert .t{margin-left:30px}
        .sigline{display:flex;justify-content:flex-start;align-items:flex-end;margin:34px 0 0 40px;gap:4px;position:relative;width:max-content}
        .sigline .dots{display:inline-block;width:190px;border-bottom:1px dotted #000}
        .sigimg{position:absolute;left:50%;bottom:2px;transform:translateX(-60%);height:46px}
        .stampimg{position:absolute;right:10px;top:30px;height:66px}
        .date{text-align:center;margin-top:6px;width:max-content;margin-left:96px} .date span{display:inline-block;border-bottom:1px dotted #000;min-width:44px;text-align:center}
        .note{font-size:9.6px;margin-top:6px;display:grid;grid-template-columns:auto 1fr;gap:0 14px}
      `}</style>
      <PrintButton hasSignature={!!sigSrc} hasStamp={!!stampSrc} />
      </>}
      <div className="sheet">
        <div className="copies"><b>ฉบับที่ 1</b><span>(สำหรับผู้ถูกหักภาษี ณ ที่จ่าย ใช้แนบพร้อมกับแบบแสดงรายการภาษี)</span><b>ฉบับที่ 2</b><span>(สำหรับผู้ถูกหักภาษี ณ ที่จ่าย เก็บไว้เป็นหลักฐาน)</span></div>
        <div className="frame">
          <div className="head">
            <div />
            <div><h1>หนังสือรับรองการหักภาษี ณ ที่จ่าย</h1><div className="s">ตามมาตรา 50 ทวิแห่งประมวลรัษฎากร</div></div>
            <div className="no">เล่มที่ <span></span><br />เลขที่ <span>{c.cert_no}</span></div>
          </div>

          <div className="box">
            <div className="ln"><b>ผู้มีหน้าที่หักภาษี ณ ที่จ่าย : -</b><span style={{ marginLeft: "auto" }}><b>เลขประจำตัวผู้เสียภาษีอากร (13หลัก)*</b><Tin v={co.tax_id} /></span></div>
            <div className="ln" style={{ marginTop: 3 }}><b>ชื่อ</b><span className="fill">{co.name_th}{co.branch ? ` (${co.branch})` : ""}</span><b>เลขประจำตัวผู้เสียภาษีอากร</b><Tin groups={[1, 4, 4, 1]} /></div>
            <div className="hint">(ให้ระบุว่าเป็น บุคคล นิติบุคคล บริษัท สมาคม หรือคณะบุคคล)</div>
            <div className="ln"><b>ที่อยู่</b><span className="fill">{co.address_th}</span></div>
            <div className="hint">(ให้ระบุ ชื่ออาคาร/หมู่บ้าน ห้องเลขที่ ชั้นที่ เลขที่ ตรอก/ซอย หมู่ที่ ถนน ตำบล/แขวง อำเภอ/เขต จังหวัด)</div>
          </div>

          <div className="box">
            <div className="ln"><b>ผู้ถูกหักภาษี ณ ที่จ่าย : -</b><span style={{ marginLeft: "auto" }}><b>เลขประจำตัวผู้เสียภาษีอากร (13หลัก)*</b><Tin v={c.payee_tax_id} /></span></div>
            <div className="ln" style={{ marginTop: 3 }}><b>ชื่อ</b><span className="fill">{c.payee_name}{c.payee_branch ? ` (${c.payee_branch})` : ""}</span><b>เลขประจำตัวผู้เสียภาษีอากร</b><Tin groups={[1, 4, 4, 1]} /></div>
            <div className="hint">(ให้ระบุว่าเป็น บุคคล นิติบุคคล บริษัท สมาคม หรือคณะบุคคล)</div>
            <div className="ln"><b>ที่อยู่</b><span className="fill">{c.payee_address ?? ""}</span></div>
            <div className="hint">(ให้ระบุ ชื่ออาคาร/หมู่บ้าน ห้องเลขที่ ชั้นที่ เลขที่ ตรอก/ซอย หมู่ที่ ถนน ตำบล/แขวง อำเภอ/เขต จังหวัด)</div>
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "0 10px", alignItems: "start", marginTop: 3 }}>
              <div>
                <div className="ln"><b>ลำดับที่</b><span className="seq" /><span>ในแบบ</span></div>
                <div style={{ fontSize: 7.6, lineHeight: 1.2, marginTop: 2 }}>(ให้สามารถอ้างอิงหรือสอบยันกันได้ระหว่างลำดับที่ตาม<br />หนังสือรับรองฯ กับแบบยื่นรายการภาษีหักที่จ่าย)</div>
              </div>
              <div className="forms" style={{ paddingTop: 3 }}>{forms.map(([t, on]) => <span key={t} style={{ whiteSpace: "nowrap" }}>{chk(on)}{t}</span>)}</div>
            </div>
          </div>

          <div className="wtbl">
            <div className="th"><div>ประเภทเงินได้พึงประเมินจ่าย</div><div>วัน เดือน<br />หรือปีภาษี ที่จ่าย</div><div className="sp">จำนวนเงินที่จ่าย</div><div className="sp">ภาษีที่หัก<br />และนำส่งไว้</div></div>
            <div style={{ height: 4 }} className="tr"><div /><div /><div /><div /><div /><div /></div>
            <Row entry label={WHT_ROWS[0].label} v={v(1)} />
            <Row entry label={WHT_ROWS[1].label} v={v(2)} />
            <Row entry label={WHT_ROWS[2].label} v={v(3)} />
            <Row entry label="4. (ก) ดอกเบี้ย ฯลฯ ตามมาตรา 40 (4)(ก)" v={v(4)} />
            <Row indent={1} label="(ข) เงินปันผล เงินส่วนแบ่งกำไร ฯลฯ ตามมาตรา 40 (4)(ข)" />
            <Row indent={2} label={<>(1) กรณีผู้ได้รับเงินปันผลได้รับเครดิตภาษี โดยจ่ายจากกำไรสุทธิของ<br /><span style={{ paddingLeft: 22 }}>กิจการที่ได้ต้องเสียภาษีเงินได้นิติบุคคลในอัตรา ดังนี้</span></>} />
            {["(1.1) อัตราร้อยละ 30 ของกำไรสุทธิ", "(1.2) อัตราร้อยละ 25 ของกำไรสุทธิ", "(1.3) อัตราร้อยละ 20 ของกำไรสุทธิ", "(1.4) อัตราอื่นๆ (ระบุ) .....................ของกำไรสุทธิ"].map((t) => <Row key={t} entry indent={3} label={t} />)}
            <Row indent={2} label="(2) กรณีผู้ได้รับเงินปันผลไม่ได้รับเครดิตภาษีเนื่องจากจ่ายจาก" />
            <Row entry indent={3} label="(2.1) กำไรสุทธิของกิจการที่ได้รับยกเว้นภาษีเงินได้นิติบุคคล" />
            <Row entry indent={3} label={<>(2.2) เงินปันผลหรือส่วนแบ่งของกำไรที่ได้รับยกเว้นไม่ต้องนำมารวม<br /><span style={{ paddingLeft: 30 }}>คำนวณเป็นรายได้เพื่อเสียภาษีเงินได้นิติบุคคล</span></>} />
            <Row entry indent={3} label={<>(2.3) กำไรสุทธิที่ได้หักผลขาดทุนสุทธิยกมาไม่เกิน 5 ปีก่อนรอบระยะ<br /><span style={{ paddingLeft: 30 }}>เวลาบัญชีปีปัจจุบัน</span></>} />
            <Row entry indent={3} label="(2.4) กำไรที่รับรู้ทางบัญชีโดยวิธีส่วนได้เสีย (equity method)" />
            <Row entry indent={3} label="(2.5) อื่นๆ (ระบุ) ..........................................................................." />
            <Row entry v={v(5)} label={<>5. การจ่ายเงินได้ที่ต้องหักภาษี ณ ที่จ่ายตามคำสั่งกรมสรรพากรที่ออกตาม มาตรา 3 เตรส เช่น รางวัล ส่วนลดหรือประโยชน์ใดๆ เนื่องจากการส่งเสริมการขาย รางวัลในการประกวด การแข่งขัน การชิงโชค ค่าแสดงของนักแสดงสาธารณะ ค่าจ้างทำของ ค่าโฆษณา ค่าเช่า ค่าขนส่ง ค่าบริการ ค่าเบี้ยประกันวินาศภัย ฯลฯ{c.income_row === 5 && c.income_type ? <> <b>({c.income_type})</b></> : null}</>} />
            <Row entry v={v(6)} label={<>6. อื่นๆ (ระบุ) {c.income_row === 6 && c.income_type ? <b>{c.income_type}</b> : "................................................................................."}</>} />
            <div className="tr" style={{ minHeight: 8 }}><div /><div /><div /><div /><div /><div /></div>
            <div className="tot">
              <div className="lb2">รวมเงินที่จ่ายและภาษีที่หักนำส่ง</div>
              <div className="n">{fmt0(c.income_amount)}</div><div className="n" style={{ textAlign: "left" }}>{sat(c.income_amount)}</div>
              <div className="n">{fmt0(c.wht_amount)}</div><div className="n" style={{ textAlign: "left" }}>{sat(c.wht_amount)}</div>
            </div>
            <div className="words"><b style={{ fontSize: 11.5 }}>รวมเงินภาษีที่หักนำส่ง</b> (ตัวอักษร) <span style={{ marginLeft: 6 }}>({thaiBaht(Number(c.wht_amount))})</span></div>
          </div>

          <div className="box" style={{ fontSize: 9.8 }}><b style={{ fontSize: 11 }}>เงินที่จ่ายเข้า</b> &nbsp;กบข./กสจ./กองทุนสงเคราะห์ครูโรงเรียนเอกชน.............................บาท &nbsp; กองทุนประกันสังคม{c.sso_amount ? <b style={{ borderBottom: "1px dotted #000", padding: "0 8px" }}>{Number(c.sso_amount).toLocaleString("en-US", { minimumFractionDigits: 2 })}</b> : ".............................."}บาท &nbsp; กองทุนสำรองเลี้ยงชีพ.........................บาท</div>
          <div className="box"><div className="ln" style={{ gap: 0 }}><b style={{ width: 104 }}>ผู้จ่ายเงิน</b>{PAYER_CONDITIONS.map((p, i) => <span key={p} style={{ marginRight: 26, display: "inline-flex", alignItems: "center" }}>{chk(c.payer_condition === i + 1)}{i === 3 ? "(4) อื่นๆ (ระบุ)" : p}</span>)}<span className="fill" style={{ marginLeft: -26 }} /></div></div>

          <div className="foot">
            <div className="box warn" style={{ marginTop: 0 }}><b>คำเตือน</b><span>ผู้มีหน้าที่ออกหนังสือรับรองการหักภาษี ณ ที่จ่าย ฝ่าฝืนไม่ปฏิบัติตามมาตรา 50 ทวิ แห่งประมวลรัษฎากร ต้องรับโทษทางอาญาตามมาตรา 35 แห่งประมวลรัษฎากร</span></div>
            <div className="box cert" style={{ marginTop: 0 }}>
              <div className="t">ขอรับรองว่าข้อความและตัวเลขดังกล่าวข้างต้นถูกต้องตรงกับความจริงทุกประการ</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {stampSrc && <img className="stampimg" src={stampSrc} alt="" />}
              <div className="sigline">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {sigSrc && <img className="sigimg" src={sigSrc} alt="" />}
                <span>ลงชื่อ</span><span className="dots" /><span>ผู้จ่ายเงิน</span>
              </div>
              <div className="date"><span>{dd}</span> / <span>{mm}</span> / <span>{yy}</span><div style={{ fontSize: 9.6 }}>(วัน เดือน ปี ที่ออกหนังสือรับรองฯ)</div></div>
            </div>
          </div>
        </div>
        <div className="note"><b>หมายเหตุ</b><div>เลขประจำตัวผู้เสียภาษีอากร (13 หลัก)* หมายถึง 1. กรณีบุคคลธรรมดาไทย ให้ใช้เลขประจำตัวประชาชนของกรมการปกครอง<br /><span style={{ paddingLeft: 162 }}>2. กรณีนิติบุคคล ให้ใช้เลขทะเบียนนิติบุคคลของกรมพัฒนาธุรกิจการค้า</span><br /><span style={{ paddingLeft: 162 }}>3. กรณีอื่นๆ นอกเหนือจาก 1. และ 2. ให้ใช้เลขประจำตัวผู้เสียภาษีอากร (13 หลัก) ของกรมสรรพากร</span></div></div>
      </div>
    </>
  );
}
