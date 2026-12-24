import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { isConfigured } from "@/config/env";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  if (isConfigured) redirect("/");
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <Card title="ยังไม่ได้ใส่ API key">
        <ol className="list-decimal space-y-2 pl-5">
          <li>เปิด Supabase Dashboard แล้วกดปุ่ม Connect</li>
          <li>คัดลอก Project URL และ Publishable key</li>
          <li>วางในไฟล์ <code className="rounded bg-paper px-1">.env.local</code> ที่โฟลเดอร์หลักของโปรเจกต์</li>
          <li>หยุดเซิร์ฟเวอร์ แล้วรัน <code className="rounded bg-paper px-1">npm run dev</code> ใหม่</li>
        </ol>
      </Card>
    </main>
  );
}
