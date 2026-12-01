"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, X, Loader2, CheckCircle2 } from "lucide-react";
import { uploadChatFile } from "@/lib/work/upload";
import { Lightbox } from "@/components/Lightbox";
import { finishTaskWithImages, saveDoneImages } from "@/app/(app)/work/actions";

export interface DoneImage { url: string; name?: string | null }

/** เลือกรูป (หลายรูป / ถ่ายจากกล้อง) + พรีวิว */
function Picker({ files, setFiles }: { files: File[]; setFiles: (f: File[]) => void }) {
  const pick = useRef<HTMLInputElement>(null), cam = useRef<HTMLInputElement>(null);
  const add = (l: FileList | null) => { if (l) setFiles([...files, ...Array.from(l).filter((f) => f.type.startsWith("image/"))].slice(0, 20)); };
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <button type="button" onClick={() => pick.current?.click()} className="btn-outline flex-1 py-1.5 text-sm"><ImagePlus size={15} /> เลือกรูป</button>
        <button type="button" onClick={() => cam.current?.click()} className="btn-outline py-1.5 text-sm" title="ถ่ายรูป"><Camera size={15} /></button>
      </div>
      <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {files.length > 0 && (
        <div className="grid grid-cols-4 gap-1.5">
          {files.map((f, i) => (
            <div key={i} className="relative aspect-square rounded-lg overflow-hidden bg-cream">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={URL.createObjectURL(f)} alt="" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 text-white p-0.5"><X size={12} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** ฟอร์ม "ทำเสร็จแล้ว ส่งตรวจ" + แนบรูปผลงาน */
export function DoneForm({ taskId }: { taskId: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  async function submit() {
    if (step) return;
    setErr(null);
    try {
      const imgs: DoneImage[] = [];
      for (let i = 0; i < files.length; i++) {
        setStep(`กำลังอัปโหลดรูป ${i + 1}/${files.length}…`);
        const up = await uploadChatFile(`done/${taskId}`, files[i]);
        imgs.push({ url: up.url, name: up.name });
      }
      setStep("กำลังส่งงาน…");
      const r = await finishTaskWithImages(taskId, note, imgs);
      if (r?.error) { setErr(r.error); setStep(null); return; }
      start(() => router.refresh());
    } catch (e) { setErr((e as Error).message); setStep(null); }
  }
  return (
    <div className="space-y-2">
      <input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="บันทึกตอนส่งงาน (ถ้ามี)" />
      <div className="rounded-xl border border-dashed border-line p-2.5 space-y-1.5">
        <div className="text-xs font-semibold text-ink-soft">📷 รูปผลงานตอนจบงาน <span className="font-normal">(ไม่บังคับ · ขึ้นในรายงานผลงาน)</span></div>
        <Picker files={files} setFiles={setFiles} />
      </div>
      {err && <div className="text-xs text-red">{err}</div>}
      <button type="button" onClick={submit} disabled={!!step} className="btn-primary w-full">{step ? <><Loader2 size={16} className="animate-spin" /> {step}</> : <><CheckCircle2 size={16} /> ทำเสร็จแล้ว ส่งตรวจ{files.length ? ` (${files.length} รูป)` : ""}</>}</button>
    </div>
  );
}

/** แสดงรูปผลงาน (กดดูเต็มจอ) · ผู้เกี่ยวข้องเพิ่ม/ลบรูปได้ */
export function DoneGallery({ taskId, images, canEdit }: { taskId: string; images: DoneImage[]; canEdit: boolean }) {
  const [idx, setIdx] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [keep, setKeep] = useState<DoneImage[]>(images);
  const [step, setStep] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  if (!images.length && !canEdit) return null;
  async function save() {
    setErr(null);
    try {
      const add: DoneImage[] = [];
      for (let i = 0; i < files.length; i++) { setStep(`อัปโหลด ${i + 1}/${files.length}…`); const up = await uploadChatFile(`done/${taskId}`, files[i]); add.push({ url: up.url, name: up.name }); }
      setStep("บันทึก…");
      const r = await saveDoneImages(taskId, [...keep, ...add]);
      if (r?.error) { setErr(r.error); setStep(null); return; }
      setFiles([]); setEditing(false); setStep(null); router.refresh();
    } catch (e) { setErr((e as Error).message); setStep(null); }
  }
  return (
    <div className="rounded-xl bg-teal/10 px-3 py-2.5 space-y-2">
      <div className="flex items-center gap-2 text-sm"><b>📷 รูปผลงานตอนจบงาน</b><span className="text-ink-soft text-xs">{images.length} รูป</span>
        {canEdit && !editing && <button type="button" onClick={() => { setKeep(images); setEditing(true); }} className="ml-auto text-xs text-purple underline">{images.length ? "แก้ไข / เพิ่มรูป" : "+ แนบรูป"}</button>}
      </div>
      {!editing && images.length > 0 && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
          {images.map((m, i) => (
            <button key={i} type="button" onClick={() => setIdx(i)} className="aspect-square rounded-lg overflow-hidden bg-white ring-1 ring-line hover:ring-purple">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {editing && (
        <div className="space-y-2">
          {keep.length > 0 && <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">{keep.map((m, i) => (
            <div key={i} className="relative aspect-square rounded-lg overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setKeep(keep.filter((_, j) => j !== i))} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 text-white p-0.5" title="ลบรูปนี้"><X size={12} /></button>
            </div>))}</div>}
          <Picker files={files} setFiles={setFiles} />
          {err && <div className="text-xs text-red">{err}</div>}
          <div className="flex gap-2"><button type="button" onClick={save} disabled={!!step} className="btn-primary py-1.5 text-sm">{step ?? "บันทึกรูป"}</button><button type="button" onClick={() => { setEditing(false); setFiles([]); }} className="btn-outline py-1.5 text-sm">ยกเลิก</button></div>
        </div>
      )}
      {idx !== null && <Lightbox items={images.map((m, i) => ({ url: m.url, name: m.name, caption: `รูปผลงาน ${i + 1}` }))} index={idx} onIndex={setIdx} onClose={() => setIdx(null)} />}
    </div>
  );
}
