import type { Metadata } from "next";
import { TappingView } from "@/features/tapping/tapping-view";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "วันกรีด" };

export default async function TappingPage({ searchParams }: Search) {
  return <TappingView role="tapper" search={await searchParams} />;
}
