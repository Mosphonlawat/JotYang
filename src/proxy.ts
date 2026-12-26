import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env, isConfigured } from "@/config/env";

const PUBLIC_PATHS = ["/login", "/signup", "/auth", "/setup"];

// ทำงานก่อนทุกหน้า: ต่ออายุ session และส่งคนที่ยังไม่ล็อกอินไปหน้า login
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!isConfigured) {
    return path === "/setup" ? NextResponse.next() : NextResponse.redirect(new URL("/setup", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims && !PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
    const login = new URL("/login", request.url);
    if (path.startsWith("/join/")) login.searchParams.set("next", path); // สแกน QR มา ให้กลับไปหน้าคำเชิญหลังล็อกอิน
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  // api/evening ตรวจรหัสของตัวเอง, sw.js กับ manifest เบราว์เซอร์โหลดเองโดยไม่มีคนล็อกอิน
  matcher: ["/((?!_next/static|_next/image|api/evening$|sw\\.js$|manifest\\.webmanifest$|.*\\.(?:ico|svg|png|jpg|jpeg|webp)$).*)"],
};
