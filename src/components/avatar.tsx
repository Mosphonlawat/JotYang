// รูปโปรไฟล์ ถ้ายังไม่มีใช้ตัวอักษรแรกของชื่อ
export function Avatar({ name, avatar, className = "size-11.5 rounded-2xl" }: { name: string; avatar?: string | null; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- รูปเล็กที่ฝังมาเป็นข้อความ ไม่ต้องให้ Next ย่ออีก
  if (avatar) return <img src={avatar} alt="" className={`shrink-0 object-cover ${className}`} />;
  return (
    <span className={`flex shrink-0 items-center justify-center bg-wash font-semibold text-brand-dark ${className}`} aria-hidden>
      {/* ข้ามสระหน้า เช่น แม่ -> ม */}
      {name.replace(/^[เ-ไ]/, "").charAt(0)}
    </span>
  );
}
