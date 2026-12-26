import { env } from "@/config/env";
import { sendEvening } from "@/features/push/evening";

// Vercel เรียกวันละครั้งช่วง 5 โมงเย็นตาม vercel.json พร้อมรหัส CRON_SECRET คนอื่นเรียกไม่ได้
export async function GET(request: Request) {
  if (!env.cronSecret || request.headers.get("authorization") !== `Bearer ${env.cronSecret}`) return new Response(null, { status: 401 });
  return Response.json({ sent: await sendEvening() });
}
