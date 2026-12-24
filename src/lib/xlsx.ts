import "server-only";
import { deflateRawSync } from "node:zlib";

// สร้างไฟล์ Excel (.xlsx) เอง ไม่ต้องติดตั้งแพ็กเกจเพิ่ม ข้างในคือไฟล์ XML หลายไฟล์รวมเป็น zip
export type CellType = "text" | "number" | "money" | "date" | "time";
export type Sheet = { name: string; columns: { head: string; type: CellType; width?: number }[]; rows: unknown[][] };

const xml = (s: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${s}`;
// ตัดอักขระควบคุมที่ XML ไม่รับ ไม่อย่างนั้น Excel จะเปิดไฟล์ไม่ได้ทั้งไฟล์
const safe = (v: unknown) => String(v).slice(0, 32_000)
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ลำดับเดียวกับ cellXfs ใน styles: 0 ข้อความ 1 หัวตาราง 2 ตัวเลข 3 เงิน 4 วันที่ (พ.ศ.) 5 วันที่และเวลา
const style: Record<CellType, number> = { text: 0, number: 2, money: 3, date: 4, time: 5 };
const styles = xml(`<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="[$-107041E]d\\ mmm\\ yyyy;@"/><numFmt numFmtId="165" formatCode="[$-107041E]d\\ mmm\\ yyyy\\ h:mm;@"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2458A6"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="0"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);

const day = 86_400_000;
// Excel เก็บวันเวลาเป็นจำนวนวันนับจาก 30 ธ.ค. 1899
const serial = (ms: number) => (ms - Date.UTC(1899, 11, 30)) / day;

function cell(ref: string, value: unknown, type: CellType) {
  if (value === null || value === undefined || value === "") return "";
  if (type !== "text") {
    const n = type === "date" ? serial(Date.parse(`${String(value).slice(0, 10)}T00:00:00Z`))
      : type === "time" ? serial(Date.parse(String(value)) + 7 * 3_600_000) : Number(value); // เวลาไทย
    if (Number.isFinite(n)) return `<c r="${ref}" s="${style[type]}"><v>${n}</v></c>`;
  }
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe(value)}</t></is></c>`;
}

const letter = (i: number): string => (i < 26 ? "" : letter(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

function sheetXml({ columns, rows }: Sheet) {
  const cols = columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width ?? (c.type === "text" ? 20 : 15)}" customWidth="1"/>`).join("");
  const head = columns.map((c, i) => `<c r="${letter(i)}1" s="1" t="inlineStr"><is><t>${safe(c.head)}</t></is></c>`).join("");
  const body = rows.map((row, y) => `<row r="${y + 2}">${columns.map((c, i) => cell(`${letter(i)}${y + 2}`, row[i], c.type)).join("")}</row>`).join("");
  return xml(`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData><row r="1">${head}</row>${body}</sheetData><autoFilter ref="A1:${letter(columns.length - 1)}${rows.length + 1}"/></worksheet>`);
}

export function toXlsx(sheets: Sheet[]) {
  const main = "application/vnd.openxmlformats-officedocument.spreadsheetml", rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const relations = (list: string[]) => xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.join("")}</Relationships>`);
  return zip([
    ["[Content_Types].xml", xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${main}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${main}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${main}.worksheet+xml"/>`).join("")}</Types>`)],
    ["_rels/.rels", relations([`<Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/>`])],
    ["xl/workbook.xml", xml(`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${safe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`)],
    ["xl/_rels/workbook.xml.rels", relations([...sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`), `<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/>`])],
    ["xl/styles.xml", styles],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]);
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
const crc32 = (data: Buffer) => ~data.reduce((crc, byte) => crcTable[(crc ^ byte) & 255] ^ (crc >>> 8), -1) >>> 0;

function zip(files: [string, string][]) {
  const parts: Buffer[] = [], index: Buffer[] = [];
  let offset = 0;
  for (const [path, text] of files) {
    const name = Buffer.from(path), raw = Buffer.from(text), data = deflateRawSync(raw);
    const info = Buffer.alloc(26);
    info.writeUInt16LE(20, 0); // เวอร์ชัน zip
    info.writeUInt16LE(8, 4); // บีบอัดแบบ deflate
    info.writeUInt16LE(0x21, 8); // วันที่ของไฟล์ข้างใน: 1 ม.ค. 1980
    info.writeUInt32LE(crc32(raw), 10);
    info.writeUInt32LE(data.length, 14);
    info.writeUInt32LE(raw.length, 18);
    info.writeUInt16LE(name.length, 22);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), info, name, data);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    index.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), info, tail, name);
    offset += 30 + name.length + data.length;
  }
  const end = Buffer.alloc(18), size = index.reduce((t, b) => t + b.length, 0);
  end.writeUInt16LE(files.length, 4);
  end.writeUInt16LE(files.length, 6);
  end.writeUInt32LE(size, 8);
  end.writeUInt32LE(offset, 12);
  return Buffer.concat([...parts, ...index, Buffer.from("PK\x05\x06", "latin1"), end]);
}
