// ข้อความใน QR พร้อมเพย์ ตามมาตรฐาน EMVCo ที่แอปธนาคารไทยทุกแห่งอ่านได้
// แต่ละช่องคือ รหัส 2 หลัก + ความยาว 2 หลัก + ค่า
const field = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;

// CRC-16/CCITT-FALSE ปิดท้าย แอปธนาคารใช้ตรวจว่า QR ไม่เพี้ยน
function crc16(text: string) {
  let crc = 0xffff;
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// phone = เบอร์มือถือ 10 หลักที่ผูกพร้อมเพย์ไว้
export function promptPayText(phone: string, amount: number) {
  const account = field("00", "A000000677010111") + field("01", `0066${phone.slice(1)}`);
  const text = field("00", "01") + field("01", "12") + field("29", account) + field("58", "TH") + field("53", "764") + field("54", amount.toFixed(2)) + "6304";
  return text + crc16(text);
}
