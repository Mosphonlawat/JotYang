"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/action";
import { keepOnFail } from "@/lib/send";

type Props = {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  submit: string;
  hidden?: Record<string, string | undefined>;
  confirm?: string; // ข้อความถามก่อนทำรายการ
  tone?: "primary" | "plain" | "danger" | "gold" | "ghost"; // gold, ghost = บนการ์ดพื้น brand
  keep?: boolean; // บันทึกแล้วไม่ล้างฟอร์ม
  stay?: boolean; // บันทึกแล้วไม่ปิดหน้าต่าง ใช้เมื่อต้องอ่านข้อความผลลัพธ์
  className?: string;
  children?: React.ReactNode;
};

export function ActionForm({ action, submit, hidden = {}, confirm, tone = "primary", keep, stay, className = "space-y-4", children }: Props) {
  const ref = useRef<HTMLFormElement>(null);
  const ask = useRef<HTMLDialogElement>(null);
  const [state, dispatch, pending] = useActionState(keepOnFail(action), {});

  useEffect(() => {
    if (!state.ok) return;
    if (!keep) ref.current?.reset();
    if (!stay) ref.current?.closest("dialog")?.close(); // ฟอร์มแก้ไขที่เปิดในหน้าต่าง บันทึกแล้วปิดให้เอง
  }, [state, keep, stay]);

  const send = () => {
    const data = new FormData(ref.current!);
    startTransition(() => dispatch(data));
  };

  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        // ส่งเองแทนการใช้ <form action> เพื่อให้ค่าที่กรอกไว้ไม่หายเวลามี error
        e.preventDefault();
        if (pending) return;
        if (confirm) ask.current?.showModal();
        else send();
      }}
    >
      {Object.entries(hidden).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      {children}
      <button className={`btn btn-${tone}`} disabled={pending}>{pending ? "กำลังบันทึก..." : submit}</button>
      <div role="status" className="empty:hidden">
        {state.error && <p className="font-semibold text-bad">{state.error}</p>}
        {state.ok && <p className="font-semibold text-good">{state.ok}</p>}
      </div>
      {confirm && (
        // ไม่ใช้ window.confirm เพราะถ้าเคยติ๊กห้ามแสดงหน้าต่างของเบราว์เซอร์ไว้ ปุ่มจะกดไม่ติดโดยไม่บอกอะไร
        <dialog ref={ask} aria-label={confirm} className="sheet md:max-w-sm" onClick={(e) => e.target === e.currentTarget && ask.current?.close()}>
          <div className="space-y-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-left">
            <p className="text-lg leading-snug font-semibold whitespace-normal">{confirm}</p>
            <div className="flex justify-end gap-3">
              <button type="button" className="btn btn-plain" onClick={() => ask.current?.close()}>กลับ</button>
              <button type="button" className={`btn btn-${tone}`} onClick={() => { ask.current?.close(); send(); }}>{submit}</button>
            </div>
          </div>
        </dialog>
      )}
    </form>
  );
}
