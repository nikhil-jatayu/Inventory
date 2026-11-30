"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page";
import { LinkedEntryForm } from "@/components/workflows/linked-entry-modal";
import { useAuth } from "@/lib/auth";
import { canWrite } from "@/lib/types";

export default function PurchaseRejectionsPage() {
  const { user } = useAuth();
  const writable = canWrite(user?.role, "purchase_rejections");
  const [notice, setNotice] = useState("");
  const [formKey, setFormKey] = useState(0);

  function handleSaved(message: string) {
    setNotice(message);
    setFormKey((value) => value + 1);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Purchase Rejections"
        description="Cancel all or part of outstanding purchase plans. This does not change stock."
      />
      {notice && (
        <Alert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {!writable ? (
        <Alert tone="error">
          Your role does not have permission to record purchase rejections.
        </Alert>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <LinkedEntryForm
            key={formKey}
            mode="purchase-rejection"
            onSaved={handleSaved}
          />
        </section>
      )}
    </div>
  );
}
