import QRCode from "qrcode";
import { Card } from "@/components/ui";
import { baht } from "@/lib/format";
import { promptPayText } from "@/lib/promptpay";

// QR ใส่ยอดสุทธิให้แล้ว เจ้าของสแกนด้วยแอปธนาคารของตัวเอง ระบบไม่ได้โอนเงินให้
export async function PromptPayCard({ name, phone, amount }: { name: string; phone: string; amount: number }) {
  const svg = await QRCode.toString(promptPayText(phone, amount), { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#17212d", light: "#ffffff" } });
  return (
    <Card title="โอนผ่านพร้อมเพย์" className="no-print">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="w-52 shrink-0 overflow-hidden rounded-2xl border border-line" role="img" aria-label={`QR พร้อมเพย์ของ ${name}`} dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="w-full min-w-0 space-y-2 wrap-anywhere max-sm:text-center">
          <p className="text-2xl font-bold tabular-nums">{baht(amount)}</p>
          <p>{name}<span className="block text-muted">พร้อมเพย์ {phone.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3")}</span></p>
          <p className="text-sm text-muted">สแกนด้วยแอปธนาคาร ดูชื่อผู้รับให้ตรงก่อนกดโอน โอนแล้วกลับมากด &quot;บันทึกว่าจ่ายแล้ว&quot; และแนบสลิปได้ตรงนั้น</p>
        </div>
      </div>
    </Card>
  );
}
