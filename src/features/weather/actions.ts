"use server";

import { z } from "zod";
import { dbFail, done, type ActionState } from "@/lib/action";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { searchPlaces, type Place } from "./places";

export async function findPlaces(query: string): Promise<{ places: Place[]; error?: string }> {
  await requireRole("owner");
  const q = z.string().trim().min(2).max(100).safeParse(query);
  if (!q.success) return { places: [], error: "พิมพ์ชื่อตำบลหรืออำเภออย่างน้อย 2 ตัวอักษร" };
  const places = await searchPlaces(q.data);
  if (!places) return { places: [], error: "ค้นหาไม่ได้ตอนนี้ ลองใหม่ หรือวางพิกัดจาก Google Maps แทน" };
  return places.length ? { places } : { places, error: "ไม่เจอที่นี้ ลองพิมพ์แค่ชื่ออำเภอ หรือวางพิกัดจาก Google Maps" };
}

const locationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  name: z.string().trim().min(1).max(200).nullable(),
});

export async function savePlotLocation(plotId: string, location: z.input<typeof locationSchema>): Promise<ActionState> {
  const data = locationSchema.safeParse(location);
  if (!data.success) return { error: "ตำแหน่งไม่ถูกต้อง" };
  const { name, latitude, longitude } = data.data;
  const supabase = await createClient();
  const res = await supabase.from("plots").update({ latitude, longitude, location_name: name }).eq("id", plotId).select("id");
  if (res.error) return dbFail(res.error);
  return res.data.length ? done("บันทึกตำแหน่งแล้ว ดูพยากรณ์ได้ในหน้าวันกรีด") : { error: "ไม่มีสิทธิ์แก้แปลงนี้" };
}
