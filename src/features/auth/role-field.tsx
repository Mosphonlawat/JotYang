const roles = [["owner", "เจ้าของสวน"], ["tapper", "คนกรีดยาง"]];

// มาจากคำเชิญ = เลือกคนกรีดไว้ให้
export function RoleField({ invited }: { invited: boolean }) {
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">ฉันเป็น</legend>
      <div className="grid grid-cols-2 gap-3">
        {roles.map(([value, label]) => (
          <label key={value} className="flex min-h-14 cursor-pointer items-center gap-2 rounded-2xl border border-line px-3 has-checked:border-brand has-checked:bg-wash has-checked:font-semibold">
            <input type="radio" name="role" value={value} defaultChecked={invited && value === "tapper"} required className="size-5" />{label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
