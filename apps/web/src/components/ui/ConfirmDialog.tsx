import { Dialog, DialogButton } from './Dialog';
import type { ConfirmDialogProps } from './types';

// "Are you sure?" instead of window.confirm: a question, a line about what
// happens, Cancel (focused first, so Enter does nothing harmful) and the
// action. Picking either closes it.
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="mt-2 text-center text-sm text-muted">{text}</p>
      <div className="mt-6 flex gap-3">
        <DialogButton onClick={onClose} autoFocus>
          Cancel
        </DialogButton>
        <DialogButton
          variant="primary"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirmLabel}
        </DialogButton>
      </div>
    </Dialog>
  );
}
