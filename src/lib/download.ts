/** ลิงก์ดาวน์โหลดตรง: ไฟล์บน Supabase Storage ใส่ ?download=ชื่อไฟล์ → เบราว์เซอร์บันทึกไฟล์ทันที (ไม่เปิดดู) */
export function downloadHref(url: string, name?: string | null) {
  if (!url.includes("/storage/v1/object/")) return url;
  const fallback = decodeURIComponent(url.split("?")[0].split("/").pop() ?? "file");
  return `${url}${url.includes("?") ? "&" : "?"}download=${encodeURIComponent(name || fallback)}`;
}
