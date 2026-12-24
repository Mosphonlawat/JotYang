import type { Metadata } from "next";
import { FertilizerView } from "@/features/fertilizer/fertilizer-view";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "ใส่ปุ๋ย" };

export default async function FertilizerPage({ searchParams }: Search) {
  return <FertilizerView role="tapper" search={await searchParams} />;
}
