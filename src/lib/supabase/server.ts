import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as connect } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env } from "@/config/env";

// ใช้ใน Server Component, Server Action และ Route Handler
export async function createClient() {
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Component เขียน cookie ไม่ได้ ให้ src/proxy.ts ต่ออายุ session แทน
        }
      },
    },
  });
}

// ใช้กับงานที่ทำหลังตอบหน้าเว็บไปแล้ว ตอนนั้นเขียนคุกกี้ไม่ได้ จึงถือบัตรผ่านใบปัจจุบันไปใช้ตรง ๆ ไม่ให้ต่ออายุเอง
// (ถ้าต่ออายุแล้วบันทึกคุกกี้ใหม่ไม่ได้ คนใช้จะหลุดจากระบบ) ไม่มีใครล็อกอิน = เรียกได้เฉพาะที่เปิดให้คนนอก
export async function createLateClient() {
  const token = (await (await createClient()).auth.getSession()).data.session?.access_token;
  return connect(env.supabaseUrl, env.supabaseKey, token ? { accessToken: async () => token } : { auth: { persistSession: false } });
}
