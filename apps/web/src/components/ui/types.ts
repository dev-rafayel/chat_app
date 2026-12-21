// Types used only by the ui components

export type ContextMenuProps = {
  x: number; // where it was opened (px from the window's left / top)
  y: number;
  label: string; // read by screen readers ("Message actions")
  onClose: () => void;
  children: React.ReactNode; // ContextMenuItem / ContextMenuSeparator / anything
};

export type ContextMenuItemProps = {
  icon: React.ReactNode;
  label: string;
  onSelect: () => void; // runs after the menu has closed
  danger?: boolean; // red (Delete)
};

export type DialogProps = {
  title: string; // the heading; also the dialog's name for screen readers
  onClose: () => void; // Escape, a click on the backdrop
  children: React.ReactNode;
};

export type DialogButtonProps = {
  onClick: () => void;
  children: React.ReactNode;
  // primary: filled green (the action); secondary: outlined (Cancel)
  variant?: 'primary' | 'secondary';
  autoFocus?: boolean; // focused when the dialog opens
};

export type ConfirmDialogProps = {
  title: string; // the question: "Block Alex?"
  text: string; // what will happen
  confirmLabel: string; // the green button: "Block"
  onConfirm: () => void;
  onClose: () => void; // Cancel, Escape, the backdrop
};

export type ErrorNoticeProps = {
  text: string;
  onDismiss: () => void; // its ✕
};

export type LoadErrorProps = {
  title: string; // "Couldn't load messages"
  onRetry: () => void; // Try again
  compact?: boolean; // in a list or a panel (smaller, not filling the area)
};
