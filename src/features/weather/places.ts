import "server-only";
import { z } from "zod";
import { remember } from "@/lib/memo";

// ค้นหาตำบล/อำเภอจาก OpenStreetMap (Nominatim)
// กติกาของบริการ: ค้นเมื่อผู้ใช้กดเท่านั้น ห้ามค้นระหว่างพิมพ์ ต้องระบุชื่อแอป และต้องแสดงที่มาของข้อมูล
const API = "https://nominatim.openstreetmap.org/search";
const APP = "jotyang/1.0 (personal rubber farm diary)";

const schema = z.array(z.object({ lat: z.coerce.number(), lon: z.coerce.number(), category: z.string(), display_name: z.string() }));

export type Place = { name: string; latitude: number; longitude: number };

export function searchPlaces(input: string): Promise<Place[] | null> {
  // OpenStreetMap ไม่รู้จักคำย่อ "ต. อ. จ."
  const q = input.replace(/(ตำบล|อำเภอ|จังหวัด|ต\.|อ\.|จ\.)/g, " ").replace(/\s+/g, " ").trim();
  if (!q) return Promise.resolve([]);
  return remember(`place:${q}`, () => load(q), (r) => (r ? 24 * 3_600_000 : 5_000));
}

async function load(q: string): Promise<Place[] | null> {
  const query = new URLSearchParams({ q, format: "jsonv2", countrycodes: "th", "accept-language": "th", layer: "address", limit: "8" });
  try {
    const res = await fetch(`${API}?${query}`, { cache: "no-store", headers: { "User-Agent": APP }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return schema.parse(await res.json())
      .filter((p) => p.category === "place" || p.category === "boundary")
      .slice(0, 5)
      .map((p) => ({ name: p.display_name.replace(/, (\d{5}|ประเทศไทย)(?=,|$)/g, "").slice(0, 200), latitude: p.lat, longitude: p.lon }));
  } catch (e) {
    console.error("ค้นหาสถานที่ไม่ได้:", e);
    return null;
  }
}
