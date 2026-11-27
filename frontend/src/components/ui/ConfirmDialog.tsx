import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { AlertTriangle } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => (o ? undefined : onCancel())}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[120] bg-foreground/40 backdrop-blur-md" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[120] grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-white p-6 shadow-[0_40px_90px_-30px_rgba(38,27,20,0.5)] duration-200 dark:bg-card">
          <div className="flex items-start gap-4">
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                destructive
                  ? "bg-red-50 text-red-600 dark:bg-red-950/40"
                  : "bg-cream text-walnut dark:bg-muted dark:text-foreground"
              }`}
            >
              <AlertTriangle size={18} strokeWidth={1.7} />
            </span>

            <div className="min-w-0">
              <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
              <AlertDialog.Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {description}
              </AlertDialog.Description>
            </div>
          </div>

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Cancel className="cursor-pointer rounded-xl border border-border px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-walnut/40 hover:text-walnut">
              {cancelLabel}
            </AlertDialog.Cancel>
            <AlertDialog.Action
              onClick={onConfirm}
              className={`cursor-pointer rounded-xl px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-opacity hover:opacity-90 ${
                destructive ? "bg-red-600 text-white" : "bg-walnut text-cream"
              }`}
            >
              {confirmLabel}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
