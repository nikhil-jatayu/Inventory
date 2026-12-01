import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-11 w-11 shrink-0 text-slate-500 hover:bg-rose-50 hover:text-rose-700 focus-visible:text-rose-700"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Trash2 aria-hidden="true" className="h-4 w-4" />
    </Button>
  );
}
