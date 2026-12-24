"use client";

import { Camera, X } from "lucide-react";
import { useState } from "react";
import { shrinkPhoto, type Photo } from "@/lib/photo";

// ถ่ายหรือเลือกเพิ่มได้ทีละรูปจนครบ เห็นรูปก่อนบันทึกและเอาออกได้
export function PhotoPicker({ photos, max, onChange }: { photos: Photo[]; max: number; onChange: (photos: Photo[]) => void }) {
  const [message, setMessage] = useState("");

  async function add(files: File[]) {
    setMessage(files.length > max - photos.length ? `แนบได้ไม่เกิน ${max} รูป` : "");
    try {
      const added = await Promise.all(files.slice(0, max - photos.length).map(async (f) => {
        const blob = await shrinkPhoto(f);
        return { blob, url: URL.createObjectURL(blob) };
      }));
      onChange([...photos, ...added]);
    } catch {
      setMessage("เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือใช้ไฟล์ JPG");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {photos.map((p, i) => (
          <span key={p.url} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- รูปในเครื่องหรือลิงก์ชั่วคราว ย่อมาแล้ว */}
            <img src={p.url} alt={`รูปที่ ${i + 1}`} className="size-24 rounded-2xl border border-line bg-paper object-cover" />
            <button type="button" aria-label={`เอารูปที่ ${i + 1} ออก`} onClick={() => onChange(photos.filter((x) => x !== p))}
              className="absolute -top-2 -right-2 flex size-9 items-center justify-center rounded-full border-2 border-white bg-ink text-white"><X size={18} aria-hidden /></button>
          </span>
        ))}
        {photos.length < max && (
          <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#94a3b5] text-sm font-semibold text-brand-dark has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
            <Camera size={24} aria-hidden />เพิ่มรูป
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) add(files); }} />
          </label>
        )}
      </div>
      <p role="status" className="mt-2 font-semibold text-bad empty:hidden">{message}</p>
    </div>
  );
}
