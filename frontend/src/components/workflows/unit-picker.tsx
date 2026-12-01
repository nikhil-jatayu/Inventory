import type { Unit } from "@/lib/types";

export function UnitPicker({ units, value, disabled, onChange }: {
  units: Unit[];
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1 text-sm font-medium">Unit / Location</legend>
      <div className="flex flex-wrap gap-2">
        {units.filter(unit => unit.is_active).map(unit => (
          <button
            key={unit.id}
            type="button"
            aria-pressed={value === String(unit.id)}
            onClick={() => onChange(String(unit.id))}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white disabled:opacity-50"
          >
            {unit.name}
          </button>
        ))}
        {units.every(unit => !unit.is_active) && <span className="text-sm text-slate-500">No active units available.</span>}
      </div>
    </fieldset>
  );
}
