"use client";

// ลองใหม่ = โหลดทั้งหน้า ถ้าใช้ reset() ของ Next จะได้ข้อมูลเดิมที่ค้างอยู่ ไม่ได้ถามฐานข้อมูลอีกครั้ง
export default function ErrorPage({ error }: { error: Error }) {
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-xl font-bold">โหลดข้อมูลไม่สำเร็จ</h1>
      <p>เช็กอินเทอร์เน็ต ถ้าเพิ่งติดตั้งระบบ หรืออัปเดตโค้ด ให้เช็กว่ารันไฟล์ SQL ในโฟลเดอร์ supabase/migrations ครบทุกไฟล์ และโปรเจกต์ Supabase ไม่ได้ถูกพักอยู่</p>
      <p>ถ้าเพิ่งกดบันทึก ให้กดลองใหม่แล้วดูก่อนว่ารายการขึ้นหรือยัง จะได้ไม่จดซ้ำ</p>
      <p className="text-sm text-muted">{error.message}</p>
      <button className="btn btn-primary" onClick={() => window.location.reload()}>ลองใหม่</button>
    </main>
  );
}
