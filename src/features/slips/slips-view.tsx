import { Card, Empty, Figures, Fold, MonthPicker, PageHeader } from "@/components/ui";
import { getAgreements } from "@/features/agreements/queries";
import { workOptions } from "@/features/agreements/work-select";
import { getPlots } from "@/features/plots/queries";
import { baht, monthInfo, num, today } from "@/lib/format";
import { getSlips } from "./queries";
import { SlipForm } from "./slip-form";
import { SlipList } from "./slip-list";
import { SlipTable } from "./slip-table";

export async function SlipsView({ role, month, adding }: { role: "owner" | "tapper"; month?: string; adding?: boolean }) {
  const m = monthInfo(month);
  const [slips, plots, agreements] = await Promise.all([getSlips(m.first, m.last), getPlots(), getAgreements()]);
  const options = workOptions(role, plots, agreements);
  const form = { options, today: today() };
  const sum = (key: "total_amount" | "tapper_amount" | "owner_amount" | "net_kg") => slips.reduce((t, s) => t + Number(s[key]), 0);

  return (
    <div className="space-y-4">
      <PageHeader title="ใบเสร็จการขาย"><MonthPicker path={`/${role}/slips`} month={m.month} /></PageHeader>
      {options.length ? (
        <Fold key={adding ? "add" : "list"} title="บันทึกใบเสร็จการขาย" open={adding}><SlipForm {...form} /></Fold>
      ) : (
        <Empty>{role === "owner" ? "เพิ่มแปลงยางก่อนบันทึกใบเสร็จการขาย" : "ยังไม่มีแปลงที่รับผิดชอบ"}</Empty>
      )}
      {slips.length > 0 ? (
        <>
          <Card>
            <Figures items={[
              { label: "น้ำหนักสุทธิ", value: num(sum("net_kg"), "กก.") },
              { label: "ยอดขาย", value: baht(sum("total_amount")) },
              { label: "ส่วนคนกรีด", value: baht(sum("tapper_amount")) },
              { label: "ส่วนเจ้าของ", value: baht(sum("owner_amount")) },
            ]} />
          </Card>
          <SlipTable slips={slips} role={role} edit={form} />
          <SlipList slips={slips} role={role} edit={form} />
        </>
      ) : <Empty>เดือนนี้ยังไม่มีใบเสร็จการขาย</Empty>}
    </div>
  );
}
