import type { Metadata } from "next";
import Link from "@/components/link";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { getUsers } from "@/features/admin/queries";
import { getAgreements } from "@/features/agreements/queries";
import { getPlots } from "@/features/plots/queries";
import { num } from "@/lib/format";

export const metadata: Metadata = { title: "ทุกสวน" };

export default async function FarmsPage() {
  const [users, plots, agreements] = await Promise.all([getUsers(), getPlots(), getAgreements()]);
  const farms = users.filter((u) => u.role === "owner").map((u) => ({ ...u, plots: plots.filter((p) => p.owner_id === u.id) }));
  return (
    <div className="space-y-4">
      <PageHeader title="ทุกสวน" />
      {!farms.length && <Empty>ยังไม่มีเจ้าของสวนสมัครเข้ามา</Empty>}
      <ul className="grid gap-3 md:grid-cols-2">
        {farms.map((f) => {
          const tappers = new Set(agreements.filter((a) => a.status === "active" && f.plots.some((p) => p.id === a.plot_id)).map((a) => a.tapper?.full_name));
          return (
            <li key={f.id} className="min-w-0">
              <Link href={`/admin/farms/${f.id}`} className="block h-full space-y-1 rounded-3xl bg-white p-5 shadow-soft hover:bg-wash">
                <span className="flex flex-wrap items-center gap-2 text-lg font-bold wrap-anywhere">{f.farm_name || `สวนของ${f.full_name}`}{f.deleted_at && <Badge tone="bad">ลบบัญชีแล้ว</Badge>}</span>
                <span className="block text-muted wrap-anywhere">{f.farm_name && `${f.full_name} `}{f.phone}</span>
                <span className="block wrap-anywhere">{f.plots.length ? `${f.plots.map((p) => p.name).join(", ")} รวม ${num(f.plots.reduce((t, p) => t + Number(p.area_rai), 0), "ไร่")}` : "ยังไม่มีแปลง"}</span>
                {tappers.size > 0 && <span className="block text-muted wrap-anywhere">คนกรีด {[...tappers].join(", ")}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
