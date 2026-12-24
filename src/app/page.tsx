import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";

export default async function Home() {
  const profile = await requireRole();
  redirect(`/${profile.role}`);
}
