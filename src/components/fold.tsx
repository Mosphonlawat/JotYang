"use client";

import { useState } from "react";

const pills = { in: "bg-wash text-brand-dark hover:bg-mist", out: "bg-out-wash text-out hover:bg-out/20" };

// ฟอร์มที่พับเก็บไว้ กดหัวข้อเพื่อเปิด pill = หัวข้อเป็นปุ่มยาวในกรอบเงินเข้าหรือเงินออก ไม่ใช่การ์ด
// ใช้ค่า open ตอนโหลดครั้งแรกเท่านั้น จะได้ไม่พับเองหลังบันทึกจนมองไม่เห็นผล (ถ้าต้องการให้พับใหม่ให้เปลี่ยน key)
export function Fold({ title, children, open = false, pill }: { title: string; children: React.ReactNode; open?: boolean; pill?: keyof typeof pills }) {
  const [initial] = useState(open);
  return (
    <details open={initial} className={`group ${pill ? "" : "card"}`}>
      <summary className={`flex min-h-15 cursor-pointer list-none items-center gap-2 px-5 font-semibold ${pill ? `justify-center rounded-full ${pills[pill]}` : "text-brand-dark"}`}>
        <span className="text-xl group-open:rotate-45" aria-hidden>+</span>
        {title}
      </summary>
      <div className={pill ? "px-1 pt-5 pb-4" : "border-t border-line p-5"}>{children}</div>
    </details>
  );
}
