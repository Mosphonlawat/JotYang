import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/invite-code";
import { createClient } from "@/lib/supabase/server";

// ไม่ใส่ชื่อโดเมน ให้เบราว์เซอร์อยู่ที่อยู่เดิม เพราะบางโฮสต์ request.url จะเป็น localhost ไม่ใช่ที่อยู่จริงของเว็บ
function go(path: string, params: Record<string, string | null> = {}) {
  const query = new URLSearchParams(Object.entries(params).flatMap(([key, value]) => (value ? [[key, value]] : [])));
  return new NextResponse(null, { status: 307, headers: { Location: query.size ? `${path}?${query}` : path } });
}

// Google (ผ่าน Supabase) พากลับมาที่นี่พร้อม code ที่ใช้แลกเป็นการล็อกอิน
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const next = safeNext(query.get("next"));
  const code = query.get("code");
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: profile } = await supabase.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
      return profile ? go(next ?? "/") : go("/welcome", { next });
    }
    console.error(error);
  }
  if (query.get("error_code") === "signup_disabled") return go("/login", { error: "closed", next });
  if (query.get("error") === "access_denied") return go("/login", { next }); // กดยกเลิกที่หน้า Google เอง ไม่ใช่ความผิดพลาด
  const database = query.get("error_description")?.startsWith("Database error");
  return go("/login", { error: database ? "database" : "google", next });
}
