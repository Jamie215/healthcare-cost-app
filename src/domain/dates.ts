// Dates as participants see them. Visits store dates as YYYY-MM-DD text in local time
// (see localToday in ./visit), so build Date objects from the parts, not with new Date(text),
// which would read the text as midnight UTC: the evening before, in Canada.

const longDate = new Intl.DateTimeFormat('en-CA', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
const monthName = new Intl.DateTimeFormat('en-CA', { month: 'long' });

/** "2026-11-20" → "November 20, 2026". */
export function formatLongDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return longDate.format(new Date(year!, month! - 1, day!));
}

/** The current month as "December 1 - December 31", as on the prototype's Home. */
export function monthRangeLabel(now = new Date()): string {
  const name = monthName.format(now);
  // Day 0 of next month is the last day of this one.
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return `${name} 1 - ${name} ${lastDay}`;
}

/** "Good morning" until noon, "Good afternoon" until 6 pm, then "Good evening". */
export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}
