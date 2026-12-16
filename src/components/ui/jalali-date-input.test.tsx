import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { JalaliDateInput } from './jalali-date-input';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('opens above a clipped field when needed and keeps the portal interactive', () => {
  vi.stubGlobal('innerHeight', 400);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(280);
  const onChange = vi.fn();
  render(
    <div data-testid="modal-scroll-area" style={{ overflow: 'auto' }}>
      <JalaliDateInput value="" onChange={onChange} />
    </div>,
  );
  const trigger = screen.getByRole('button', { name: 'انتخاب از تقویم' });
  const anchor = vi.spyOn(trigger.parentElement!, 'getBoundingClientRect');
  anchor.mockReturnValue(new DOMRect(30, 330, 230, 40));

  fireEvent.click(trigger);
  const calendar = screen.getByRole('dialog', { name: 'تقویم' });
  expect(calendar.parentElement).toBe(document.body);
  expect(screen.getByTestId('modal-scroll-area').contains(calendar)).toBe(false);
  expect(calendar.style.top).toBe('42px');

  anchor.mockReturnValue(new DOMRect(30, 25, 230, 40));
  fireEvent.scroll(screen.getByTestId('modal-scroll-area'));
  expect(calendar.style.top).toBe('73px');

  const today = within(calendar).getByRole('button', { name: 'امروز' });
  fireEvent.mouseDown(today);
  fireEvent.click(today);
  expect(onChange).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it('allows jumping to a year and month without changing the saved date until a day is picked', () => {
  const onChange = vi.fn();
  render(<JalaliDateInput value="1963-03-21" onChange={onChange} />);
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('۱۳۴۲/۰۱/۰۱');
  fireEvent.click(screen.getByRole('button', { name: 'انتخاب از تقویم' }));
  const calendar = within(screen.getByRole('dialog', { name: 'تقویم' }));
  expect(calendar.getByLabelText(/فروردین ۰۱ of ۱۳۴۲/).classList.contains('rmdp-selected')).toBe(true);

  const header = { selector: '.rmdp-header-values span' };
  fireEvent.keyDown(calendar.getByText('۱۳۴۲', header), { key: 'Enter' });
  fireEvent.click(calendar.getByLabelText('Select year 1343'));
  fireEvent.click(calendar.getByText('فروردین', header));
  fireEvent.click(calendar.getByText('اردیبهشت', { selector: '.rmdp-month-picker span' }));
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.keyDown(calendar.getByLabelText(/اردیبهشت ۰۱ of ۱۳۴۳/), { key: 'Enter' });
  expect(onChange).toHaveBeenCalledWith('1964-04-21');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('adds date separators while typing and displays mixed numbers as Persian digits', () => {
  const onChange = vi.fn();
  render(<JalaliDateInput value="" onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>('textbox');

  fireEvent.change(input, { target: { value: '14۰5' } });
  expect(input.value).toBe('۱۴۰۵/');
  fireEvent.change(input, { target: { value: '۱۴۰۵/٠7' } });
  expect(input.value).toBe('۱۴۰۵/۰۷/');
  fireEvent.change(input, { target: { value: '۱۴۰۵/۰۷/09' } });
  expect(input.value).toBe('۱۴۰۵/۰۷/۰۹');
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.blur(input);
  expect(onChange).toHaveBeenCalledWith('2026-10-01');
});

it('preserves the caret on edits and accepts pasted dates with single-digit parts', () => {
  const onChange = vi.fn();
  render(<JalaliDateInput value="2026-10-01" onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>('textbox');

  fireEvent.change(input, { target: { value: '۱۴۰۵/08/۰۹', selectionStart: 7, selectionEnd: 7 } });
  expect(input.value).toBe('۱۴۰۵/۰۸/۰۹');
  expect(input.selectionStart).toBe(7);

  fireEvent.change(input, { target: { value: '1405-7-٩' } });
  expect(input.value).toBe('۱۴۰۵/۷/۹');
  fireEvent.blur(input);
  expect(input.value).toBe('۱۴۰۵/۰۷/۰۹');
  expect(onChange).not.toHaveBeenCalled();
});
