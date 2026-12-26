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

// แถบเมนูซ้ายสำหรับคอม
export function DesktopNav({ profile }: { profile: Profile }) {
  const path = usePathname();
  const { main, more, add } = menus[profile.role];
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-63 shrink-0 flex-col overflow-y-auto bg-tile p-4 [scrollbar-width:thin] short:py-3 lg:flex">
      <Link href={`/${profile.role}`} aria-label="JotYang หน้าหลัก" className="flex min-h-13 shrink-0 items-center gap-3 self-start text-brand"><LogoMark size={46} /><Wordmark height={25} /></Link>
      {add && (
        <AddButton items={add} label={<><Plus size={21} strokeWidth={2.4} aria-hidden />จดรายการ</>}
          className="mt-4 flex h-12 short:mt-2 short:h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-accent font-semibold hover:bg-white" />
      )}
      <nav aria-label="เมนูหลัก" className="flex flex-col gap-0.5 py-5 short:py-3">
        {[...main, ...more].map(({ href, label, icon: Icon }) => {
          const active = isActive(path, href, profile.role);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-full px-4 short:min-h-9.5 ${active ? "bg-brand font-semibold text-white" : "hover:bg-wash has-data-waiting:bg-wash has-data-waiting:opacity-100"}`}>
              <Icon size={21} aria-hidden />{label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex shrink-0 items-center gap-1 border-t border-line pt-3">
        <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-1 hover:bg-wash">
          <Avatar name={profile.full_name} avatar={profile.avatar} />
          <span className="min-w-0 text-sm leading-tight">
            <span className="block truncate font-semibold">{profile.full_name}</span>
            <span className="text-muted">{roleLabel[profile.role]}</span>
          </span>
        </Link>
        <form action={signOut}>
          <button aria-label="ออกจากระบบ" title="ออกจากระบบ" className="flex size-11 items-center justify-center rounded-2xl hover:bg-wash"><LogOut size={20} aria-hidden /></button>
        </form>
      </div>
    </aside>
  );
}
