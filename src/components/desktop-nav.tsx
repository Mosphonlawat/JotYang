"use client";

import { LogOut, Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { AddButton } from "@/components/add-button";
import { Avatar } from "@/components/avatar";
import Link from "@/components/link";
import { LogoMark, Wordmark } from "@/components/logo";
import { isActive, menus } from "@/components/menus";
import { roleLabel } from "@/config/labels";
import { signOut } from "@/features/auth/actions";
import type { Profile } from "@/types";

// แถบเมนูซ้ายสำหรับคอม เมนูที่เปิดอยู่เป็นสีเดียวกับพื้นหน้า จึงดูต่อเป็นแผ่นเดียวกับเนื้อหา
export function DesktopNav({ profile }: { profile: Profile }) {
  const path = usePathname();
  const { main, more, add } = menus[profile.role];
  return (
    <aside className="no-print on-brand sticky top-0 hidden h-dvh w-63 shrink-0 flex-col overflow-y-auto bg-brand py-4 pl-4 text-white [scrollbar-color:rgb(255_255_255/0.35)_transparent] [scrollbar-width:thin] short:py-3 lg:flex">
      <Link href={`/${profile.role}`} aria-label="JotYang หน้าหลัก" className="flex min-h-13 shrink-0 items-center gap-2 self-start"><LogoMark size={52} /><Wordmark height={27} /></Link>
      {add && (
        <AddButton items={add} label={<><Plus size={21} strokeWidth={2.4} aria-hidden />จดรายการ</>}
          className="mt-4 mr-4 flex h-12 short:mt-2 short:h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-accent font-bold text-brand-dark hover:bg-white" />
      )}
      <nav aria-label="เมนูหลัก" className="flex flex-col gap-0.5 py-6 short:py-5">
        {[...main, ...more].map(({ href, label, icon: Icon }) => {
          const active = isActive(path, href, profile.role);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`relative flex min-h-11 items-center gap-3 rounded-l-full px-4 short:min-h-9.5 ${active ? "bg-paper font-bold text-brand" : "text-white/85 hover:bg-white/10 has-data-waiting:bg-white/20 has-data-waiting:text-white has-data-waiting:opacity-100"}`}>
              {active && <><Corner className="-top-4.5" /><Corner className="-bottom-4.5 -scale-y-100" /></>}
              <Icon size={21} aria-hidden />{label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto mr-4 flex shrink-0 items-center gap-1 border-t border-white/20 pt-3">
        <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 hover:bg-white/10">
          <Avatar name={profile.full_name} avatar={profile.avatar} light />
          <span className="min-w-0 text-sm leading-tight">
            <span className="block truncate font-semibold">{profile.full_name}</span>
            <span className="text-white/85">{roleLabel[profile.role]}</span>
          </span>
        </Link>
        <form action={signOut}>
          <button aria-label="ออกจากระบบ" title="ออกจากระบบ" className="flex size-11 items-center justify-center rounded-xl hover:bg-white/10"><LogOut size={20} aria-hidden /></button>
        </form>
      </div>
    </aside>
  );
}

// มุมโค้งเว้าที่ต่อเมนูที่เปิดอยู่เข้ากับเนื้อหา
// ซ้อนทับเมนู 2px และ 2px ขวาสุดอยู่ใต้พื้นหน้า (app-shell.tsx) ไม่อย่างนั้นจะมีเส้นสีฟ้าเล็ดตอนซูมหรือจอที่ขยาย 125%
const Corner = ({ className }: { className: string }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" className={`pointer-events-none absolute right-0 fill-paper ${className}`} aria-hidden><path d="M18 0H20V20H0V18A18 18 0 0 0 18 0Z" /></svg>
);
