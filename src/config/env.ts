// จุดเดียวที่อ่าน API key ทั้งโปรเจกต์ ค่าจริงอยู่ในไฟล์ .env.local
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  cronSecret: (process.env.CRON_SECRET ?? "").trim(), // รหัสของระบบแจ้งเตือน อ่านได้เฉพาะบนเซิร์ฟเวอร์ ไม่ใส่ก็ใช้เว็บได้ แค่ไม่มีแจ้งเตือน
};

export const isConfigured = Boolean(env.supabaseUrl && env.supabaseKey);
