// รูปโปรไฟล์ ถ้ายังไม่มีใช้ตัวอักษรแรกของชื่อ / light = ใช้บนพื้นสี brand
export function Avatar({ name, avatar, light, className = "size-11" }: { name: string; avatar?: string | null; light?: boolean; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- รูปเล็กที่ฝังมาเป็นข้อความ ไม่ต้องให้ Next ย่ออีก
  if (avatar) return <img src={avatar} alt="" className={`shrink-0 rounded-full object-cover ${light ? "ring-2 ring-accent" : ""} ${className}`} />;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full font-bold ${light ? "bg-accent text-brand-dark" : "bg-brand text-white"} ${className}`} aria-hidden>
      {/* ข้ามสระหน้า เช่น แม่ -> ม */}
      {name.replace(/^[เ-ไ]/, "").charAt(0)}
    </span>
  );
}
