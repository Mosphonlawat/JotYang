import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Badge, Card, Field, Fold, PageHeader } from "@/components/ui";
import { createCategory, toggleCategory } from "@/features/admin/actions";
import { getCategories } from "@/features/expenses/queries";

export const metadata: Metadata = { title: "หมวดรายจ่าย" };

export default async function CategoriesPage() {
  const categories = await getCategories();
  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title="หมวดรายจ่าย" />
      <Fold title="เพิ่มหมวด">
        <ActionForm action={createCategory} submit="เพิ่มหมวด"><Field label="ชื่อหมวด"><input className="field" name="name" required /></Field></ActionForm>
      </Fold>
      <Card>
        <ul className="divide-y divide-line">
          {categories.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="flex-1 font-semibold">{c.name}</span>
              {!c.is_active && <Badge>ซ่อนอยู่</Badge>}
              <ActionForm action={toggleCategory} tone="plain" className="" submit={c.is_active ? "ซ่อน" : "แสดง"} hidden={{ id: c.id, active: c.is_active ? "no" : "yes" }} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
