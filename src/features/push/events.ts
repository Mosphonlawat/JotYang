import "server-only";
import { productLabel } from "@/config/labels";
import { logText } from "@/features/tapping/log-text";
import type { ActionState } from "@/lib/action";
import { addDays, agreementTerms, baht, dayMonth, dayName, num, today } from "@/lib/format";
import type { Agreement, FertilizerLog, Payroll, TappingLog, WeighSlip } from "@/types";
import { tell, type Db } from "./send";

// เรื่องที่แจ้งอีกฝ่ายทันที และข้อความของแต่ละเรื่อง (ข้อความเตือนตอนเย็นอยู่ใน evening.ts)
// เพิ่มหรือตัดเรื่องได้ที่นี่: ครอบผลของ action ด้วยฟังก์ชัน tell... หนึ่งบรรทัด

const people = "plot:plots(name), owner:profiles!agreements_owner_id_fkey(full_name), tapper:profiles!agreements_tapper_id_fkey(full_name)";
const kept = (date: string, days: number) => date >= addDays(today(), -days); // จดย้อนหลังนานกว่านี้ไม่ต้องแจ้ง

// รายการที่เพิ่งบันทึก: มีรหัสก็ใช้รหัส รายการใหม่ใช้อันล่าสุดที่เพิ่งเกิดไม่ถึง 15 วินาที
async function justSaved<T>(db: Db, table: string, columns: string, id?: unknown) {
  const query = db.from(table).select(columns);
  const { data, error } = await (id ? query.eq("id", String(id)) : query.gt("created_at", new Date(Date.now() - 15_000).toISOString()).order("created_at", { ascending: false }).limit(1)).maybeSingle();
  if (error) throw error;
  return data as T | null;
}

// วันกรีดและรอบกรีด ใช้ข้อความเดียวกับ "ล่าสุดในสวน" (หยอดกรด หมายเหตุ และรายชื่อ ดูได้ในปฏิทิน ไม่เด้ง)
export const tellTapping = (result: ActionState) => tell(result, async (db) => {
  const l = await justSaved<TappingLog>(db, "tapping_log", "*, plot:plots(name)");
  if (!l || !["status", "cycle"].includes(l.kind) || (l.tap_date && !kept(l.tap_date, 1))) return null;
  return {
    to: { p_plot: l.plot_id },
    write: (role) => ({
      title: l.plot.name, body: `${l.actor_name} ${logText(l)}${l.tap_date ? ` ${dayName(l.tap_date)}` : ""}`, tag: `tap ${l.plot_id} ${l.tap_date}`,
      url: `/${role}/tapping?${l.tap_date ? `month=${l.tap_date.slice(0, 7)}&day=${l.tap_date}&` : ""}plot=${l.plot_id}`,
    }),
  };
});

// ใบเสร็จการขาย: คนกรีดจดส่งให้เจ้าของยืนยัน เจ้าของจดหรือยืนยันบอกคนกรีด (แปลงที่เจ้าของกรีดเองไม่มีใครต้องรู้)
export const tellSlip = (result: ActionState, id?: unknown, confirmed?: boolean) => tell(result, async (db) => {
  const s = await justSaved<WeighSlip>(db, "weigh_slips", "*, plot:plots(name), agreement:agreements(status, tapper:profiles!agreements_tapper_id_fkey(full_name))", id);
  if (!s?.agreement_id || (s.status === "confirmed" && !confirmed && !kept(s.sold_on, 7))) return null;
  const what = `${s.plot.name} ${dayMonth(s.sold_on)} ${productLabel[s.product]} ${num(s.net_kg, "กก.")}`, month = s.sold_on.slice(0, 7), share = Number(s.tapper_amount);
  return {
    to: { p_agreement: s.agreement_id },
    write: (role) => ({
      tag: `slip ${s.id}`,
      ...(role === "owner"
        ? { title: "ใบเสร็จรอยืนยัน", body: `${s.agreement?.tapper.full_name} จด ${what} ${baht(s.total_amount)}`, url: `/owner/slips?month=${month}` }
        : { title: confirmed ? "ยืนยันใบเสร็จแล้ว" : id ? "แก้ใบเสร็จการขาย" : "ใบเสร็จการขายใหม่", body: `${what}${share > 0 ? ` ส่วนของคุณ ${baht(share)}` : ""}`, url: `/tapper/slips?month=${month}` }),
    }),
  };
});

// ค่าจ้าง: เจ้าของกดว่าจ่ายแล้ว และคนกรีดกดว่าได้รับเงินแล้ว
export const tellPayroll = (result: ActionState, id: unknown) => tell(result, async (db) => {
  const p = await justSaved<Payroll>(db, "payrolls", `*, agreement:agreements(${people})`, id);
  if (!p || p.status === "unpaid") return null;
  const { owner, tapper, plot } = p.agreement, money = baht(p.net_amount);
  return {
    to: { p_agreement: p.agreement_id },
    write: () => ({
      tag: `pay ${p.id}`,
      ...(p.status === "paid"
        ? { title: `จ่ายค่าจ้างแล้ว ${money}`, body: `${owner.full_name} บันทึกว่าจ่ายแล้ว ${plot.name} แตะเพื่อกดว่าได้รับเงินแล้ว`, url: "/tapper" }
        : { title: `${tapper.full_name} ได้รับค่าจ้างแล้ว`, body: `${money} ${plot.name}`, url: `/owner/payroll/${p.id}` }),
    }),
  };
});

export const tellAdvance = (result: ActionState) => tell(result, async (db) => {
  const a = await justSaved<{ agreement_id: string; amount: number; agreement: Agreement }>(db, "advances", `agreement_id, amount, agreement:agreements(${people})`);
  return a && {
    to: { p_agreement: a.agreement_id },
    write: () => ({ title: `เบิกเงินล่วงหน้า ${baht(a.amount)}`, body: `${a.agreement.owner.full_name} จดไว้ ${a.agreement.plot.name} จะหักจากค่าจ้าง`, url: "/tapper/income" }),
  };
});

// ข้อตกลง: ส่งให้ตอบรับ ตอบแล้ว เข้าร่วมด้วยโค้ด และสิ้นสุด
export const tellAgreement = (result: ActionState, step: "offer" | "answer" | "join" | "end", id?: unknown) => tell(result, async (db) => {
  const a = await justSaved<Agreement>(db, "agreements", `*, ${people}`, id);
  if (!a) return null;
  // คนกรีดที่ไม่รับข้อตกลงจะมองไม่เห็นชื่อเจ้าของกับชื่อแปลงแล้ว
  const owner = a.owner?.full_name ?? "เจ้าของสวน", tapper = a.tapper?.full_name ?? "คนกรีด", plot = a.plot?.name ?? "", terms = `${plot} ${agreementTerms(a)}`.trim();
  const news = {
    offer: { title: "มีข้อตกลงรอตอบรับ", body: `${owner} ชวนดูแล ${terms}`, url: "/tapper" },
    answer: { title: `${tapper} ${a.status === "active" ? "ยอมรับ" : "ไม่รับ"}ข้อตกลง`, body: terms, url: `/owner/plots/${a.plot_id}` },
    join: { title: `${tapper} เข้าร่วมสวนแล้ว`, body: terms, url: `/owner/plots/${a.plot_id}` },
    end: { title: "สิ้นสุดข้อตกลงแล้ว", body: `${owner} ${plot} หลังจากนี้ดูงานเก่าได้อย่างเดียว`, url: "/tapper" },
  }[step];
  return { to: { p_agreement: a.id }, write: () => ({ ...news, tag: `agreement ${a.id}` }) };
});

export const tellFertilizer = (result: ActionState) => tell(result, async (db) => {
  const f = await justSaved<FertilizerLog>(db, "fertilizer_logs", "*, plot:plots(name), creator:profiles(full_name)");
  if (!f || !kept(f.applied_on, 1)) return null;
  return { to: { p_plot: f.plot_id }, write: (role) => ({ title: `ใส่ปุ๋ยแล้ว ${f.plot.name}`, body: `${f.creator?.full_name ?? ""} ใส่ ${f.formula} ${num(f.amount_kg, "กก.")} ${dayName(f.applied_on)}`.trim(), url: `/${role}/fertilizer` }) };
});
