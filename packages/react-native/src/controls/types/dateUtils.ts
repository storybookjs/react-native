const pad = (value: number) => `${value}`.padStart(2, '0');

/** Turns a date arg (a Date, timestamp or date string) into a Date, using now when it's invalid. */
export function toValidDate(value: unknown): Date {
  const date = new Date(value as any);
  return isNaN(date.valueOf()) ? new Date() : date;
}

/** `YYYY-MM-DD` in local time. */
export function formatDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `HH:mm` in local time. */
export function formatTimeInput(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `DD-MM-YYYY`, the label the native picker buttons show. */
export function formatDateLabel(date: Date): string {
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
}

/** `YYYY-MM-DDTHH:mm`, the value of an `<input type="datetime-local">`. */
export function formatDateTimeLocal(date: Date): string {
  return `${formatDateInput(date)}T${formatTimeInput(date)}`;
}
