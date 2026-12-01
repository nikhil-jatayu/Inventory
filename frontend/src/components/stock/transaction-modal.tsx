"use client";

import { useState } from "react";
import { ArrowDownCircle, ArrowUpCircle } from "lucide-react";

import { ItemPicker, type ItemOption } from "@/components/item-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { api } from "@/lib/api";
import { useActiveItems, itemLabel, type ActiveItem } from "@/lib/active-items";
import type { StockTxnType } from "@/lib/types";
import { todayISO } from "@/lib/utils";

interface TransactionModalProps {
  open: boolean;
  fixedItem?: { id: number; name: string; family: string } | null;
  defaultType?: Extract<StockTxnType, "OPENING" | "RECEIPT" | "ADJUSTMENT">;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function TransactionModal({
  open,
  fixedItem,
  defaultType = "RECEIPT",
  onClose,
  onSaved,
}: TransactionModalProps) {
  const items = useActiveItems(open && !fixedItem);
  type Row = { key: number; item?: ItemOption | null; defaultItem?: ActiveItem; quantity: string };
  const defaults: Row[] = (items.data ?? []).map(item => ({ key: -item.id, defaultItem: item, quantity: "" }));
  const [draft, setDraft] = useState<Row[] | null>(null);
  const rows = draft ?? defaults;
  const setRows = (updateRows: (rows: Row[]) => Row[]) =>
    setDraft(previous => updateRows(previous ?? defaults));
  const [nextKey, setNextKey] = useState(1);
  const [type, setType] = useState<"OPENING" | "RECEIPT" | "ADJUSTMENT">(defaultType);
  const [quantity, setQuantity] = useState("");
  const [date, setDate] = useState(todayISO());
  const [ref, setRef] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdjustment = type === "ADJUSTMENT";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const entered = fixedItem
      ? [{ item: fixedItem, quantity }]
      : rows.filter(row => row.quantity.trim()).map(row => ({ item: row.defaultItem ?? row.item, quantity: row.quantity }));
    if (entered.length > 100) {
      setError("Enter at most 100 items per submission.");
      return;
    }
    if (!entered.length || entered.some(row => !row.item)) {
      setError("Select an item and enter a quantity for at least one row.");
      return;
    }
    if (entered.some(row => !Number.isFinite(Number(row.quantity)) || !Number(row.quantity)
      || (!isAdjustment && Number(row.quantity) < 0))) {
      setError(isAdjustment ? "Enter a non-zero quantity." : "Opening stock and receipts must be positive.");
      return;
    }

    setSaving(true);
    try {
      const payload = entered.map(row => ({
        item_id: row.item!.id,
        type,
        quantity: Number(row.quantity),
        date,
        ref: ref.trim() || null,
        remarks: remarks.trim() || null,
      }));
      await api(fixedItem ? "/stock/transactions" : "/stock/transactions/batch", {
        method: "POST",
        body: fixedItem ? payload[0] : payload,
      });
      onSaved(`Stock entry recorded for ${entered.length} item(s).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save the stock entry.");
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Stock"
      description="Post opening stock, a receipt, or a signed adjustment to the ledger."
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="stock-form" loading={saving} disabled={items.loading || Boolean(items.error)}>
            Save entry
          </Button>
        </div>
      }
    >
      <form id="stock-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}

        {fixedItem ? (
          <Field label="Item">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <p className="text-sm font-medium text-slate-800">{fixedItem.name}</p>
              <p className="text-xs text-slate-500">{fixedItem.family}</p>
            </div>
          </Field>
        ) : (
          <div className="space-y-2">
            {items.loading && <p role="status">Loading items…</p>}
            {items.error && <Alert tone="error">{items.error}</Alert>}
            {rows.map((row, index) => (
              <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-2">
                {row.defaultItem ? <span className="text-sm">{itemLabel(row.defaultItem)}</span> : (
                  <ItemPicker value={row.item ?? null} onChange={item => setRows(old =>
                    old.map(current => current.key === row.key ? { ...current, item } : current))} />
                )}
                <Input type="number" step="0.01" aria-label={`Quantity ${index + 1}`}
                  disabled={saving} value={row.quantity}
                  onChange={event => setRows(old => old.map(current => current.key === row.key
                    ? { ...current, quantity: event.target.value } : current))} />
                <Button type="button" variant="ghost" disabled={saving}
                  onClick={() => setRows(old => old.filter(current => current.key !== row.key))}>Remove</Button>
              </div>
            ))}
            <Button type="button" variant="secondary" disabled={saving || items.loading || Boolean(items.error)}
              onClick={() => {
                setRows(old => [...old, { key: nextKey, quantity: "" }]);
                setNextKey(key => key + 1);
              }}>Add Item</Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Entry type" htmlFor="stock-type" required>
            <Select
              id="stock-type"
              value={type}
              onChange={(event) =>
                setType(event.target.value as "OPENING" | "RECEIPT" | "ADJUSTMENT")
              }
            >
              <option value="RECEIPT">Receipt</option>
              <option value="OPENING">Opening stock</option>
              <option value="ADJUSTMENT">Adjustment</option>
            </Select>
          </Field>
          {fixedItem && <Field
            label="Quantity"
            htmlFor="stock-quantity"
            hint={isAdjustment ? "Use a negative number to reduce stock." : "Must be positive."}
            required
          >
            <Input
              id="stock-quantity"
              type="number"
              step="0.01"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder={isAdjustment ? "-5" : "100"}
              autoFocus={!fixedItem}
            />
          </Field>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor="stock-date" required>
            <Input
              id="stock-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          <Field label="Reference" htmlFor="stock-ref" hint="GRN, invoice or note number.">
            <Input
              id="stock-ref"
              value={ref}
              onChange={(event) => setRef(event.target.value)}
              placeholder="Optional"
            />
          </Field>
        </div>

        <Field label="Remarks" htmlFor="stock-remarks">
          <Textarea
            id="stock-remarks"
            value={remarks}
            onChange={(event) => setRemarks(event.target.value)}
            placeholder="Optional note"
            rows={2}
          />
        </Field>

        <div className="flex items-start gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
          {isAdjustment ? (
            <ArrowDownCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <ArrowUpCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          )}
          <span>
            Stock entries are permanent ledger transactions. An adjustment cannot make available
            stock negative.
          </span>
        </div>
      </form>
    </Modal>
  );
}
