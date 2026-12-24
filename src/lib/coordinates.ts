export type Coordinates = { latitude: number; longitude: number };

// อ่านพิกัดที่คัดลอกจาก Google Maps เช่น "8.16453, 99.68039" หรือลิงก์ที่มี @8.16453,99.68039
export function readCoordinates(input: string): Coordinates | null {
  const m = input.match(/(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  let [latitude, longitude] = [Number(m[1]), Number(m[2])];
  if (Math.abs(latitude) > 90) [latitude, longitude] = [longitude, latitude]; // วางสลับกันมา
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}
