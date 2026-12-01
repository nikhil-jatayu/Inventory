"use client";

import { useState } from "react";
import { SalesScheduleChart } from "@/components/dashboard/dashboard-charts";
import { Alert } from "@/components/ui/alert";
import { Field, Select } from "@/components/ui/field";
import { PageHeader, TableShell } from "@/components/ui/page";
import { PrintReport } from "@/components/workflows/report-chart";
import { qs } from "@/lib/api";
import { useApiQuery } from "@/lib/hooks";
import type { DashboardSummary } from "@/lib/types";
import { formatQuantity } from "@/lib/utils";

export default function SalesVsSchedulePage() {
  const [fy, setFy] = useState("");
  const [family, setFamily] = useState("");
  const families = useApiQuery<{ families: string[] }>("/items/families");
  const comparison = useApiQuery<DashboardSummary>(`/dashboard${qs({ fy, family })}`);
  const report = comparison.data;

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader title="Sale vs DS" description="Compare monthly net sales with the dispatch schedule." />
      {(comparison.error || families.error) && <Alert tone="error">{comparison.error || families.error}</Alert>}
      <div className="grid gap-3 print:hidden sm:grid-cols-2">
        <Field label="Financial year" htmlFor="sales-schedule-fy">
          <Select id="sales-schedule-fy" value={fy} onChange={event => setFy(event.target.value)}>
            <option value="">Current financial year</option>
            {report?.fy_options.map(year => <option key={year} value={year}>{year}</option>)}
          </Select>
        </Field>
        <Field label="Item family" htmlFor="sales-schedule-family">
          <Select id="sales-schedule-family" value={family} onChange={event => setFamily(event.target.value)}>
            <option value="">All families</option>
            {families.data?.families.map(name => <option key={name} value={name}>{name}</option>)}
          </Select>
        </Field>
      </div>
      {comparison.loading ? <p role="status" className="text-sm text-slate-500">Loading comparison…</p> : report && !comparison.error && (
        <>
          <SalesScheduleChart report={report} />
          <TableShell>
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th scope="col" className="p-3 text-left">Month</th>
                  <th scope="col" className="p-3 text-right">Planned</th>
                  <th scope="col" className="p-3 text-right">Net sales</th>
                  <th scope="col" className="p-3 text-right">Rejections</th>
                </tr>
              </thead>
              <tbody>
                {report.months.map(month => (
                  <tr key={month.label} className="border-t border-slate-100">
                    <th scope="row" className="p-3 text-left font-medium">{month.label}</th>
                    <td className="p-3 text-right tabular-nums">{formatQuantity(month.planned)}</td>
                    <td className="p-3 text-right tabular-nums">{formatQuantity(month.sales)}</td>
                    <td className="p-3 text-right tabular-nums">{formatQuantity(month.rejected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
          <PrintReport />
        </>
      )}
    </div>
  );
}
