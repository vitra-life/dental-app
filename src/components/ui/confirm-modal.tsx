import { useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from './modal';

interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

/** Mount only when an action is awaiting confirmation. */
export function ConfirmModal({ title, description, confirmLabel, onClose, onConfirm }: ConfirmModalProps) {
  const descriptionId = useId();
  const cancel = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const previousFocus = document.activeElement;
    cancel.current?.focus({ preventScroll: true });
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = cancel.current?.closest<HTMLElement>('[role="alertdialog"]');
    if (!dialog) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (event.key === 'Tab') {
        const buttons = dialog?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        if (!buttons?.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (document.activeElement !== (event.shiftKey ? first : last)) return;
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }

    dialog.addEventListener('keydown', onKeyDown);
    return () => dialog.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return createPortal(
    <Modal open onClose={onClose} title={title} size="sm" role="alertdialog" describedBy={descriptionId}>
      <div className="space-y-5">
        <p id={descriptionId} className="text-sm leading-6 text-surface-600">{description}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button ref={cancel} type="button" onClick={onClose} className="btn-secondary">انصراف</button>
          <button type="button" className="btn-danger" onClick={() => {
            onClose();
            void onConfirm();
          }}>{confirmLabel}</button>
        </div>
      </div>
    </Modal>,
    document.body,
  );
}
