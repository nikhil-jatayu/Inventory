"use client";

import { useState } from "react";
import { MapPin, Plus, Power, Search } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { DeleteButton } from "@/components/ui/delete-button";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader, TableShell } from "@/components/ui/page";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApiQuery } from "@/lib/hooks";
import { canWrite, type Unit } from "@/lib/types";

export default function UnitsPage() {
  const { user } = useAuth();
  const writable = canWrite(user?.role, "units");
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const query = useApiQuery<Unit[]>("/units?include_inactive=true", refresh);
  const searchTerm = search.trim().toLowerCase();
  const units = (query.data ?? []).filter(unit => unit.name.toLowerCase().includes(searchTerm));

  async function createUnit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (!name.trim()) return setFormError("Enter a unit/location name.");
    setSaving(true);
    try {
      const created = await api<Unit>("/units", { method: "POST", body: { name: name.trim() } });
      setOpen(false);
      setNotice(`${created.name} added to the unit list.`);
      setRefresh((value) => value + 1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to add the unit.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteUnit(unit: Unit) {
    if (!window.confirm(`Permanently delete ${unit.name}?`)) return;
    setError(null);
    try {
      await api(`/units/${unit.id}`, { method: "DELETE" });
      setNotice(`${unit.name} deleted.`);
      setRefresh(value => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete the location.");
    }
  }

  async function reactivateUnit(unit: Unit) {
    setError(null);
    try {
      await api(`/units/${unit.id}`, { method: "PATCH", body: { is_active: true } });
      setNotice(`${unit.name} reactivated.`);
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update the unit.");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Units / Locations" description="Manage dispatch destinations used by dispatch plans, actual dispatches and rejection forms."
        actions={writable && <Button onClick={() => {
          setName("");
          setFormError("");
          setOpen(true);
        }}><Plus className="h-4 w-4" /> Add Location</Button>}
      />
      {notice && <Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {query.error && <Alert tone="error">{query.error}</Alert>}
      {writable && open && (
        <Modal open title="Add Location" onClose={() => { if (!saving) setOpen(false); }}
          footer={<div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" form="add-location" loading={saving}>Add Location</Button>
          </div>}>
          <form id="add-location" onSubmit={createUnit} className="space-y-3">
            {formError && <Alert tone="error">{formError}</Alert>}
            <Field label="Location name" htmlFor="unit-name" required>
              <Input id="unit-name" value={name} onChange={event => setName(event.target.value)}
                placeholder="e.g. Unit-5" maxLength={80} disabled={saving} required />
            </Field>
          </form>
        </Modal>
      )}
      <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by location"
            className="pl-9"
            aria-label="Search locations"
          />
        </div>
      </section>
      <TableShell>
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50/70"><tr><th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Location</th><th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Status</th><th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {units.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500">
              {query.loading ? "Loading locations…" : searchTerm ? "No locations match your search." : "No locations found."}
            </td></tr>}
            {units.map((unit) => <tr key={unit.id}><td className="px-4 py-3"><div className="flex items-center gap-2 font-medium text-slate-800"><MapPin className="h-4 w-4 text-slate-400" />{unit.name}</div></td><td className="px-4 py-3"><Badge tone={unit.is_active ? "emerald" : "slate"}>{unit.is_active ? "Active" : "Inactive"}</Badge></td><td className="px-4 py-3 text-right">{writable && <div className="flex justify-end gap-1">
              {!unit.is_active && <Button variant="ghost" size="sm" onClick={() => reactivateUnit(unit)}><Power className="h-3.5 w-3.5" /> Reactivate</Button>}
              <DeleteButton label={`Delete location ${unit.name}`} onClick={() => deleteUnit(unit)} />
            </div>}</td></tr>)}
          </tbody>
        </table>
      </TableShell>
      <p className="text-xs text-slate-500">Only locations without linked records can be deleted.</p>
    </div>
  );
}
