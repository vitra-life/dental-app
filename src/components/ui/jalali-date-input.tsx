import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays } from 'lucide-react';
import { Calendar, DateObject } from 'react-multi-date-picker';
import persian from 'react-date-object/calendars/persian';
import persianFa from 'react-date-object/locales/persian_fa';
import { formatDateNumeric, parseJalaliDate, todayISO } from '@/lib/date';
import { toLatinDigits } from '@/lib/format';

const dayMs = 86_400_000;
const jalaliEpoch = Date.parse('0622-03-22'); // 0001/01/01 in the Persian calendar.

function formatTypedDate(input: string, previous: string, caret: number) {
  const raw = toLatinDigits(input);
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  // Keep explicit separators so a pasted date can have a one-digit month or day.
  let date = /^\d{4}[./-]\d{0,2}(?:[./-]\d{0,2})?$/.test(raw)
    ? raw.replace(/[.-]/g, '/')
    : [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('/');

  const atEnd = caret === input.length;
  const addedDigit = digits.length > toLatinDigits(previous).replace(/\D/g, '').length;
  if (atEnd && addedDigit && /^\d{4}(?:\/\d{2})?$/.test(date)) date += '/';

  let digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, '').length;
  let position = 0;
  while (digitsBeforeCaret > 0 && position < date.length) {
    if (date[position] !== '/') digitsBeforeCaret--;
    position++;
  }
  if (date[position] === '/' && (atEnd || /[./-]/.test(raw.charAt(caret - 1)))) position++;

  return {
    text: date.replace(/\d/g, digit => persianFa.digits[Number(digit)]),
    position,
  };
}

function jalaliYearStart(year: number) {
  return Date.parse(parseJalaliDate(`${String(year).padStart(4, '0')}/01/01`) ?? '');
}

// The package and the existing app disagree on a few leap years. Keep the
// existing conversion for both the calendar grid and manually entered dates.
const clinicCalendar = {
  ...persian,
  isLeap(year) {
    const yearLength = (jalaliYearStart(year + 1) - jalaliYearStart(year)) / dayMs;
    return Number.isFinite(yearLength) ? yearLength === 366 : persian.isLeap(year);
  },
  getAllDays(date) {
    const start = jalaliYearStart(date.year);
    return Number.isFinite(start)
      ? (start - jalaliEpoch) / dayMs + this.getDayOfYear(date)
      : persian.getAllDays(date);
  },
} satisfies typeof persian;

interface JalaliDateInputProps {
  /** The selected date as `YYYY-MM-DD`, or `''` for none. */
  value: string;
  /** Called with `YYYY-MM-DD`, or `''` when the date is cleared. */
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Offers a "clear" action. Turn off where a date is required. */
  clearable?: boolean;
  /**
   * `field` is a full form input the user can also type into.
   * `inline` is a small text button for use inside a row of text.
   */
  variant?: 'field' | 'inline';
  /** Classes for the `inline` trigger. */
  className?: string;
}

/**
 * A date input that shows and edits Jalali (Persian calendar) dates while
 * reading and writing Gregorian `YYYY-MM-DD` values.
 */
export function JalaliDateInput({ value, onChange, disabled = false, clearable = true, variant = 'field', className = '' }: JalaliDateInputProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value ? formatDateNumeric(value) : '');
  const selectedDate = useMemo(() => value
    ? new DateObject({ date: value, format: 'YYYY-MM-DD' }).convert(clinicCalendar, persianFa)
    : undefined, [value]);
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  useEffect(() => {
    setText(value ? formatDateNumeric(value) : '');
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!rootRef.current?.contains(target) && !popoverRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const popover = popoverRef.current;
    if (!open || !root || !popover) return;

    const viewport = window.visualViewport;
    const direction = getComputedStyle(root).direction === 'ltr' ? 'ltr' : 'rtl';
    popover.dir = direction;

    function positionCalendar() {
      if (!root || !popover) return;
      const gap = 8;
      const anchor = root.getBoundingClientRect();
      const topEdge = (viewport?.offsetTop ?? 0) + gap;
      const leftEdge = (viewport?.offsetLeft ?? 0) + gap;
      const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight) - 2 * gap;
      const rightEdge = leftEdge + (viewport?.width ?? window.innerWidth) - 2 * gap;
      popover.style.maxWidth = `${rightEdge - leftEdge}px`;

      const height = popover.scrollHeight + popover.offsetHeight - popover.clientHeight;
      const below = bottomEdge - anchor.bottom - gap;
      const above = anchor.top - topEdge - gap;
      const openAbove = height > below && above > below;
      const maxHeight = Math.max(0, openAbove ? above : below);
      const left = direction === 'rtl' ? anchor.right - popover.offsetWidth : anchor.left;

      popover.style.maxHeight = `${maxHeight}px`;
      popover.style.left = `${Math.max(leftEdge, Math.min(left, rightEdge - popover.offsetWidth))}px`;
      popover.style.top = `${openAbove ? anchor.top - gap - Math.min(height, maxHeight) : anchor.bottom + gap}px`;
    }

    positionCalendar();
    popover.focus({ preventScroll: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(positionCalendar);
    observer?.observe(popover);
    observer?.observe(root);
    window.addEventListener('scroll', positionCalendar, true);
    window.addEventListener('resize', positionCalendar);
    viewport?.addEventListener('scroll', positionCalendar);
    viewport?.addEventListener('resize', positionCalendar);
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', positionCalendar, true);
      window.removeEventListener('resize', positionCalendar);
      viewport?.removeEventListener('scroll', positionCalendar);
      viewport?.removeEventListener('resize', positionCalendar);
    };
  }, [open]);

  function commitText() {
    if (!text.trim() && clearable) {
      if (value) onChange('');
      return;
    }
    const parsed = parseJalaliDate(text);
    const displayedDate = parsed ?? value;
    setText(displayedDate ? formatDateNumeric(displayedDate) : '');
    if (parsed && parsed !== value) onChange(parsed);
  }

  function pick(isoDate: string) {
    onChange(isoDate);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }

  return (
    <div ref={rootRef} className={variant === 'field' ? 'relative' : 'relative inline-block'}>
      {variant === 'field' ? (
        <>
          <input
            type="text"
            inputMode="numeric"
            dir="ltr"
            className="input-field pl-10 text-right"
            value={text}
            disabled={disabled}
            placeholder="۱۴۰۵/۰۱/۰۱"
            onChange={({ currentTarget: input }) => {
              const next = formatTypedDate(input.value, text, input.selectionStart ?? input.value.length);
              // Preserve the insertion point when normalization changes the field's length.
              if (input.value !== next.text) {
                input.value = next.text;
                input.setSelectionRange(next.position, next.position);
              }
              setText(next.text);
            }}
            onBlur={commitText}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitText();
            }}
          />
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled}
            onClick={() => setOpen(!open)}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? popoverId : undefined}
            className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-surface-400 hover:bg-surface-100 hover:text-primary-600 transition-colors"
            title="انتخاب از تقویم"
          >
            <CalendarDays size={16} />
          </button>
        </>
      ) : (
        <button ref={triggerRef} type="button" disabled={disabled} onClick={() => setOpen(!open)}
          aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? popoverId : undefined} className={className}>
          {value ? formatDateNumeric(value) : 'انتخاب تاریخ'}
        </button>
      )}

      {open && createPortal(
        <div ref={popoverRef} id={popoverId} role="dialog" aria-label="تقویم" tabIndex={-1}
          className="fixed z-60 w-72 card shadow-elevated p-3 overflow-y-auto outline-hidden animate-scale-in"
          onKeyDownCapture={(event) => {
            const target = event.target;
            if (!(target instanceof HTMLElement)) return;
            const dayOrOption = target.matches('.rmdp-day[tabindex]');
            const headerControl = target.matches('.rmdp-header-values span[tabindex]');
            if (event.key === 'Enter' && (dayOrOption || headerControl)) {
              event.preventDefault();
              event.stopPropagation();
              target.click();
            } else if (event.key === 'Tab' && dayOrOption) {
              // Let Tab leave the grid; the library handles arrows and Space.
              event.stopPropagation();
            }
          }}>
          <Calendar
            calendar={clinicCalendar}
            locale={persianFa}
            value={selectedDate}
            monthYearSeparator=" "
            className="clinic-calendar"
            shadow={false}
            onChange={(date) => {
              const isoDate = date && parseJalaliDate(date.format('YYYY/MM/DD'));
              if (isoDate) pick(isoDate);
            }}
          />

          <div className="flex items-center justify-between mt-3 pt-2 border-t border-surface-100">
            <button type="button" onClick={() => pick(todayISO())} className="text-xs font-medium text-primary-600 hover:text-primary-700">
              امروز
            </button>
            {clearable && value && (
              <button type="button" onClick={() => pick('')} className="text-xs text-surface-400 hover:text-error-500">
                پاک کردن
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
