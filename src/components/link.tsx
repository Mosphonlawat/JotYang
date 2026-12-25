"use client";

import NextLink, { useLinkStatus } from "next/link";
import { useEffect, useRef } from "react";

// กดแล้วต้องรอข้อมูลก่อนหน้าจะเปลี่ยน ระหว่างนั้นลิงก์เปลี่ยนสีและมีแถบวิ่งบนสุด ให้รู้ว่ากดติดแล้ว (สไตล์อยู่ใน globals.css)
// ลิงก์ในหน้าต่างเมนู: ค้างหน้าต่างไว้จนหน้าใหม่มาแล้วจึงปิด
function Waiting() {
  const ref = useRef<HTMLSpanElement>(null);
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (!pending) return;
    const sheet = ref.current?.closest("dialog");
    return () => sheet?.close();
  }, [pending]);
  return <span ref={ref} hidden data-waiting={pending || undefined} />;
}

// ทุกหน้าเป็นข้อมูลสด โหลดรอไว้ก่อนไม่ได้ จึงปิด prefetch ไม่อย่างนั้นเว็บออนไลน์จะถามเซิร์ฟเวอร์เปล่า ๆ หน้าละ 10-20 ครั้ง
export default function Link({ children, ...props }: React.ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props}><Waiting />{children}</NextLink>;
}
