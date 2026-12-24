"use client";

import { Camera, ImageUp } from "lucide-react";
import jsQR from "jsqr";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { readCode } from "@/lib/invite-code";

const MAX_SIDE = 1000;

function decode(source: CanvasImageSource, width: number, height: number): string | null {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, canvas.width, canvas.height)?.data ?? null;
}

export function QrScanner() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");

  // คืน true เมื่อเจอ QR ของ JotYang
  function open(text: string | null) {
    const code = text && readCode(text);
    if (!code) return false;
    router.push(`/join/${code}`);
    return true;
  }

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const el = video.current;
        if (stopped || !el) return stream.getTracks().forEach((t) => t.stop());
        el.srcObject = stream;
        await el.play();
        timer = setInterval(() => {
          if (!el.videoWidth) return;
          const text = decode(el, el.videoWidth, el.videoHeight);
          if (!text) return;
          if (open(text)) setScanning(false);
          else setError("QR นี้ไม่ใช่คำเชิญของ JotYang");
        }, 250);
      } catch {
        if (stopped) return;
        setScanning(false);
        setError("เปิดกล้องไม่ได้ อนุญาตให้เว็บใช้กล้อง หรือถ่ายรูป QR แทน");
      }
    })();

    return () => {
      stopped = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  async function fromPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      const img = await createImageBitmap(file);
      if (!open(decode(img, img.width, img.height))) setError("หา QR ในรูปไม่เจอ ถ่ายใหม่ให้ QR อยู่กลางภาพและชัด");
    } catch {
      setError("เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่");
    }
  }

  function start() {
    setError("");
    // เบราว์เซอร์ให้ใช้กล้องสดเฉพาะเว็บ https หรือ localhost
    if (!navigator.mediaDevices?.getUserMedia) return setError("เว็บนี้ยังไม่ได้ใช้ https จึงเปิดกล้องสดไม่ได้ ให้ถ่ายรูป QR แทน");
    setScanning(true);
  }

  return (
    <div className="space-y-4">
      {scanning && (
        <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-3xl bg-ink">
          <video ref={video} playsInline muted className="size-full object-cover" />
          <div className="absolute inset-[18%] rounded-3xl border-4 border-white" aria-hidden />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {scanning
          ? <button type="button" className="btn btn-plain" onClick={() => setScanning(false)}>ปิดกล้อง</button>
          : <button type="button" className="btn btn-primary" onClick={start}><Camera size={20} aria-hidden />สแกนด้วยกล้อง</button>}
        <label className="btn btn-plain cursor-pointer focus-within:outline-3 focus-within:outline-brand">
          <ImageUp size={20} aria-hidden />ใช้รูป QR
          <input type="file" accept="image/*" className="sr-only" onChange={fromPhoto} />
        </label>
      </div>
      <p role="status" className="font-semibold text-bad empty:hidden">{error}</p>
    </div>
  );
}
