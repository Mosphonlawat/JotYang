import "server-only";
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from "node:crypto";
import { env } from "@/config/env";

// มาตรฐาน Web Push: เข้ารหัสข้อความให้เปิดได้เฉพาะเครื่องผู้รับ (RFC 8291) และลงชื่อว่าส่งจากเว็บนี้จริง (RFC 8292)
export type Device = { endpoint: string; p256dh: string; auth: string };

const CONTACT = "https://github.com/Mosphonlawat/JotYang"; // ผู้ให้บริการใช้ติดต่อเจ้าของเว็บถ้าส่งผิดปกติ
const derive = (secret: Buffer | string, salt: Buffer | string, info: Buffer | string, size: number) => Buffer.from(hkdfSync("sha256", secret, salt, info, size));

function keyPair(secret?: Buffer) {
  const pair = createECDH("prime256v1");
  if (secret) pair.setPrivateKey(secret);
  else pair.generateKeys();
  return pair;
}

// กุญแจของเว็บคำนวณจาก CRON_SECRET ได้ค่าเดิมทุกครั้ง จึงไม่ต้องเก็บกุญแจเพิ่มอีกอัน
function siteKey() {
  const secret = derive(env.cronSecret, "", "web push", 32);
  return { secret, open: keyPair(secret).getPublicKey() };
}
export const publicKey = () => (env.cronSecret ? siteKey().open.toString("base64url") : null);

export function encrypt(text: string, to: Pick<Device, "p256dh" | "auth">, salt = randomBytes(16), pair = keyPair()) {
  const theirs = Buffer.from(to.p256dh, "base64url"), ours = pair.getPublicKey();
  const secret = derive(pair.computeSecret(theirs), Buffer.from(to.auth, "base64url"), Buffer.concat([Buffer.from("WebPush: info\0"), theirs, ours]), 32);
  const cipher = createCipheriv("aes-128-gcm", derive(secret, salt, "Content-Encoding: aes128gcm\0", 16), derive(secret, salt, "Content-Encoding: nonce\0", 12));
  // หัวข้อความ: salt, ก้อนละไม่เกิน 4096 ไบต์, ความยาวกุญแจ, กุญแจที่ใช้ครั้งนี้ ส่วนไบต์ 02 ท้ายข้อความแปลว่าก้อนสุดท้าย
  return Buffer.concat([salt, Buffer.from([0, 0, 16, 0, ours.length]), ours, cipher.update(`${text}\x02`, "utf8"), cipher.final(), cipher.getAuthTag()]);
}

export function signature(endpoint: string) {
  const { secret, open } = siteKey(), text = (b: Buffer) => b.toString("base64url"), json = (v: object) => text(Buffer.from(JSON.stringify(v)));
  const claim = `${json({ typ: "JWT", alg: "ES256" })}.${json({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: CONTACT })}`;
  const key = createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "P-256", d: text(secret), x: text(open.subarray(1, 33)), y: text(open.subarray(33)) } });
  return `vapid t=${claim}.${text(sign("sha256", Buffer.from(claim), { key, dsaEncoding: "ieee-p1363" }))}, k=${text(open)}`;
}
