import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/config/env";

// ใช้ใน Client Component (ตอนนี้ใช้แค่อัปโหลดรูป)
export const createClient = () => createBrowserClient(env.supabaseUrl, env.supabaseKey);
