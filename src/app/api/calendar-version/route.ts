import { getCalendarVersion } from "@/features/tapping/queries";

// หน้าวันกรีดและหน้าหลักเรียกเป็นระยะ (features/tapping/live-updates.tsx)
export async function GET() {
  const version = await getCalendarVersion();
  return new Response(version, { status: version ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
