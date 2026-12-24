import { FlaskConical, FlaskConicalOff } from "lucide-react";
import type { TappingStatus } from "@/types";

export const dayLook: Record<TappingStatus | "none", string> = {
  done: "bg-brand font-bold text-white",
  planned: "border-2 border-dashed border-brand text-brand-dark font-semibold",
  skipped: "bg-line text-muted line-through",
  none: "bg-paper",
};

// รูปต่างกัน ไม่ได้บอกด้วยสีอย่างเดียว
export function AcidMark({ done }: { done: boolean }) {
  return done ? (
    <FlaskConical size={17} strokeWidth={2.4} aria-hidden />
  ) : (
    <span className="flex size-5.5 items-center justify-center rounded-full bg-[#ffd58a] text-[#6b4200]"><FlaskConicalOff size={15} strokeWidth={2.4} aria-hidden /></span>
  );
}
