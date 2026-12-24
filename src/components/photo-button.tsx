import { Images } from "lucide-react";
import { SheetButton } from "./sheet-button";

// เปิดดูรูปของรายการในหน้าต่าง กดที่รูปเพื่อเปิดเต็มขนาด
export function PhotoButton({ title, photos, label = `ดู ${photos.length} รูป` }: { title: string; photos: { path: string; url: string }[]; label?: string }) {
  return photos.length > 0 && (
    <SheetButton title={title} className="no-print flex min-h-9 items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-brand" label={<><Images size={18} aria-hidden />{label}</>}>
      <div className="space-y-3">
        {photos.map((p, i) => (
          <a key={p.path} href={p.url} target="_blank" rel="noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element -- ลิงก์ชั่วคราวของไฟล์ส่วนตัว ให้ Next ย่อต่อไม่ได้ */}
            <img src={p.url} alt={`รูปที่ ${i + 1}`} className="w-full rounded-2xl border border-line bg-paper" />
          </a>
        ))}
      </div>
    </SheetButton>
  );
}
