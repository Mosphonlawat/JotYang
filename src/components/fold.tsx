"use client";

import { useState } from "react";

// ฟอร์มที่พับเก็บไว้ กดหัวข้อเพื่อเปิด
// ใช้ค่า open ตอนโหลดครั้งแรกเท่านั้น จะได้ไม่พับเองหลังบันทึกจนมองไม่เห็นผล (ถ้าต้องการให้พับใหม่ให้เปลี่ยน key)
export function Fold({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [initial] = useState(open);
  return (
    <details open={initial} className="group rounded-3xl bg-white shadow-soft">
      <summary className="flex min-h-15 cursor-pointer list-none items-center gap-2 px-5 font-semibold text-brand-dark">
        <span className="text-xl group-open:rotate-45" aria-hidden>+</span>
        {title}
      </summary>
      <div className="border-t border-line p-5">{children}</div>
    </details>
  );
}
