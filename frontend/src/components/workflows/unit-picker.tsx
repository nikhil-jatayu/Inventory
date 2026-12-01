import type { Unit } from "@/lib/types";

type UnitPickerProps = {
  units: Unit[];
  label?: string;
  disabled?: boolean;
} & (
  | { multiple?: false; value: string; onChange: (value: string) => void }
  | { multiple: true; value: string[]; onChange: (value: string[]) => void }
);

export function UnitPicker(props: UnitPickerProps) {
  const { units, disabled, label = "Unit / Location" } = props;
  const activeUnits = units.filter(unit => unit.is_active);

  function selectUnit(id: string) {
    if (props.multiple) {
      props.onChange(props.value.includes(id)
        ? props.value.filter(value => value !== id)
        : [...props.value, id]);
    } else {
      props.onChange(id);
    }
  }

  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {activeUnits.map(unit => (
          <button
            key={unit.id}
            type="button"
            aria-pressed={props.multiple ? props.value.includes(String(unit.id)) : props.value === String(unit.id)}
            onClick={() => selectUnit(String(unit.id))}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white disabled:opacity-50"
          >
            {unit.name}
          </button>
        ))}
        {activeUnits.length === 0 && <span className="text-sm text-slate-500">No active units available.</span>}
      </div>
    </fieldset>
  );
}
