"use client";

import { LocateFixed, MapPin, Search } from "lucide-react";
import { useState, useTransition } from "react";
import type { ActionState } from "@/lib/action";
import { readCoordinates } from "@/lib/coordinates";
import { keepOnFail } from "@/lib/send";
import { findPlaces, savePlotLocation } from "./actions";
import type { Place } from "./places";

// current = ตำแหน่งที่บันทึกไว้แล้ว (null = ยังไม่ได้ตั้ง ให้เปิดฟอร์มไว้เลย)
export function LocationPicker({ plotId, current }: { plotId: string; current: string | null }) {
  const [editing, setEditing] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [message, setMessage] = useState<ActionState>({});
  const [locating, setLocating] = useState(false);
  const [pending, startTransition] = useTransition();
  const busy = pending || locating;

  function save(location: { latitude: number; longitude: number; name: string | null }) {
    startTransition(async () => {
      const result = await keepOnFail(savePlotLocation)(plotId, location);
      setMessage(result);
      if (!result.ok) return;
      setPlaces([]);
      setEditing(false);
    });
  }

  function locate() {
    setMessage({});
    // เบราว์เซอร์ให้ใช้ตำแหน่งเฉพาะเว็บ https หรือ localhost
    if (!window.isSecureContext) return setMessage({ error: "เว็บนี้ยังไม่ได้ใช้ https จึงอ่านตำแหน่งไม่ได้ ให้ค้นหาชื่ออำเภอหรือวางพิกัดแทน" });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        save({ latitude: coords.latitude, longitude: coords.longitude, name: null });
      },
      (e) => {
        setLocating(false);
        setMessage({ error: e.code === e.PERMISSION_DENIED ? "ยังไม่ได้อนุญาตให้เว็บใช้ตำแหน่ง ให้ค้นหาชื่ออำเภอแทนได้" : "หาตำแหน่งไม่ได้ ลองใหม่ในที่โล่ง หรือค้นหาชื่ออำเภอแทน" });
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const query = String(new FormData(e.currentTarget).get("q"));
    const point = readCoordinates(query);
    if (point) return save({ ...point, name: null });
    startTransition(async () => {
      const result = await keepOnFail(findPlaces)(query);
      setPlaces("places" in result ? result.places : []);
      setMessage({ error: result.error });
    });
  }

  const status = (
    <div role="status" className="font-semibold empty:hidden">
      {message.error && <p className="text-bad">{message.error}</p>}
      {message.ok && <p className="text-good">{message.ok}</p>}
    </div>
  );

  if (current && !editing) {
    return (
      <div className="space-y-4">
        <p className="flex items-start gap-2"><MapPin size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden />{current}</p>
        <button type="button" className="btn btn-plain" onClick={() => { setEditing(true); setMessage({}); }}>เปลี่ยนตำแหน่ง</button>
        {status}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button type="button" className="btn btn-primary" onClick={locate} disabled={busy}>
        <LocateFixed size={20} aria-hidden />{locating ? "กำลังหาตำแหน่ง..." : "ใช้ตำแหน่งตอนนี้ (กดตอนอยู่ที่สวน)"}
      </button>
      <form onSubmit={search}>
        <label className="mb-1 block font-semibold" htmlFor={`place-${plotId}`}>หรือค้นหาตำบล อำเภอ</label>
        <div className="flex gap-2">
          <input id={`place-${plotId}`} className="field min-w-0 flex-1" name="q" required placeholder="เช่น ชะมาย ทุ่งสง" />
          <button className="btn btn-plain px-4" disabled={busy}><Search size={20} aria-hidden />ค้นหา</button>
        </div>
        <p className="mt-1 text-sm text-muted">วางพิกัดจาก Google Maps ได้ เช่น 8.16453, 99.68039</p>
      </form>
      {places.length > 0 && (
        <div>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {places.map((p) => (
              <li key={`${p.latitude},${p.longitude}`}>
                <button type="button" className="min-h-12 w-full px-4 py-2 text-left hover:bg-wash" disabled={busy} onClick={() => save(p)}>{p.name}</button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">
            ข้อมูลสถานที่ <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
          </p>
        </div>
      )}
      {status}
    </div>
  );
}
