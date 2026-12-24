import "server-only";
import { createServerClient } from "@supabase/ssr";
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
