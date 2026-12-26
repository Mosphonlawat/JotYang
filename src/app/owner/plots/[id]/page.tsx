import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionForm } from "@/components/action-form";
import { Badge, Card, Empty, Fold, PageHeader } from "@/components/ui";
import { agreementLabel, productLabel } from "@/config/labels";
import { endAgreement } from "@/features/agreements/actions";
import { AgreementForm } from "@/features/agreements/agreement-form";
import { getAgreements } from "@/features/agreements/queries";
import { InviteCard } from "@/features/invites/invite-card";
import { getOpenInvites } from "@/features/invites/queries";
import { deletePlot } from "@/features/plots/actions";
import { PlotForm } from "@/features/plots/plot-form";
import { getPlot } from "@/features/plots/queries";
import { hasLocation } from "@/features/weather/forecast";
import { LocationPicker } from "@/features/weather/location-picker";
import { agreementTerms, num, thaiDate, today, treeAge } from "@/lib/format";

export default async function PlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [plot, agreements, invites] = await Promise.all([getPlot(id), getAgreements(id), getOpenInvites(id)]);
  if (!plot) notFound();

  return (
    <div className="space-y-4">
      <PageHeader title={plot.name} detail />
      <p className="text-muted">
        {plot.product && `${productLabel[plot.product]} · `}{num(plot.area_rai, "ไร่")}{plot.planted_on && ` · อายุต้นยาง ${treeAge(plot.planted_on)} ปี`}{plot.note && ` · ${plot.note}`}
      </p>
      {invites.map((i) => <InviteCard key={i.id} invite={i} />)}
      <div id="location" className="scroll-mt-20">
        <Card title="ตำแหน่งแปลง ใช้ดูพยากรณ์อากาศ">
          <LocationPicker plotId={plot.id} current={hasLocation(plot) ? plot.location_name ?? `พิกัด ${plot.latitude}, ${plot.longitude}` : null} />
        </Card>
      </div>
      <Card title="คนกรีดประจำแปลง">
        {!agreements.length && <Empty>ยังไม่มีคนกรีด สร้างโค้ดเชิญด้านล่าง ถ้ากรีดเองไม่ต้องทำข้อตกลง จดวันกรีดและใบเสร็จได้เลย</Empty>}
        <ul className="divide-y divide-line">
          {agreements.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-56 flex-1">
                <p className="font-semibold wrap-anywhere">{a.tapper ? <>{a.tapper.full_name} <span className="font-normal text-muted">{a.tapper.phone}</span></> : `เบอร์ ${a.offer_phone}`}</p>
                <p>{agreementTerms(a)}</p>
                <p className="text-sm text-muted">เริ่ม {thaiDate(a.start_date)}{a.end_date && ` ถึง ${thaiDate(a.end_date)}`}</p>
              </div>
              <Badge tone={a.status === "active" ? "good" : a.status === "pending" ? "warn" : "plain"}>{agreementLabel[a.status]}</Badge>
              {(a.status === "active" || a.status === "pending") && (
                <ActionForm action={endAgreement} hidden={{ id: a.id }} tone="danger" className="" submit={a.status === "pending" ? "ยกเลิก" : "สิ้นสุด"}
                  confirm={a.status === "pending" ? "ยกเลิกข้อตกลงที่ส่งไป?" : "สิ้นสุดข้อตกลงนี้? คนนี้จะดูงานเก่าของตัวเองได้อย่างเดียว จดหรือแก้อะไรไม่ได้อีก ค่าจ้างที่ค้างยังคิดได้"} />
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Fold key={invites.length ? "more" : "first"} title="เชิญคนกรีดด้วยโค้ด / QR" open={!agreements.length && !invites.length}><AgreementForm by="invite" plotId={plot.id} today={today()} /></Fold>
      <Fold title="เพิ่มคนกรีดด้วยเบอร์โทร"><AgreementForm by="phone" plotId={plot.id} today={today()} /></Fold>
      <Fold title="แก้ไขแปลง">
        <PlotForm plot={plot} />
        <div className="mt-6 border-t border-line pt-4">
          <ActionForm action={deletePlot} submit="ลบแปลง" tone="danger" hidden={{ id: plot.id }} confirm={`ลบแปลง ${plot.name}? กู้คืนไม่ได้`} />
        </div>
      </Fold>
    </div>
  );
}
