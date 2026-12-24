import "server-only";
import { rows } from "@/lib/query";
import type { Plot } from "@/types";

// RLS คืนเฉพาะแปลงที่ผู้ใช้เป็นเจ้าของหรือรับผิดชอบอยู่แล้ว
export const getPlots = () => rows<Plot[]>((db) => db.from("plots").select("*").order("name"));

export const getPlot = (id: string) => rows<Plot | null>((db) => db.from("plots").select("*").eq("id", id).maybeSingle());
