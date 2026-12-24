"use client";

export function PrintButton() {
  return <button className="btn btn-plain" onClick={() => window.print()}>พิมพ์ / บันทึก PDF</button>;
}
