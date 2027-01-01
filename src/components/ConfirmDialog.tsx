import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

interface ConfirmDialogProps {
  title: string;
  children: ComponentChildren;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel = '確定',
  cancelLabel = '取消',
  danger = false,
  busy = false,
  error = null,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      class="modal"
      role="alertdialog"
      aria-labelledby="confirm-dialog-title"
      onClose={onCancel}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onCancel();
      }}
    >
      <div class="modal-card">
        <h2 id="confirm-dialog-title" class="modal-title">
          {title}
        </h2>
        <div class="modal-body">{children}</div>
        {error ? (
          <p class="inline-alert" role="alert">
            {error}
          </p>
        ) : null}
        <div class="modal-actions">
          <button type="button" class="button" onClick={onCancel} disabled={busy} autoFocus>
            {cancelLabel}
          </button>
          <button
            type="button"
            class={`button${danger ? ' button-danger' : ' button-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? '處理中…' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
