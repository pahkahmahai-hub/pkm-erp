"use client";

import { useFormStatus } from "react-dom";
import { Check, Loader2 } from "lucide-react";

function Btn() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="flex items-center gap-1 rounded-full bg-green text-white px-3 py-1 text-xs font-bold shadow-sm hover:brightness-95 disabled:opacity-60" title="ตรวจรับงานนี้ (กดผิด → เข้าไปในงานแล้วกด ↩ ยกเลิก “ตรวจรับ”)">
      {pending ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} strokeWidth={3} />} ตรวจรับ
    </button>
  );
}

/** ปุ่มตรวจรับลัดบนการ์ดงาน (หน้าแรก WORK) — วางทับมุมขวาบนของการ์ด */
export function QuickAccept({ action }: { action: (fd: FormData) => Promise<void> }) {
  return <form action={action} className="absolute right-3 top-2.5 z-10"><Btn /></form>;
}
