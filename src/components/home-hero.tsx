import { thaiLongDate, today } from "@/lib/format";

// ส่วนทักทายบนมือถือ
// อยู่ในหน้า ไม่ได้อยู่ใน layout เพราะ layout ไม่โหลดใหม่ตอนเปลี่ยนหน้า วันที่จะค้างถ้าเปิดเว็บข้ามคืน
export function HomeHero({ name }: { name: string }) {
  return (
    <div className="mb-4 lg:hidden">
      <p className="truncate text-[1.65rem] leading-snug font-bold">สวัสดี {name}</p>
      <p className="text-muted">{thaiLongDate(today())}</p>
    </div>
  );
}
