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

export function DispatchScheduleForm({
  onSaved,
}: {
  onSaved: (message: string) => void;
}) {
  const { user } = useAuth();
  const writable = canWrite(user?.role, "planning");

  const [lines, setLines] = useState<
    {
      key: string;
      item_id: number | null;
      item_name: string | null;
      quantity: string;
      start: string;
      end: string;
    }[]
  >(() => [
    {
      key: "1",
      item_id: null,
      item_name: null,
      quantity: "",
      start: todayISO(),
      end: todayISO(),
    },
  ]);
  const [nextKey, setNextKey] = useState(2);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const itemsQuery = useApiQuery(`/items?include_inactive=false`, 0);

  const items = (() => {
    const data = itemsQuery.data;

    if (Array.isArray(data)) {
      return data as { id: number; name: string }[];
    }

    if (data && typeof data === "object") {
      const response = data as {
        items?: { id: number; name: string }[];
        data?: { id: number; name: string }[];
        results?: { id: number; name: string }[];
      };

      if (Array.isArray(response.items)) return response.items;
      if (Array.isArray(response.data)) return response.data;
      if (Array.isArray(response.results)) return response.results;
    }

    return [];
  })();

  function update(
    key: string,
    change: Partial<{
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
    if (lines.length === 0) return setError("Add at least one item.");
    if (lines.some((row) => !row.item_id))
      return setError("Select an item for every row.");
    if (lines.some((row) => row.end < row.start))
      return setError("End date must be on or after start date.");
    if (
      lines.some(
        (row) =>
          !Number.isFinite(Number(row.quantity)) || Number(row.quantity) <= 0,
      )
    )
      return setError("Enter a positive quantity for every row.");
    setSaving(true);
    try {
      const payload = lines.map((row) => ({
        item_id: row.item_id!,
        quantity: Number(row.quantity),
        planned_date: row.start,
        planned_end_date: row.end,
      }));
      await api("/dispatch-plans/batch", {
        method: "POST",
        body: { lines: payload },
      });
      onSaved(`${lines.length} dispatch schedule(s) created.`);
      setNotice(`${lines.length} dispatch schedule(s) created.`);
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

  // Always call useApiQuery (it handles loading gracefully when data isn't needed)
  const _ = itemsQuery;

  const blocked = Boolean(itemsQuery.loading || itemsQuery.error);

  return (
    <form onSubmit={submit} className="space-y-4">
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
              {["Sr. No.", "Item", "Quantity", "Start", "End", ""].map(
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
                      required
                      disabled={saving}
                      value={row.item_id ?? ""}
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
                      <option value="">Select item</option>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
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
                      required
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
                      required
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
                      required
                      value={row.end}
                      disabled={saving}
                      onChange={(event) =>
                        update(row.key, { end: event.target.value })
                      }
                    />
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

export default function DispatchSchedulePage({
  onSaved,
}: {
  onSaved?: (message: string) => void;
}) {
  const { user } = useAuth();
  const writable = canWrite(user?.role, "planning");
  const [notice, setNotice] = useState("");

  function handleSaved(message: string) {
    setNotice(message);
    if (onSaved) onSaved(message);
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
