"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { type ActiveItem, itemLabel } from "@/lib/active-items";
import { api } from "@/lib/api";
import { useApiQuery } from "@/lib/hooks";
import type { DispatchPlan, Unit } from "@/lib/types";
import { formatQuantity, todayISO } from "@/lib/utils";
import { UnitPicker } from "./unit-picker";

type Plan = Pick<DispatchPlan, "id" | "item_id" | "planned_date" | "outstanding_quantity"> &
  Partial<Pick<DispatchPlan, "unit_id" | "po_line_id" | "po_number">>;

type Props = {
  mode: "receipt" | "purchase-rejection" | "sale";
  initialPlanId?: number;
  onClose?: () => void;
  onSaved: (message: string) => void;
  submitLabel?: string;
};

const hundredths = (quantity: number) => Math.round(quantity * 100);

export function ItemEntry({ mode, initialPlanId, onClose, onSaved, submitLabel }: Props) {
  const sale = mode === "sale";
  const receipt = mode === "receipt";
  const label = sale ? "Invoice No." : receipt ? "Sr. No." : "RGP No.";
  const items = useApiQuery<(ActiveItem & { current_inventory: number })[]>("/items/active?include_stock=true");
  const plans = useApiQuery<Plan[]>(sale ? "/dispatch-plans" : "/purchase-plans");
  const units = useApiQuery<Unit[]>(sale ? "/units" : null);
  const [reference, setReference] = useState("");
  const [date, setDate] = useState("");
  const [unit, setUnit] = useState("");
  const [po, setPo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [values, setValues] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const loading = items.loading || plans.loading || units.loading;
  const failure = items.error || plans.error || units.error;

  const grouped = new Map<number, Plan[]>();
  const eligible = (plans.data ?? []).filter(p => p.outstanding_quantity > 0 &&
    (!initialPlanId || p.id === initialPlanId) &&
    (!sale || !p.unit_id || p.unit_id === Number(unit)));
  eligible.sort((a, b) => a.planned_date.localeCompare(b.planned_date) || a.id - b.id);
  for (const plan of eligible) {
    const list = grouped.get(plan.item_id) ?? [];
    list.push(plan);
    grouped.set(plan.item_id, list);
  }
  const rows = (items.data ?? []).filter(item => !initialPlanId || grouped.has(item.id)).map(item => {
    const matches = grouped.get(item.id) ?? [];
    const total = matches.reduce((sum, p) => sum + hundredths(p.outstanding_quantity), 0);
    return { item, matches, total, value: values[item.id] ?? "" };
  });
  const entered = rows.filter(row => row.value !== "");
  const sum = entered.reduce((n, row) => n + hundredths(Number(row.value)), 0);
  const blocked = saving || loading || !!failure || !rows.length;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked) return;
    setError("");
    const ref = reference.trim();
    if (!ref || !date) return setError("Enter the reference and date.");
    if (sale && !unit) return setError("Select a unit.");
    if (!entered.length) return setError("Enter at least one quantity.");
    const lines = [];
    for (const { item, matches, total, value } of entered) {
      let remaining = hundredths(Number(value));
      if (!Number.isSafeInteger(remaining) || remaining <= 0 || (total && remaining > total))
        return setError("Check the quantity for " + itemLabel(item));
      if (sale && remaining > hundredths(item.current_inventory))
        return setError("Insufficient stock for " + itemLabel(item));
      if (!matches.length) {
        lines.push({ item_id: item.id, plan_id: null, quantity: remaining / 100 });
      }
      for (const plan of matches) {
        if (!remaining) break;
        if (plan.po_line_id && po !== plan.po_number)
          return setError("Enter the linked PO " + plan.po_number + " for " + itemLabel(item));
        const used = Math.min(remaining, hundredths(plan.outstanding_quantity));
        lines.push({ item_id: item.id, plan_id: plan.id, quantity: used / 100 });
        remaining -= used;
      }
    }
    if (lines.length > 100) return setError("Split this entry into batches of at most 100 plan or item lines.");
    const body = sale
      ? { invoice_number: ref, dispatch_date: date, unit_id: Number(unit), po_number: po || null, remarks: remarks || null }
      : receipt ? { serial_number: ref, purchase_date: date }
      : { rgp_number: ref, rejection_date: date };
    setSaving(true);
    try {
      await api(sale ? "/dispatches/batch" : receipt ? "/purchases" : "/purchase-rejections/batch",
        { method: "POST", body: { ...body, lines } });
      onSaved((sale ? "Invoice " : receipt ? "Purchase " : "Purchase rejection ") + ref + " recorded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save entry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit} autoComplete="off">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={label} required>
          <Input required maxLength={sale ? 32 : 80} disabled={saving} value={reference}
            onChange={e => setReference(e.target.value)} />
        </Field>
        <Field label="Date" required>
          <Input type="date" required max={todayISO()} disabled={saving} value={date}
            onChange={e => setDate(e.target.value)} />
        </Field>
        {sale && <>
          <UnitPicker units={units.data ?? []} value={unit} disabled={saving} onChange={setUnit} />
          <Field label="PO No. (optional)">
            <Input value={po} maxLength={8} pattern="[0-9]{8}" inputMode="numeric"
              disabled={saving} onChange={e => setPo(e.target.value)} />
          </Field>
        </>}
      </div>
      {loading ? <p role="status">Loading items…</p> : failure ? <Alert tone="error">{failure}</Alert>
        : !rows.length ? <Alert tone="info">{initialPlanId ? "This plan is no longer available." : "No active items."}</Alert>
        : <>
          <p className="text-sm text-slate-600">
            Enter only the quantities you need. Open plans are filled earliest first.
            {!initialPlanId && " Items without a plan can be entered directly."}
          </p>
          <div className="max-h-[45vh] overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-left">
                <tr><th className="p-3">Item / Project</th><th className="p-3">Stock</th>
                  <th className="p-3">Total outstanding</th><th className="p-3">Quantity</th></tr>
              </thead>
              <tbody>{rows.map(({ item, value, total }) => (
                <tr className="border-t border-slate-100" key={item.id}>
                  <td className="p-3">{itemLabel(item)}</td>
                  <td className="p-3">{formatQuantity(item.current_inventory)}</td>
                  <td className="p-3">{sale && !unit ? "Select unit" : total ? formatQuantity(total / 100) : "No plan"}</td>
                  <td className="w-36 p-2">
                    <Input type="number" min="0.01" step="0.01" autoComplete="off" disabled={saving}
                      aria-label={"Quantity for " + itemLabel(item)} value={value}
                      onChange={e => setValues({ ...values, [item.id]: e.target.value })} />
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>}
      {sale && <Field label="Remarks (optional)">
        <Textarea maxLength={2000} disabled={saving} value={remarks} onChange={e => setRemarks(e.target.value)} />
      </Field>}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <strong className="mr-auto">Total: {formatQuantity(sum / 100)}</strong>
        {onClose && <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>}
        <Button type="submit" loading={saving} disabled={blocked}>
          {submitLabel ?? (sale ? "Record sale" : receipt ? "Save purchase" : "Save rejection")}
        </Button>
      </div>
    </form>
  );
}
