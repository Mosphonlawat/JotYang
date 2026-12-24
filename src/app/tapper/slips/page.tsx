import type { Metadata } from "next";
import { SlipsView } from "@/features/slips/slips-view";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "ใบเสร็จการขาย" };

export default async function SlipsPage({ searchParams }: Search) {
  const { month, add } = await searchParams;
  return <SlipsView role="tapper" month={month} adding={add === "1"} />;
}
