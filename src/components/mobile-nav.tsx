"use client";

import { LogOut, Menu, Plus, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { AddButton } from "@/components/add-button";
import { Avatar } from "@/components/avatar";
import Link from "@/components/link";
import { Wordmark } from "@/components/logo";
import { isActive, menus } from "@/components/menus";
import { roleLabel } from "@/config/labels";
import { signOut } from "@/features/auth/actions";
import type { Profile } from "@/types";

// navbar ด้านบนของมือถือ: ปุ่มเมนู ชื่อเว็บ (หน้าหลัก) หรือชื่อหน้า โปรไฟล์
export function MobileTopBar({ profile }: { profile: Profile }) {
  const path = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const { main, more } = menus[profile.role];
  const title = path === "/profile" ? "ข้อมูลส่วนตัว" : path.startsWith("/join/") ? "คำเชิญ" : [...main, ...more].find((i) => isActive(path, i.href, profile.role))?.label;
  const close = () => sheet.current?.close();

  return (
    <>
      <header className="no-print sticky top-0 z-20 flex h-17 items-center gap-3 bg-paper px-4 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-linear-to-b after:from-paper after:to-paper/0 lg:hidden">
        <button aria-label="เปิดเมนู" onClick={() => sheet.current?.showModal()} className="-ml-2 flex size-11.5 shrink-0 items-center justify-center rounded-2xl"><Menu size={25} aria-hidden /></button>
        <p className="flex min-w-0 flex-1 justify-center">{path === `/${profile.role}` ? <span className="text-brand"><Wordmark height={26} /></span> : <span className="truncate text-lg font-semibold">{title}</span>}</p>
        <Link href="/profile" aria-label="ข้อมูลส่วนตัว" className="rounded-2xl"><Avatar name={profile.full_name} avatar={profile.avatar} /></Link>
      </header>

      <dialog ref={sheet} aria-label="เมนูทั้งหมด" onClick={(e) => e.target === e.currentTarget && close()}
        className="mt-auto mb-0 w-full max-w-none rounded-t-[1.9rem] bg-white p-0 text-ink backdrop:bg-ink/50 lg:hidden">
        <div className="mx-auto max-w-xl px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <span className="mx-auto mb-3 block h-1.25 w-11 rounded-full bg-line" aria-hidden />
          <div className="mb-3 flex items-center gap-3">
            <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl leading-tight">
              <Avatar name={profile.full_name} avatar={profile.avatar} />
              <span className="min-w-0">
                <span className="block truncate font-bold">{profile.full_name}</span>
                <span className="text-sm text-muted">{roleLabel[profile.role]}</span>
              </span>
            </Link>
            <button aria-label="ปิดเมนู" onClick={close} className="flex size-11 items-center justify-center rounded-full bg-tile"><X size={22} aria-hidden /></button>
          </div>
          {/* แท็บหลักอยู่ที่แถบล่างแล้ว ในนี้มีเฉพาะเมนูที่เหลือ */}
          <nav aria-label="เมนูเพิ่มเติม" className="divide-y divide-line border-t border-line">
            {more.map(({ href, label, icon: Icon }) => {
              const active = isActive(path, href, profile.role);
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className="flex h-15 items-center gap-3.5 font-semibold">
                  <span className={`flex size-10 items-center justify-center rounded-full ${active ? "bg-brand text-white" : "bg-wash text-brand"}`}><Icon size={21} aria-hidden /></span>
                  {label}
                </Link>
              );
            })}
          </nav>
          <form action={signOut} className="border-t border-line">
            <button className="flex h-15 w-full items-center gap-3.5 font-semibold text-bad"><span className="flex size-10 items-center justify-center rounded-full bg-bad-wash"><LogOut size={20} aria-hidden /></span>ออกจากระบบ</button>
          </form>
        </div>
      </dialog>
    </>
  );
}

// เมนูล่างของมือถือ: แคปซูลลอย และปุ่ม + แยกด้านขวา พื้นไล่สีด้านหลังกันเนื้อหาอ่านปนกับเมนู
export function MobileTabBar({ profile }: { profile: Profile }) {
  const path = usePathname();
  const { main, add } = menus[profile.role];
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-center justify-center gap-2 bg-linear-to-t from-paper from-50% to-paper/0 px-3 pt-6 pb-[max(0.875rem,env(safe-area-inset-bottom))] lg:hidden">
      <nav aria-label="แท็บหลัก" className="pointer-events-auto flex max-w-md min-w-0 flex-1 rounded-full bg-tile p-1.5 shadow-[0_6px_24px_rgb(23_33_45/0.14)]">
        {main.map(({ href, label, short, icon: Icon }) => {
          const active = isActive(path, href, profile.role);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-px rounded-full text-xs leading-snug whitespace-nowrap max-[359px]:text-[0.75rem] ${active ? "bg-white font-semibold text-brand" : "text-muted has-data-waiting:bg-white/60 has-data-waiting:text-brand has-data-waiting:opacity-100"}`}>
              <Icon size={23} aria-hidden />{short ?? label}
            </Link>
          );
        })}
      </nav>
      {add && (
        <div className="pointer-events-auto contents">
          <AddButton items={add} label={<><Plus size={30} strokeWidth={2.4} aria-hidden /><span className="sr-only">จดรายการ</span></>}
            className="flex size-17 shrink-0 items-center justify-center rounded-full bg-brand text-accent shadow-[0_6px_24px_rgb(23_33_45/0.24)]" />
        </div>
      )}
    </div>
  );
}
