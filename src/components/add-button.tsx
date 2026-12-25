"use client";

import Link from "@/components/link";
import type { MenuItem } from "@/components/menus";
import { SheetButton } from "@/components/sheet-button";

// ปุ่ม + : เลือกก่อนว่าจะทำรายการไหน แล้วไปเปิดฟอร์มของรายการนั้น
export function AddButton({ items, label, className }: { items: MenuItem[]; label: React.ReactNode; className: string }) {
  const pick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.currentTarget.href !== window.location.href) return;
    // อยู่ลิงก์นั้นอยู่แล้ว (เช่นปิดฟอร์มไปแล้วกด + ซ้ำ) เปลี่ยนหน้าไม่ได้ผล ต้องโหลดใหม่ฟอร์มจึงจะเปิดอีกครั้ง
    e.preventDefault();
    window.scrollTo(0, 0);
    window.location.reload();
  };
  return (
    <SheetButton title="จะทำรายการไหน" label={label} className={className}>
      <nav aria-label="รายการที่จดได้" className="grid grid-cols-2 gap-2.5 pb-1">
        {items.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} onClick={pick} className="flex min-h-17 items-center gap-3 rounded-2xl border border-line px-3 leading-snug font-semibold last:odd:col-span-2 hover:bg-wash has-data-waiting:bg-wash has-data-waiting:opacity-100">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-wash text-brand"><Icon size={22} aria-hidden /></span>{label}
          </Link>
        ))}
      </nav>
    </SheetButton>
  );
}
