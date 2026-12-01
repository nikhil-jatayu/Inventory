import { RejectionRegister } from "@/components/workflows/rejection-register";

export default function PurchaseRejectionHistoryPage() {
  return <RejectionRegister kind="purchase" readOnly />;
}
