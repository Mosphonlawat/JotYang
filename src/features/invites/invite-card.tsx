import { headers } from "next/headers";
import QRCode from "qrcode";
import { ActionForm } from "@/components/action-form";
import { Card } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { formatCode } from "@/lib/invite-code";
import { dayOf, rateTerms, thaiDate } from "@/lib/format";
import type { Invite } from "@/types";
import { cancelInvite } from "./actions";
import { InviteShare } from "./invite-share";

export async function InviteCard({ invite }: { invite: Invite }) {
  const plotName = invite.plot.name;
  const [h, owner] = await Promise.all([headers(), getProfile()]);
  const host = h.get("host") ?? "localhost:3000";
  const local = /^(localhost|127\.)/.test(host);
  const protocol = h.get("x-forwarded-proto") ?? (/^(localhost|[\d.]+)(:|$)/.test(host) ? "http" : "https");
  // ลิงก์ที่กดใน LINE จะเปิดในเบราว์เซอร์ของ LINE ซึ่งเข้าด้วย Google ไม่ได้ openExternalBrowser บอกให้ LINE เปิดใน Chrome หรือ Safari แทน
  const url = `${protocol}://${host}/join/${invite.code}?openExternalBrowser=1`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#17212d", light: "#ffffff" } });

  return (
    <Card title={`เชิญเข้าดูแล ${plotName}`} className="ring-2 ring-brand">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <div className="w-56 shrink-0 overflow-hidden rounded-2xl border border-line" role="img" aria-label={`QR เข้าร่วม ${plotName}`} dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="w-full min-w-0 space-y-4 max-sm:text-center">
          <div>
            <p className="text-muted">ให้คนกรีดสแกน QR หรือกรอกโค้ด</p>
            <p className="font-mono text-3xl font-bold tracking-wider">{formatCode(invite.code)}</p>
          </div>
          <p>
            {plotName} · {rateTerms(invite.kind, invite.rate)}
            <span className="block text-sm text-muted">เริ่ม {thaiDate(invite.start_date)} · ใช้ได้ครั้งเดียว หมดอายุ {thaiDate(dayOf(invite.expires_at))}</span>
          </p>
          <div className="flex flex-wrap gap-3 max-sm:justify-center">
            <InviteShare url={url} text={`เข้าร่วมดูแล${owner?.farm_name ?? "สวนยาง"} ${plotName} โค้ด ${formatCode(invite.code)}`} />
            <ActionForm action={cancelInvite} submit="ยกเลิกโค้ด" tone="danger" className="" hidden={{ id: invite.id }} confirm="ยกเลิกโค้ดนี้? คนที่ยังไม่ได้เข้าร่วมจะใช้ไม่ได้อีก" />
          </div>
          {local && (
            <p className="rounded-2xl bg-[#fbefd6] p-4 text-left text-sm text-warn">
              ตอนนี้เปิดเว็บผ่าน localhost มือถือเครื่องอื่นจะสแกนแล้วเปิดไม่ได้ ให้เปิดเว็บด้วยที่อยู่บรรทัด Network ใน Terminal (เช่น http://192.168.1.10:3000) แล้วใช้ QR จากหน้านั้น
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
