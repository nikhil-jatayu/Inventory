"use client";

import { Modal } from "@/components/ui/modal";
import { ItemEntry } from "@/components/workflows/item-entry";

export function DispatchModal({ open, onClose, onSaved }: {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  return open ? (
    <Modal open onClose={onClose} size="xl" title="Add Sale"
      description="One invoice covers all entered quantities. Each sale reduces stock.">
      <ItemEntry mode="sale" onClose={onClose} onSaved={onSaved} />
    </Modal>
  ) : null;
}
