import { headers } from "next/headers";
import { ActionForm } from "@/components/action-form";
import { signInWithGoogle } from "./actions";

// ปุ่ม Google ใต้ฟอร์มเบอร์โทร
export async function GoogleOption({ label, path, next }: { label: string; path: "/login" | "/signup"; next?: string }) {
  // Google ไม่ให้ล็อกอินในเบราว์เซอร์ที่ฝังอยู่ในแอปแชต ต้องเปิดใน Chrome หรือ Safari ก่อน
  const browser = (await headers()).get("user-agent") ?? "";
  const inLine = /\bLine\//i.test(browser);
  const inChatApp = inLine || /FBAN|FBAV|Instagram/.test(browser);
  return (
    <>
      <div className="my-5 flex items-center gap-3 text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">หรือ</div>
      {!inChatApp && <ActionForm action={signInWithGoogle} submit={label} tone="plain" className="space-y-3 [&>button]:w-full" hidden={{ next }} />}
      {inLine && <a className="btn btn-plain w-full" href={`${path}?${new URLSearchParams({ ...(next && { next }), openExternalBrowser: "1" })}`}>{label}</a>}
      {inChatApp && <p className="mt-2 text-center text-sm text-muted">Google ใช้ได้เมื่อเปิดหน้านี้ใน Chrome หรือ Safari</p>}
    </>
  );
}
