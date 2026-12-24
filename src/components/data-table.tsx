// ตารางสำหรับจอคอม (มือถือใช้การ์ดแทน)
export type Column<T> = { head: string; cell: (row: T) => React.ReactNode; right?: boolean; wide?: boolean }; // wide = แสดงเฉพาะจอ 1280px ขึ้นไป

// flat = วางในการ์ดที่มีกรอบอยู่แล้ว ไม่ต้องมีกรอบซ้อน
export function DataTable<T extends { id: string }>({ columns, rows, flat }: { columns: Column<T>[]; rows: T[]; flat?: boolean }) {
  return (
    <div className={`hidden overflow-x-auto lg:block ${flat ? "" : "rounded-2xl bg-white shadow-soft"}`}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-muted">
            {columns.map((c) => <th key={c.head} scope="col" className={`px-2.5 py-3 font-semibold whitespace-nowrap xl:px-4 ${c.wide ? "max-xl:hidden" : ""} ${c.right ? "text-right" : "text-left"}`}>{c.head}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-line last:border-0 hover:bg-paper">
              {columns.map((c) => <td key={c.head} className={`px-2.5 py-3 xl:px-4 ${c.wide ? "max-xl:hidden" : ""} ${c.right ? "text-right whitespace-nowrap tabular-nums" : ""}`}>{c.cell(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
