"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY = 5000;

// เปิดหน้าค้างไว้ก็เห็นสิ่งที่อีกฝ่ายจด: ถามเลขเวอร์ชันสั้น ๆ ทุก 5 วินาที ถ้าเปลี่ยนจึงโหลดข้อมูลใหม่
export function LiveUpdates({ version }: { version: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!version) return; // ยังไม่ได้รันไฟล์ SQL 008
    const check = async () => {
      if (document.visibilityState !== "visible") return; // ปิดจอหรืออยู่แอปอื่น ไม่ใช้เน็ต
      try {
        const res = await fetch("/api/calendar-version", { cache: "no-store" });
        if (res.ok && (await res.text()) !== version) router.refresh();
      } catch {
        // เน็ตหลุด รอบถัดไปลองใหม่
      }
    };
    const timer = setInterval(check, EVERY);
    document.addEventListener("visibilitychange", check); // กลับมาเปิดหน้านี้ เช็กทันที
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, version]);
  return null;
}
