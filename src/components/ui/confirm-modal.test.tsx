import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { ConfirmModal } from './confirm-modal';
import { Modal } from './modal';

it('keeps the parent modal locked and restores focus when a nested confirmation is canceled', () => {
  const onConfirm = vi.fn();

  function Example() {
    const [confirming, setConfirming] = useState(false);
    return (
      <Modal open onClose={() => {}} title="ویرایش الگو">
        <button type="button" onClick={() => setConfirming(true)}>حذف الگو</button>
        {confirming && (
          <ConfirmModal title="حذف الگو" description="الگو حذف شود؟" confirmLabel="حذف"
            onClose={() => setConfirming(false)} onConfirm={onConfirm} />
        )}
      </Modal>
    );
  }

  const previousOverflow = document.body.style.overflow;
  const { unmount } = render(<Example />);
  const trigger = screen.getByRole('button', { name: 'حذف الگو' });
  trigger.focus();
  fireEvent.click(trigger);
  const confirmation = within(screen.getByRole('alertdialog'));
  const confirm = confirmation.getByRole('button', { name: 'حذف' });
  confirm.focus();
  fireEvent.keyDown(confirm, { key: 'Tab' });
  expect(document.activeElement).toBe(confirmation.getByRole('button', { name: 'بستن' }));

  fireEvent.click(confirmation.getByRole('button', { name: 'انصراف' }));
  expect(onConfirm).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', { name: 'ویرایش الگو' })).toBeTruthy();
  expect(document.activeElement).toBe(trigger);
  expect(document.body.style.overflow).toBe('hidden');
  unmount();
  expect(document.body.style.overflow).toBe(previousOverflow);
});
