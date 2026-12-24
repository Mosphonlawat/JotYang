import { DesktopNav } from "@/components/desktop-nav";
import { MobileTabBar, MobileTopBar } from "@/components/mobile-nav";
import { missingSql } from "@/lib/schema";
import type { Profile } from "@/types";

// จอกว้างตั้งแต่ 1024px ใช้รูปแบบเว็บ (แถบซ้าย + ตาราง) เล็กกว่านั้นใช้รูปแบบแอปมือถือ
export async function AppShell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const missing = profile.role === "tapper" ? "" : await missingSql(profile);
  return (
    <div className="lg:flex">
      <DesktopNav profile={profile} />
      <MobileTopBar profile={profile} />
      {/* พื้นหน้าทับขอบแถบเมนู 2px ปิดรอยต่อไม่ให้สีเมนูเล็ดออกมา */}
      <div className="min-w-0 flex-1 lg:relative lg:-ml-0.5 lg:bg-paper">
        <main className="mx-auto max-w-6xl px-4 pt-4 pb-32 lg:px-8 lg:py-8">
          {missing && (
            <p role="alert" className="relative z-10 mb-8 rounded-2xl bg-[#fbefd6] p-4 text-warn lg:mb-4">
              ฐานข้อมูลยังไม่อัปเดต เปิด SQL Editor ของ Supabase แล้วรันไฟล์ <strong className="wrap-anywhere">{missing}</strong> ในโฟลเดอร์ supabase/migrations ก่อน ฟังก์ชันใหม่จึงจะใช้ได้
            </p>
          )}
          {children}
        </main>
      </div>
      <MobileTabBar profile={profile} />
    </div>
  );
}
