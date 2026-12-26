"use client";

import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import type { ActionState } from "@/lib/action";
import { forget, readState, sendTest, turnOff, turnOn, type PushState } from "./device";

const LATER = "jotyang-push-later"; // เครื่องนี้เคยกดไว้ทีหลังหรือกดปิดเอง หน้าหลักจะไม่ถามอีก
const about = "รู้ทันทีเมื่ออีกฝ่ายจดวันกรีด ใบเสร็จ หรือค่าจ้าง และเตือนตอนเย็นว่าพรุ่งนี้ต้องกรีดแปลงไหน";
const help: Partial<Record<PushState, string>> = {
  unsupported: "เบราว์เซอร์นี้รับแจ้งเตือนไม่ได้ ให้เปิดเว็บด้วย Chrome",
  iphone: "บน iPhone ต้องเพิ่มเว็บไว้ที่หน้าจอโฮมก่อน: กดปุ่มแชร์ เลือก \"เพิ่มไปยังหน้าจอโฮม\" แล้วเปิดจากไอคอน JotYang เพื่อกลับมากดเปิดตรงนี้",
  blocked: "เครื่องนี้เคยกดไม่อนุญาตไว้ แตะรูปหน้าที่อยู่เว็บด้านบน เลือก \"สิทธิ์\" แล้วเปิด \"การแจ้งเตือน\"",
};

// จำไว้ในเครื่องได้หรือไม่ก็ใช้งานต่อได้ (บางเบราว์เซอร์ปิดที่เก็บข้อมูลไว้)
const recall = () => { try { return localStorage.getItem(LATER); } catch { return null; } };
const remember = (later: boolean) => { try { if (later) localStorage.setItem(LATER, "1"); else localStorage.removeItem(LATER); } catch {} };

function usePush(publicKey: string) {
  const [state, setState] = useState<PushState>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ActionState>({});
  useEffect(() => { readState(publicKey).then(setState, () => setState("unsupported")); }, [publicKey]);

  const run = (work: () => Promise<ActionState>) => async () => {
    setBusy(true);
    setResult(await work().catch((error) => {
      console.error(error);
      return { error: "เปิดแจ้งเตือนไม่ได้ในเครื่องนี้ ตรวจอินเทอร์เน็ตแล้วลองใหม่ หรือเปิดด้วย Chrome" };
    }));
    setState(await readState(publicKey));
    setBusy(false);
  };
  return {
    state, busy, result,
    open: run(async () => { const done = await turnOn(publicKey); if (done.ok) remember(false); return done; }),
    close: run(async () => { remember(true); return turnOff(); }),
    test: run(sendTest),
  };
}

const Result = ({ result }: { result: ActionState }) => (
  <p role="status" className={`mt-3 font-semibold empty:hidden ${result.error ? "text-bad" : "text-good"}`}>{result.error ?? result.ok}</p>
);

// หน้าข้อมูลส่วนตัว: เปิด ปิด และส่งทดสอบ
export function PushSettings({ publicKey }: { publicKey: string }) {
  const { state, busy, result, open, close, test } = usePush(publicKey);
  return (
    <>
      <p className="text-muted">{state && (help[state] ?? (state === "on" ? "เปิดอยู่ในเครื่องนี้ เครื่องอื่นต้องเปิดแยกกัน" : about))}</p>
      <div className="mt-4 flex flex-wrap gap-3 empty:hidden">
        {state === "off" && <button type="button" className="btn btn-primary" disabled={busy} onClick={open}>{busy ? "กำลังเปิด..." : "เปิดแจ้งเตือน"}</button>}
        {state === "on" && <button type="button" className="btn btn-plain" disabled={busy} onClick={test}>ส่งทดสอบ</button>}
        {state === "on" && <button type="button" className="btn btn-danger" disabled={busy} onClick={close}>ปิดแจ้งเตือน</button>}
      </div>
      <Result result={result} />
    </>
  );
}

// หน้าหลัก: ชวนเปิดครั้งเดียว กดไว้ทีหลังแล้วไม่ถามอีก (เปิดเองได้ที่หน้าข้อมูลส่วนตัว)
export function PushInvite({ publicKey }: { publicKey: string }) {
  const { state, busy, result, open } = usePush(publicKey);
  const [hidden, setHidden] = useState(false);
  if (hidden || !state || (!result.ok && !result.error && (state !== "off" || recall()))) return null;
  return (
    <section aria-label="แจ้งเตือน" className="card p-4">
      <div className="flex items-start gap-4 leading-snug">
        <span className="flex size-12.5 shrink-0 items-center justify-center rounded-full bg-wash text-brand"><BellRing size={24} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{result.ok ? "เปิดแจ้งเตือนแล้ว" : "เปิดแจ้งเตือนในเครื่องนี้ไหม"}</h2>
          <p className="text-sm text-muted">{result.ok ? "ปิดหรือส่งทดสอบได้ที่หน้าข้อมูลส่วนตัว" : help[state] ?? about}</p>
        </div>
      </div>
      {!result.ok && (
        <div className="mt-3 flex flex-wrap gap-2.5">
          {state === "off" && <button type="button" className="btn btn-primary" disabled={busy} onClick={open}>{busy ? "กำลังเปิด..." : "เปิดแจ้งเตือน"}</button>}
          <button type="button" className="btn btn-plain" onClick={() => { remember(true); setHidden(true); }}>ไว้ทีหลัง</button>
        </div>
      )}
      {result.error && <Result result={result} />}
    </section>
  );
}

// หน้าเข้าสู่ระบบ: ไม่มีใครล็อกอินอยู่ เครื่องนี้ต้องไม่ได้รับเรื่องของบัญชีเดิม
export function PushForget() {
  useEffect(() => { forget().catch(() => {}); }, []);
  return null;
}
