import type { Metadata } from "next";
import Link from "@/components/link";
import { Dotted, Empty, Fold, PageHeader } from "@/components/ui";
import { productLabel } from "@/config/labels";
import { PlotForm } from "@/features/plots/plot-form";
import { getPlots } from "@/features/plots/queries";
import { num, treeAge } from "@/lib/format";

export const metadata: Metadata = { title: "แปลงยาง" };

export default async function PlotsPage() {
  const plots = await getPlots();
  return (
    <div className="space-y-4">
      <PageHeader title="แปลงยาง" />
      <Fold title="เพิ่มแปลง" open={!plots.length}><PlotForm /></Fold>
      {!plots.length && <Empty>ยังไม่มีแปลง เพิ่มแปลงแรกเพื่อเริ่มจดวันกรีดและใบเสร็จการขาย</Empty>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {plots.map((p) => (
          <li key={p.id}>
            <Link href={`/owner/plots/${p.id}`} className="block rounded-3xl bg-white p-5 shadow-soft hover:bg-wash">
              <span className="text-lg font-bold">{p.name}</span>
              <span className="block text-muted">
                <Dotted text={[p.product && productLabel[p.product], num(p.area_rai, "ไร่"), p.planted_on && `อายุ ${treeAge(p.planted_on)} ปี`, p.tree_count && num(p.tree_count, "ต้น")].filter(Boolean).join(" · ")} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
