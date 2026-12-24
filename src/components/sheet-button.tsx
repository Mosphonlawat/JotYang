"use client";

import { X } from "lucide-react";
import { useRef, useState } from "react";

// ปุ่มที่เปิดหน้าต่าง เช่นฟอร์มแก้ไขหรือดูรูป เนื้อหาถูกสร้างตอนเปิดเท่านั้น ปิดแล้วเปิดใหม่จึงได้ค่าล่าสุดเสมอ
export function SheetButton({ title, label = "แก้ไข", className = "btn btn-plain", children }: {
  title: string; label?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => { setOpen(true); ref.current?.showModal(); }}>{label}</button>
      <dialog ref={ref} aria-label={title} onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && ref.current?.close()} className="sheet">
        <div className="space-y-4 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-left text-base whitespace-normal">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg leading-snug font-bold wrap-anywhere">{title}</h2>
            <button type="button" aria-label="ปิด" onClick={() => ref.current?.close()} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-paper"><X size={22} aria-hidden /></button>
          </div>
          {open && children}
        </div>
      </dialog>
    </>
  );
}
