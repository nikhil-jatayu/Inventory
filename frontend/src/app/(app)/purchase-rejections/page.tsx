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

  function resetForm() {
    setFormKey(key => key + 1);
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Add Purchase Rejection" />
      {notice && <Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert>}
      {writable ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <LinkedEntryForm
            key={formKey}
            mode="purchase-rejection"
            submitLabel="Add Purchase Rejection"
            onClose={resetForm}
            onSaved={message => {
              resetForm();
              setNotice(message);
            }}
          />
        </section>
      ) : (
        <Alert tone="error">Your role does not have permission to record purchase rejections.</Alert>
      )}
    </div>
  );
}
