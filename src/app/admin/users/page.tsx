import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { SheetButton } from "@/components/sheet-button";
import { Badge, Card, Field, PageHeader } from "@/components/ui";
import { roleLabel } from "@/config/labels";
import { deleteUser, setUserPassword, setUserStatus } from "@/features/admin/actions";
import { hasFarmData } from "@/features/admin/has-farm-data";
import { getUserActivity, getUsers } from "@/features/admin/queries";
import { requireRole } from "@/lib/auth";
import { dayOf, thaiDate, whenText } from "@/lib/format";
import type { Profile, UserActivity } from "@/types";

export const metadata: Metadata = { title: "ผู้ใช้" };

const amounts = (a?: UserActivity) =>
  a ? [["แปลง", a.plots, "แปลง"], ["ใบเสร็จ", a.slips, "ใบ"], ["วันกรีด", a.days, "วัน"], ["รายรับรายจ่าย", a.money, "รายการ"]].flatMap(([label, n, unit]) => (n ? [`${label} ${n}\u00a0${unit}`] : [])).join(", ") : "";

export default async function UsersPage() {
  const me = requireRole("admin");
  const ready = "deleted_at" in (await me); // ช่องจากไฟล์ SQL 011
  const [profile, users, activity] = await Promise.all([me, getUsers(), ready ? getUserActivity() : []]);
  return (
    <>
      <PageHeader title="ผู้ใช้" />
      <Card>
        <ul className="divide-y divide-line">
          {/* คนกรีดที่ลบแล้วเหลือแค่ชื่อในงานเก่า ไม่ต้องแสดง ส่วนเจ้าของที่ถูกลบใน Supabase ยังมีข้อมูลสวนค้างให้ลบ */}
          {users.filter((u) => !u.deleted_at || u.role === "owner").map((u) => {
            const suspended = u.status === "suspended", use = activity.find((a) => a.id === u.id);
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-56 flex-1">
                  <p className="font-semibold wrap-anywhere">{u.full_name} <span className="font-normal text-muted">{u.phone}</span></p>
                  <p className="text-sm text-muted">{roleLabel[u.role]} · สมัคร {thaiDate(dayOf(u.created_at))}{use?.last_sign_in_at && ` · เข้าสู่ระบบล่าสุด ${whenText(use.last_sign_in_at)}`}</p>
                  {ready && u.role !== "admin" && <p className="text-sm text-muted">{amounts(use) || "ยังไม่มีข้อมูล"}</p>}
                </div>
                <Badge tone={suspended ? "bad" : "good"}>{u.deleted_at ? "ลบบัญชีแล้ว" : suspended ? "ระงับ" : "ใช้งานได้"}</Badge>
                {u.id !== profile.id && (
                  <div className="flex flex-wrap gap-2">
                    {!u.deleted_at && (
                      <>
                        <SheetButton title={`ตั้งรหัสใหม่ให้ ${u.full_name}`} label="ตั้งรหัสใหม่">
                          <ActionForm action={setUserPassword} submit="ตั้งรหัสนี้" stay hidden={{ id: u.id }}>
                            <p className="text-muted">ใช้เมื่อลืมรหัสผ่าน แล้วให้เข้าสู่ระบบด้วยเบอร์ {u.phone} กับรหัสใหม่ เครื่องอื่นที่ล็อกอินค้างไว้จะต้องเข้าใหม่ภายใน 1 ชั่วโมง</p>
                            <Field label="รหัสผ่านใหม่" hint="อย่างน้อย 8 ตัว เจ้าของบัญชีเปลี่ยนเองได้ภายหลังที่หน้าข้อมูลส่วนตัว"><input className="field" name="password" minLength={8} autoComplete="off" required /></Field>
                          </ActionForm>
                        </SheetButton>
                        <ActionForm action={setUserStatus} className="" tone="plain" submit={suspended ? "เปิดใช้งาน" : "ระงับ"}
                          hidden={{ id: u.id, status: suspended ? "active" : "suspended" }} confirm={`${suspended ? "เปิดใช้งาน" : "ระงับ"}บัญชี ${u.full_name}?`} />
                      </>
                    )}
                    {ready && <DeleteButton user={u} use={use} />}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

function DeleteButton({ user: u, use }: { user: Profile; use?: UserActivity }) {
  const list = amounts(use), farm = hasFarmData(u.role, use);
  return (
    <SheetButton title={`ลบบัญชี ${u.full_name}`} label="ลบ" className="btn btn-danger">
      <ActionForm action={deleteUser} submit={farm ? "ลบบัญชีและข้อมูลสวน" : "ลบบัญชี"} tone="danger" hidden={{ id: u.id }}>
        {farm ? (
          <>
            <p><strong>ข้อมูลของสวนนี้จะถูกลบทั้งหมด</strong> ได้แก่ {list} รวมถึงค่าจ้างและรูปถ่าย กู้คืนไม่ได้</p>
            <p className="text-muted">ถ้าแค่ไม่ให้เข้าใช้ ให้กด “ระงับ” แทน ข้อมูลจะยังอยู่ครบ ถ้าจะลบ ควรดาวน์โหลดข้อมูลสำรองที่หน้าภาพรวมไว้ก่อน</p>
            <Field label={`พิมพ์ชื่อ ${u.full_name} เพื่อยืนยัน`}><input className="field" name="typed" autoComplete="off" required /></Field>
          </>
        ) : (
          <p>{list ? `งานที่ทำไว้ (${list}) ยังอยู่ในบัญชีของสวนพร้อมชื่อ ` : "บัญชีนี้ยังไม่มีข้อมูล "}ลบแล้วเข้าระบบไม่ได้อีก{u.phone && ` และเบอร์ ${u.phone} ใช้สมัครใหม่ได้`}</p>
        )}
      </ActionForm>
    </SheetButton>
  );
}
