"use client";

import { Link2, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function InviteShare({ url, text }: { url: string; text: string }) {
  const [message, setMessage] = useState("");
  const router = useRouter();

  // ระหว่างรอคนกรีดสแกน เช็กทุก 5 วินาที พอเข้าร่วมแล้วหน้าจอจะเปลี่ยนเอง
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [router]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("คัดลอกลิงก์แล้ว วางส่งใน LINE ได้เลย");
    } catch {
      setMessage(`คัดลอกอัตโนมัติไม่ได้ กดค้างเพื่อคัดลอกลิงก์นี้: ${url}`); // เกิดเมื่อเว็บไม่ใช่ https
    }
  }

  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ text, url });
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copy(); // AbortError = ผู้ใช้ปิดหน้าต่างแชร์เอง
    }
  }

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={share}><Share2 size={19} aria-hidden />ส่งลิงก์</button>
      <button type="button" className="btn btn-plain" onClick={copy}><Link2 size={19} aria-hidden />คัดลอกลิงก์</button>
      <p role="status" className="order-last w-full text-good wrap-anywhere empty:hidden">{message}</p>
    </>
  );
}
