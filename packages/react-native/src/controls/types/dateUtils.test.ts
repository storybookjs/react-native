import {
  formatDateInput,
  formatDateLabel,
  formatDateTimeLocal,
  formatTimeInput,
  toValidDate,
} from './dateUtils';

const base = new Date(2024, 0, 5, 9, 7);

test('formats dates and times in local time', () => {
  expect(formatDateInput(base)).toBe('2024-01-05');
  expect(formatTimeInput(base)).toBe('09:07');
  expect(formatDateLabel(base)).toBe('05-01-2024');
  expect(formatDateTimeLocal(base)).toBe('2024-01-05T09:07');
});

test('toValidDate falls back to now for invalid values', () => {
  expect(toValidDate(base.valueOf())).toEqual(base);
  expect(toValidDate('not a date').valueOf()).not.toBeNaN();
});
