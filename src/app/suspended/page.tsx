import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { signOut } from "@/features/auth/actions";
import { getProfile } from "@/lib/auth";

export default async function SuspendedPage() {
  if ((await getProfile())?.status !== "suspended") redirect("/");
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <Card title="บัญชีนี้ถูกระงับ">
        <p className="mb-4">ติดต่อผู้ดูแลระบบเพื่อเปิดใช้งานอีกครั้ง</p>
        <form action={signOut}><button className="btn btn-plain">ออกจากระบบ</button></form>
      </Card>
    </main>
  );
}
