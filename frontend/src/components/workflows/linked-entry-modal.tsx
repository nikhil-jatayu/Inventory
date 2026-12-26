"use client";

import { useState } from "react";
import { UnitPicker } from "@/components/workflows/unit-picker";
import { Plus, Trash2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { api, qs } from "@/lib/api";
import { useApiQuery } from "@/lib/hooks";
import type { Unit } from "@/lib/types";
import { formatDate, formatQuantity, todayISO } from "@/lib/utils";

import { useActiveItems, itemLabel, type ActiveItem } from "@/lib/active-items";



type Mode = "receipt" | "purchase-rejection" | "unit-rejection";
type Option = {
  id: number;
  item_id: number;
  item_name: string;
  project: string;
  outstanding_quantity: number;
  planned_date?: string;
  planned_end_date?: string;
  dispatch_date?: string;
  invoice_number?: string;
};
type Draft = { key: number; reference: string; quantity: string; item?: ActiveItem };

const TITLES = {
  receipt: "Add Purchase",
  "purchase-rejection": "Add Purchase Rejection",
  "unit-rejection": "Add Unit Rejection",
};
const DESCRIPTIONS = {
  receipt:
    "Receive quantities against existing purchase plans. Accepted pieces increase inventory.",
  "purchase-rejection":
    "Cancel all or part of outstanding purchase plans. This does not change stock.",
  "unit-rejection":
    "Record rejected pieces against actual deliveries. Net sales decrease; stock does not change.",
};

export function LinkedEntryForm({
  mode,
  onClose,
  onSaved,
  initialPlanId,
  submitLabel,
}: {
  mode: Mode;
  onClose?: () => void;
  onSaved: (message: string) => void;
  initialPlanId?: number;
  submitLabel?: string;
}) {
  const isUnit = mode === "unit-rejection";
  const isReceipt = mode === "receipt";
  const [unit, setUnit] = useState("");
  const [rgp, setRgp] = useState("");
  const items = useActiveItems(mode !== "purchase-rejection");
  const defaultRows: Draft[] = mode === "purchase-rejection"
    ? [{ key: 0, reference: initialPlanId ? String(initialPlanId) : "", quantity: "" }]
    : (items.data ?? []).map(item => ({ key: -item.id, item, reference: "", quantity: "" }));
  const [draft, setDraft] = useState<Draft[] | null>(null);
  const rows = draft ?? defaultRows;
  const setRows = (updateRows: (rows: Draft[]) => Draft[]) =>
    setDraft(previous => updateRows(previous ?? defaultRows));
  const [nextKey, setNextKey] = useState(1);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const settings = useApiQuery<{ today: string }>(isUnit ? null : "/planning/settings");
  const entryDate = isUnit ? todayISO() : settings.data?.today;
  const units = useApiQuery<Unit[]>(isUnit ? "/units" : null);
  const query = useApiQuery<Option[]>(
    isUnit
      ? unit
        ? `/rejections/eligible-dispatches${qs({ unit_id: unit })}`
        : null
      : "/purchase-plans",
  );
  const activeIds = new Set(items.data?.map(item => item.id));
  const options = (query.data ?? []).filter(option => option.outstanding_quantity > 0
    && (mode === "purchase-rejection" || activeIds.has(option.item_id)));
  const byId = new Map(options.map((option) => [String(option.id), option]));
  const optionLabel = (option: Option) =>
    `${option.item_name} · ${option.project} | ${
      isUnit
        ? `${option.invoice_number} / #${option.id} · ${formatDate(option.dispatch_date!)}`
        : `Plan #${option.id} · ${formatDate(option.planned_date!)}`
    } | Remaining ${formatQuantity(option.outstanding_quantity)}`;

  function update(key: number, change: Partial<Draft>) {
    setRows((old) =>
      old.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!entryDate) return setError("Wait for the entry date to load.");
    if (isUnit && !unit) return setError("Select a unit.");
    if (!isReceipt && !/^[A-Z0-9/-]{1,80}$/i.test(rgp.trim()))
      return setError("Enter an RGP number using letters, digits, hyphens or slashes.");
    const entered = rows.filter(row => row.quantity.trim());
    if (entered.length > 100) return setError("Enter at most 100 items per submission.");
    if (!entered.length) return setError("Enter a quantity for at least one item.");
    if (entered.some((row) => !byId.has(row.reference)))
      return setError("Select an eligible reference for every item.");
    if (new Set(entered.map((row) => row.reference)).size !== entered.length)
      return setError("Each dispatch or purchase plan can appear only once per entry.");
    if (
      entered.some(
        (row) =>
          !Number.isFinite(Number(row.quantity)) ||
          Number(row.quantity) <= 0 ||
          Number(row.quantity) > byId.get(row.reference)!.outstanding_quantity,
      )
    )
      return setError(
        "Enter a positive quantity no greater than the remaining balance for each row.",
      );
    const lines = entered.map((row) => ({
      item_id: byId.get(row.reference)!.item_id,
      quantity: Number(row.quantity),
      ...(isUnit
        ? { dispatch_id: Number(row.reference) }
        : { plan_id: Number(row.reference) }),
    }));
    setSaving(true);
    try {
      if (isReceipt) {
        const purchase = await api<{ id: number }>("/purchases", {
          method: "POST",
          body: { purchase_date: entryDate, lines },
        });
        onSaved(`PURCHASE-${purchase.id} recorded and inventory updated.`);
        return;
      }
      await api(isUnit ? "/rejections/batch" : "/purchase-rejections/batch", {
        method: "POST",
        body: {
          rgp_number: rgp.trim(),
          rejection_date: entryDate,
          ...(isUnit ? { unit_id: Number(unit) } : {}),
          lines,
        },
      });
      onSaved(
        isUnit
          ? "Unit rejection recorded and net sales updated."
          : "Purchase cancellation recorded and outstanding balance updated.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to save entry. Refresh before retrying.",
      );
    } finally {
      setSaving(false);
    }
  }

  const blocked = !entryDate || items.loading || Boolean(items.error) || query.loading || options.length === 0;

  return (
    <form id="linked-entry" onSubmit={submit} className="space-y-4">
      {items.error && <Alert tone="error">{items.error}</Alert>}
      {items.loading && <p role="status">Loading items…</p>}
      {(error || settings.error || query.error || units.error) && (
        <Alert tone="error">{error || settings.error || query.error || units.error}</Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {isReceipt ? (
          <Field label="Sr. No. (automatic)">
            <Input value="Generated on save" disabled />
          </Field>
        ) : (
          <Field label="RGP No." required>
            <Input
              required
              value={rgp}
              maxLength={80}
              onChange={(event) => setRgp(event.target.value.toUpperCase())}
              disabled={saving}
            />
          </Field>
        )}
        <Field label="Date (automatic)">
          <Input type="date" value={entryDate ?? ""} readOnly disabled />
        </Field>
        {isUnit && (
          <UnitPicker units={units.data ?? []} value={unit} disabled={saving} onChange={value => {
            if (value === unit) return;
            setUnit(value);
            setDraft(null);
            setNextKey(1);
          }} />
        )}
      </div>
      <Field label="Find item or reference">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Item, project, plan or invoice number"
          disabled={saving}
        />
      </Field>
      {isUnit && !unit ? (
        <p className="text-sm text-slate-500">
          Select a unit to see its eligible dispatches.
        </p>
      ) : query.loading ? (
        <p className="text-sm text-slate-500">Loading eligible records…</p>
      ) : options.length === 0 ? (
        <Alert tone="info">
          No eligible {isUnit ? "dispatches" : "purchase plans"} with an outstanding
          quantity.
        </Alert>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-600">
            <tr>
              {[
                "Sr. No.",
                isUnit ? "Item / Actual dispatch" : "Item / Purchase plan",
                "Remaining",
                "Quantity",
                "",
              ].map((heading, index) => (
                <th key={index} className="p-2">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const option = byId.get(row.reference);
              return (
                <tr key={row.key} className="border-t">
                  <td className="p-2">{index + 1}</td>
                  <td className="min-w-[320px] p-2">
                    <Select
                      aria-label={`Reference ${index + 1}`}
                      value={row.reference}
                      disabled={saving || query.loading}
                      onChange={(event) =>
                        update(row.key, {
                          reference: event.target.value,
                          quantity: "",
                        })
                      }
                    >
                      <option value="">{row.item ? itemLabel(row.item) : "Select item and reference"}</option>
                      {options
                        .filter(option => !row.item || option.item_id === row.item.id)
                        .filter(
                          (option) =>
                            String(option.id) === row.reference ||
                            (!rows.some(
                              (other) =>
                                other.key !== row.key &&
                                other.reference === String(option.id),
                            ) &&
                              optionLabel(option)
                                .toLowerCase()
                                .includes(search.toLowerCase())),
                        )
                        .map((option) => (
                          <option key={option.id} value={option.id}>
                            {optionLabel(option)}
                          </option>
                        ))}
                    </Select>
                    {option && (
                      <p className="mt-1 text-xs text-slate-500">
                        {option.item_name} · {option.project} ·{" "}
                        {isUnit ? option.invoice_number : `Plan #${option.id}`}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {option ? formatQuantity(option.outstanding_quantity) : "—"}
                  </td>
                  <td className="w-28 p-2">
                    <Input
                      aria-label={`Quantity ${index + 1}`}
                      autoComplete="off"
                      type="number"
                      min="0.01"
                      max={option?.outstanding_quantity}
                      step="0.01"
                      value={row.quantity}
                      disabled={saving || !option}
                      onChange={(event) =>
                        update(row.key, { quantity: event.target.value })
                      }
                    />
                  </td>
                  <td className="p-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      type="button"
                      aria-label={`Remove row ${index + 1}`}
                      disabled={saving || rows.length === 1}
                      onClick={() =>
                        setRows((old) => old.filter((item) => item.key !== row.key))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between">
        <Button
          variant="secondary"
          type="button"
          disabled={saving || items.loading || Boolean(items.error)}
          onClick={() => {
            setRows((old) => [
              ...old,
              { key: nextKey, reference: "", quantity: "" },
            ]);
            setNextKey((value) => value + 1);
          }}
        >
          <Plus className="h-4 w-4" /> Add Item
        </Button>
        <strong>
          Total:{" "}
          {formatQuantity(rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0))}
        </strong>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        {onClose && (
          <Button
            variant="secondary"
            type="button"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" loading={saving} disabled={blocked}>
          {submitLabel ?? (isReceipt ? "Save purchase" : "Save rejection")}
        </Button>
      </div>
    </form>
  );
}

export function LinkedEntryModal({
  mode,
  onClose,
  onSaved,
  initialPlanId,
}: {
  mode: Mode;
  onClose: () => void;
  onSaved: (message: string) => void;
  initialPlanId?: number;
}) {
  return (
    <Modal
      open
      onClose={onClose}
      title={TITLES[mode]}
      description={DESCRIPTIONS[mode]}
      size="xl"
    >
      <LinkedEntryForm
        mode={mode}
        onClose={onClose}
        onSaved={onSaved}
        initialPlanId={initialPlanId}
      />
    </Modal>
  );
}
