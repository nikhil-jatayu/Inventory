"use client";

import { useState } from "react";

import { Plus, Trash2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useAuth } from "@/lib/auth";
import { canWrite } from "@/lib/types";
import { api } from "@/lib/api";
import { useApiQuery } from "@/lib/hooks";
import { todayISO } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page";

import { UnitPicker } from "@/components/workflows/unit-picker";
import { categoryForRange } from "@/lib/planning";
import type { Item, Page, Priority, Unit } from "@/lib/types";
import { regularItems, regularItemLabel, matchesRegularItem, type RegularItem } from "@/lib/regular-items";

function DispatchScheduleForm({
  onSaved,
}: {
  onSaved: (message: string) => void;
}) {
  const { user } = useAuth();
  const writable = canWrite(user?.role, "planning");

  const [lines, setLines] = useState<
    {
      key: string;
      regular?: RegularItem;
      priority?: Priority | "";
      item_id: number | null;
      item_name: string | null;
      quantity: string;
      start: string;
      end: string;
    }[]
  >(() => regularItems.map((regular, index) => ({
    key: String(index + 1), regular, item_id: null, item_name: null,
    quantity: "", start: todayISO(), end: todayISO(),
  })));
  const [nextKey, setNextKey] = useState(regularItems.length + 1);
  const [unit, setUnit] = useState("");
  const units = useApiQuery<Unit[]>("/units");
  const settings = useApiQuery<{lead_times: Record<Priority, number>}>("/planning/settings");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const itemsQuery = useApiQuery<Page<Item>>("/items?is_active=true&page_size=100");
  const items = itemsQuery.data?.items ?? [];
  const itemId = (row: (typeof lines)[number]) =>
    row.item_id ?? (row.regular ? items.find(item => matchesRegularItem(item, row.regular!))?.id : undefined);

  function update(
    key: string,
    change: Partial<{
      priority: Priority | "";
      item_id: number | null;
      item_name: string | null;
      quantity: string;
      start: string;
      end: string;
    }>,
  ) {
    setLines((old) =>
      old.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!unit) return setError("Select a unit.");
    const entered = lines.filter(row => row.quantity.trim());
    if (!entered.length) return setError("Enter a quantity for at least one item.");
    if (entered.some((row) => !itemId(row)))
      return setError("Select an item for every row.");
    if (entered.some((row) => !row.start || !row.end || row.end < row.start))
      return setError("End date must be on or after start date.");
    if (
      entered.some(
        (row) =>
          !Number.isFinite(Number(row.quantity)) || Number(row.quantity) <= 0,
      )
    )
      return setError("Enter a positive quantity for every row.");
    setSaving(true);
    try {
      const payload = entered.map((row) => ({
        item_id: itemId(row),
        unit_id: Number(unit),
        priority_override: row.priority || null,
        quantity: Number(row.quantity),
        planned_date: row.start,
        planned_end_date: row.end,
      }));
      await api("/dispatch-plans/batch", {
        method: "POST",
        body: { lines: payload },
      });
      setLines(old => old.map(row => ({ ...row, quantity: "" })));
      onSaved(`${entered.length} dispatch schedule(s) created.`);
      setNotice(`${entered.length} dispatch schedule(s) created.`);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to save schedule. Refresh before retrying.",
      );
    } finally {
      setSaving(false);
    }
  }

  const blocked = Boolean(itemsQuery.loading || itemsQuery.error || settings.loading || settings.error);

  return (
    <form onSubmit={submit} className="space-y-4">
      <UnitPicker units={units.data ?? []} value={unit} disabled={saving} onChange={setUnit} />
      {(units.error || settings.error) && <Alert tone="error">{units.error || settings.error}</Alert>}
      {(error || itemsQuery.error) && (
        <Alert tone="error">{error || itemsQuery.error}</Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Find item or reference">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Item name, project, family or model number"
            disabled={saving}
          />
        </Field>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-600">
            <tr>
              {["Sr. No.", "Item", "Quantity", "Start", "End", "Category", ""].map(
                (heading, index) => (
                  <th key={index} className="p-2">
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {lines.map((row, index) => {
              return (
                <tr key={row.key} className="border-t">
                  <td className="p-2">{index + 1}</td>
                  <td className="p-2 min-w-[320px]">
                    <Select
                      disabled={saving}
                      value={itemId(row) ?? ""}
                      onChange={(event) =>
                        update(row.key, {
                          item_id:
                            event.target.value === ""
                              ? null
                              : Number(event.target.value),
                          item_name:
                            event.target.value === ""
                              ? null
                              : (items.find(
                                  (i) => i.id === Number(event.target.value),
                                )?.name ?? null),
                        })
                      }
                    >
                      <option value="">{row.regular ? regularItemLabel(row.regular) : "Select item"}</option>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {regularItemLabel(item)}
                        </option>
                      ))}
                    </Select>
                    {row.item_name && (
                      <p className="mt-1 text-xs text-slate-500">
                        {row.item_name}
                      </p>
                    )}
                  </td>
                  <td className="p-2 w-28">
                    <Input
                      aria-label={`Quantity ${index + 1}`}
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={row.quantity}
                      disabled={saving}
                      onChange={(event) =>
                        update(row.key, { quantity: event.target.value })
                      }
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label={`Start ${index + 1}`}
                      type="date"
                      value={row.start}
                      disabled={saving}
                      onChange={(event) =>
                        update(row.key, { start: event.target.value })
                      }
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label={`End ${index + 1}`}
                      type="date"
                      min={row.start}
                      value={row.end}
                      disabled={saving}
                      onChange={(event) =>
                        update(row.key, { end: event.target.value })
                      }
                    />
                  </td>
                  <td className="p-2">
                    <Select aria-label={`Category ${index + 1}`} value={row.priority ?? ""}
                      disabled={saving || !settings.data}
                      onChange={event => update(row.key, { priority: event.target.value as Priority | "" })}>
                      <option value="">Auto · {categoryForRange(row.start, row.end, settings.data?.lead_times)?.category ?? "Set dates"}</option>
                      <option value="NORMAL">Normal</option>
                      <option value="URGENT">Urgent</option>
                      <option value="EMERGENCY">Emergency</option>
                    </Select>
                  </td>
                  <td className="p-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      type="button"
                      aria-label={`Remove row ${index + 1}`}
                      disabled={saving || lines.length === 1}
                      onClick={() =>
                        setLines((old) => old.filter((x) => x.key !== row.key))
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
          disabled={saving || lines.length >= 100}
          onClick={() => {
            setLines((old) => [
              ...old,
              {
                key: String(nextKey),
                item_id: null,
                item_name: null,
                quantity: "",
                start: todayISO(),
                end: todayISO(),
              },
            ]);
            setNextKey((k) => Number(k) + 1);
          }}
        >
          <Plus className="h-4 w-4" /> Add Item
        </Button>
        <strong>Total items: {lines.length}</strong>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button
          variant="secondary"
          type="button"
          disabled={saving}
          onClick={() => setLines([])}
        >
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={blocked}>
          Create Schedule
        </Button>
      </div>
    </form>
  );
}

export default function DispatchSchedulePage() {
  const { user } = useAuth();
  const writable = canWrite(user?.role, "planning");
  const [notice, setNotice] = useState("");

  function handleSaved(message: string) {
    setNotice(message);
  }

  if (!writable) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Create Dispatch Schedule"
          description="Create new dispatch schedules with items, quantities and date ranges."
        />
        <Alert tone="error">
          Your role does not have permission to create dispatch schedules.
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Create Dispatch Schedule"
        description="Create new dispatch schedules with items, quantities and date ranges."
      />
      {notice && (
        <Alert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      <DispatchScheduleForm onSaved={handleSaved} />
    </div>
  );
}
