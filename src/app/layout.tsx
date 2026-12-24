import type { Metadata, Viewport } from "next";
import "@fontsource-variable/noto-sans-thai";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "JotYang", template: "%s | JotYang" },
  description: "สมุดจดงานสวนยางของบ้านเรา",
};

// สีแถบของเบราว์เซอร์มือถือ ให้ต่อเนื่องกับ navbar
export const viewport: Viewport = { themeColor: "#f5f6f8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
