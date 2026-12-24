import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ให้มือถือในวง Wi-Fi เดียวกันเปิดเว็บตอน npm run dev ได้ (มีผลเฉพาะตอนพัฒนา)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  // หน้าปฏิทินถามทุก 5 วินาทีว่ามีอะไรเปลี่ยนไหม ไม่ต้องขึ้นใน Terminal ทุกครั้ง
  logging: { incomingRequests: { ignore: [/^\/api\/calendar-version/] } },
  // เว็บอื่นเอาหน้าของเราไปฝังไม่ได้ กันคนทำเว็บหลอกครอบหน้าเข้าสู่ระบบ
  headers: async () => [{
    source: "/:path*",
    headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Content-Security-Policy", value: "frame-ancestors 'none'" }],
  }],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
