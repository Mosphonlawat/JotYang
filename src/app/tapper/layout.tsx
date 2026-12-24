import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  return <AppShell profile={await requireRole("tapper")}>{children}</AppShell>;
}
