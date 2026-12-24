// All dates here are YYYY-MM-DD strings, which also compare correctly as strings.
const pragueDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" });
const mediumDate = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const weekdayDate = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

export const getToday = () => pragueDate.format(new Date());

export function isDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  // The second check rejects dates like 2026-02-31, which roll over to March
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function addDays(date: string, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export const getMonday = (date: string) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));

export function getSchoolYear(today: string) {
  const year = Number(today.slice(0, 4)) - (today.slice(5) < "09-01" ? 1 : 0);
  return { start: `${year}-09-01`, end: `${year + 1}-08-31` };
}

export const formatDateRange = (start: string, end: string) => mediumDate.formatRange(new Date(start), new Date(end));

// Like "Mon 30 Nov"
export const formatDay = (date: string) => weekdayDate.format(new Date(date)).replace(",", "");
