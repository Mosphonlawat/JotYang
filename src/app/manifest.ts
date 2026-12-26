import type { MetadataRoute } from "next";

// ให้เพิ่มเว็บเป็นไอคอนแอปบนหน้าจอโฮมได้ (iPhone ต้องทำแบบนี้ก่อนจึงรับแจ้งเตือนได้)
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "JotYang", short_name: "JotYang", description: "สมุดจดงานสวนยางของบ้านเรา", lang: "th",
    start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#ffffff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
