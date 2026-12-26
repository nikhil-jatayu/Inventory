"use client";

import { useState } from "react";
import { ItemEntry } from "./item-entry";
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
    "Received quantities increase inventory.",
  "purchase-rejection":
    "Record rejected quantities without changing stock.",
  "unit-rejection":
    "Record rejected pieces against actual deliveries. Net sales decrease; stock does not change.",
};

type EntryProps = {
  mode: Mode;
  onClose?: () => void;
  onSaved: (message: string) => void;
  initialPlanId?: number;
  submitLabel?: string;
};

export function LinkedEntryForm(props: EntryProps) {
  return props.mode === "unit-rejection"
    ? <UnitRejectionForm {...props} />
    : <ItemEntry {...props} mode={props.mode} />;
}

function UnitRejectionForm({ onSaved, onClose, submitLabel }: EntryProps) {
  const [unit, setUnit] = useState("");
  const [rgp, setRgp] = useState("");
  const items = useActiveItems();
  const defaultRows: Draft[] = (items.data ?? []).map(item => ({
    key: -item.id, item, reference: "", quantity: "",
  }));
  const [draft, setDraft] = useState<Draft[] | null>(null);
  const rows = draft ?? defaultRows;
  const setRows = (updateRows: (rows: Draft[]) => Draft[]) =>
    setDraft(previous => updateRows(previous ?? defaultRows));
  const [nextKey, setNextKey] = useState(1);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const entryDate = todayISO();
  const units = useApiQuery<Unit[]>("/units");
  const query = useApiQuery<Option[]>(
    unit ? '/rejections/eligible-dispatches' + qs({ unit_id: unit }) : null,
  );
  const activeIds = new Set(items.data?.map(item => item.id));
  const options = (query.data ?? []).filter(option => option.outstanding_quantity > 0
    && activeIds.has(option.item_id));
  const byId = new Map(options.map((option) => [String(option.id), option]));
  const optionLabel = (option: Option) =>
    `${option.item_name} · ${option.project} | ${
      `${option.invoice_number} / #${option.id} · ${formatDate(option.dispatch_date!)}`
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
    if (!unit) return setError("Select a unit.");
    if (!/^[A-Z0-9/-]{1,80}$/i.test(rgp.trim()))
      return setError("Enter an RGP number using letters, digits, hyphens or slashes.");
    const entered = rows.filter(row => row.quantity.trim());
    if (entered.length > 100) return setError("Enter at most 100 items per submission.");
    if (!entered.length) return setError("Enter a quantity for at least one item.");
    if (entered.some((row) => !byId.has(row.reference)))
      return setError("Select an eligible reference for every item.");
    if (new Set(entered.map((row) => row.reference)).size !== entered.length)
      return setError("Each dispatch can appear only once per entry.");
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
      dispatch_id: Number(row.reference),
    }));
    setSaving(true);
    try {
      await api("/rejections/batch", {
        method: "POST",
        body: { rgp_number: rgp.trim(), rejection_date: entryDate, unit_id: Number(unit), lines },
      });
      onSaved("Unit rejection recorded and net sales updated.");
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
      {(error || query.error || units.error) && (
        <Alert tone="error">{error || query.error || units.error}</Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="RGP No." required>
          <Input
            required
            value={rgp}
            maxLength={80}
            onChange={(event) => setRgp(event.target.value.toUpperCase())}
            disabled={saving}
          />
        </Field>
        <Field label="Date (automatic)">
          <Input type="date" value={entryDate ?? ""} readOnly disabled />
        </Field>
        <UnitPicker units={units.data ?? []} value={unit} disabled={saving} onChange={value => {
          if (value === unit) return;
          setUnit(value);
          setDraft(null);
          setNextKey(1);
        }} />
      </div>
      <Field label="Find item or reference">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Item, project or invoice number"
          disabled={saving}
        />
      </Field>
      {!unit ? (
        <p className="text-sm text-slate-500">
          Select a unit to see its eligible dispatches.
        </p>
      ) : query.loading ? (
        <p className="text-sm text-slate-500">Loading eligible records…</p>
      ) : options.length === 0 ? (
        <Alert tone="info">
          No eligible dispatches with an outstanding
          quantity.
        </Alert>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-600">
            <tr>
              {[
                "Sr. No.",
                "Item / Actual dispatch",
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
                        {option.invoice_number}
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
          {submitLabel ?? "Save rejection"}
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
