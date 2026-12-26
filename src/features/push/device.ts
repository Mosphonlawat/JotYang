import { dropPush, savePush } from "./actions";

// คุยกับเบราว์เซอร์เรื่องแจ้งเตือนของเครื่องนี้ (ใช้ฝั่งเบราว์เซอร์เท่านั้น)
export type PushState = "unsupported" | "iphone" | "blocked" | "off" | "on";

const toBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const current = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;
const sameKey = (sub: PushSubscription, key: string) => String(new Uint8Array(sub.options.applicationServerKey ?? new ArrayBuffer(0))) === String(toBytes(key));

export async function readState(publicKey: string): Promise<PushState> {
  // iPhone มีแจ้งเตือนเฉพาะตอนเปิดจากไอคอนบนหน้าจอโฮม
  if (!("PushManager" in window && "Notification" in window && navigator.serviceWorker)) {
    const agent = navigator.userAgent, ipad = agent.includes("Mac") && navigator.maxTouchPoints > 1; // iPad บอกว่าตัวเองเป็น Mac
    return ipad || /iPhone|iPad/.test(agent) ? "iphone" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  const sub = Notification.permission === "granted" ? await current() : null;
  return sub && sameKey(sub, publicKey) ? "on" : "off"; // กุญแจไม่ตรง = เปลี่ยนรหัสไปแล้ว ต้องเปิดใหม่
}

const send = (sub: PushSubscription) => {
  const { endpoint = "", keys = {} } = sub.toJSON();
  return savePush({ endpoint, p256dh: keys.p256dh, auth: keys.auth });
};

export async function turnOn(publicKey: string) {
  if ((await Notification.requestPermission()) !== "granted") return { error: "ยังไม่ได้อนุญาตให้แจ้งเตือน" };
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  await (await pushManager.getSubscription())?.unsubscribe();
  const sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) });
  const result = await send(sub);
  if (result.error) await turnOff();
  return result;
}

export async function sendTest() {
  const sub = await current();
  return sub ? send(sub) : { error: "เครื่องนี้ยังไม่ได้เปิดแจ้งเตือน" };
}

export async function turnOff() {
  const sub = await current();
  if (!sub) return {};
  await sub.unsubscribe();
  return dropPush(sub.endpoint);
}

// ออกจากระบบแล้ว เครื่องนี้ต้องไม่ได้รับเรื่องของบัญชีเดิมอีก ผู้ให้บริการจะแจ้งเว็บเองว่าเครื่องนี้เลิกรับแล้วตอนส่งครั้งถัดไป
export const forget = async () => navigator.serviceWorker && (await current())?.unsubscribe();
