"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { setUserAvatar } from "@/app/(app)/settings/actions";

/** ย่อรูปเป็นสี่เหลี่ยมจัตุรัส 256px (ตัดกลางภาพ) ให้โหลดเร็วในแชท */
async function squareJpeg(file: File, size = 256): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas"); c.width = c.height = size;
  c.getContext("2d")!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("แปลงรูปไม่ได้"))), "image/jpeg", 0.88));
}

export function AvatarUpload({ userId, url, name }: { userId: string; url: string | null; name: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [cur, setCur] = useState(url);
  const router = useRouter();
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const blob = await squareJpeg(f);
      const sb = createClient();
      const path = `avatars/${userId}-${Date.now()}.jpg`;
      const { error } = await sb.storage.from("work-files").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const pub = sb.storage.from("work-files").getPublicUrl(path).data.publicUrl;
      const r = await setUserAvatar(userId, pub);
      if (r.error) throw new Error(r.error);
      setCur(pub); router.refresh();
    } catch (e) { alert("อัปโหลดรูปไม่สำเร็จ: " + (e as Error).message); }
    finally { setBusy(false); if (ref.current) ref.current.value = ""; }
  };
  const remove = async () => { setBusy(true); const r = await setUserAvatar(userId, null); setBusy(false); if (r.error) return alert(r.error); setCur(null); router.refresh(); };
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => ref.current?.click()} disabled={busy} title="กดเพื่ออัปโหลด / เปลี่ยนรูปโปรไฟล์" className="relative h-10 w-10 shrink-0 rounded-full overflow-hidden ring-1 ring-line bg-lavender text-purple font-bold grid place-items-center hover:ring-2 hover:ring-purple">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cur ? <img src={cur} alt="" className="h-full w-full object-cover" /> : <span>{(name || "?").trim().charAt(0)}</span>}
        {busy && <span className="absolute inset-0 bg-white/70 grid place-items-center text-[10px]">…</span>}
      </button>
      <div className="leading-tight">
        <div>{name || "—"}</div>
        <div className="flex gap-2 text-[11px]"><button type="button" onClick={() => ref.current?.click()} disabled={busy} className="text-purple underline">{cur ? "เปลี่ยนรูป" : "+ ใส่รูป"}</button>{cur && <button type="button" onClick={remove} disabled={busy} className="text-red">ลบรูป</button>}</div>
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
