import { z } from "zod";
import { date, id, phone, positive } from "@/lib/action";

const terms = z.object({ plot_id: id("แปลง"), kind: z.enum(["share", "daily"]), rate: positive("ค่าจ้าง"), start_date: date("วันเริ่ม") });
const validRate = (d: { kind: string; rate: number }) => d.kind === "daily" || d.rate <= 100;

export const inviteSchema = terms.refine(validRate, "ส่วนแบ่งต้องไม่เกิน 100%");
export const agreementSchema = terms.extend({ phone }).refine(validRate, "ส่วนแบ่งต้องไม่เกิน 100%");
