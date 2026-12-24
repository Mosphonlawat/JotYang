// จุดเดียวที่อ่าน API key ทั้งโปรเจกต์ ค่าจริงอยู่ในไฟล์ .env.local
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
};

export const isConfigured = Boolean(env.supabaseUrl && env.supabaseKey);
