"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatQuantity } from "@/lib/utils";

export function ReportChart({ title, rows }: {
  title: string;
  rows: { label: string; value: number }[];
}) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.label, (totals.get(row.label) ?? 0) + Number(row.value));
  const values = [...totals];
  const max = Math.max(1, ...values.map(([, value]) => Math.abs(value)));

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {values.length ? (
        <ul className="space-y-2">
          {values.map(([label, value]) => (
            <li key={label} className="grid grid-cols-[minmax(5rem,1fr)_minmax(3rem,3fr)_auto] items-center gap-3 text-sm">
              <span>{label}</span>
              <div aria-hidden className="h-3 rounded bg-slate-100">
                <div className="h-full rounded bg-indigo-600" style={{ width: `${Math.abs(value) / max * 100}%` }} />
              </div>
              <span className="tabular-nums">{formatQuantity(value)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-slate-500">No matching data.</p>}
    </section>
  );
}

export function PrintReport() {
  return (
    <div className="flex justify-end print:hidden">
      <Button type="button" variant="secondary" onClick={() => window.print()}>
        <Printer className="h-4 w-4" /> Print / Save PDF
      </Button>
    </div>
  );
}
