"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { squarePhoto } from "@/lib/photo";

// ส่งค่าในช่อง avatar เฉพาะเมื่อเปลี่ยนรูป ("none" = เอารูปออก)
export function AvatarField({ name, saved }: { name: string; saved: string | null }) {
  const [value, setValue] = useState<string>();
  const [error, setError] = useState("");
  const shown = value === undefined ? saved : value === "none" ? null : value;

  async function pick(file?: File) {
    if (!file) return;
    try {
      setValue(await squarePhoto(file));
      setError("");
    } catch {
      setError("เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG");
    }
  }

  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} avatar={shown} className="size-20 rounded-3xl text-3xl" />
      <div>
        <div className="flex flex-wrap gap-2">
          <label className="btn btn-plain cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
            {shown ? "เปลี่ยนรูป" : "ใส่รูป"}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {shown && <button type="button" className="btn btn-danger" onClick={() => setValue("none")}>เอารูปออก</button>}
        </div>
        {value !== undefined && <p className="mt-2 text-sm text-muted">กดบันทึกด้านล่างเพื่อใช้รูปนี้</p>}
        <p role="status" className="mt-2 font-semibold text-bad empty:hidden">{error}</p>
      </div>
      {value !== undefined && <input type="hidden" name="avatar" value={value} />}
    </div>
  );
}
