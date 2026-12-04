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

/*
 * Typed dates. Participants type and see dates as MM/DD/YYYY, as on the prototype's forms;
 * records keep YYYY-MM-DD (see ./visit), which sorts and compares as plain text.
 */

/**
 * Formats what is typed into a date box: keeps the digits (at most 8) and adds the slashes, so
 * a number keypad, which has no "/" key, is enough. "1103" → "11/03", "11032026" →
 * "11/03/2026". A slash is only added after the next digit, so deleting one works naturally.
 */
export function formatDateTyping(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean);
  return parts.join('/');
}

/** "11/03/2026" → "2026-11-03". Anything else, such as "11/3/2026", gives null. */
export function typedToIso(typed: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(typed.trim());
  return m ? `${m[3]}-${m[1]}-${m[2]}` : null;
}

/** "2026-11-03" → "11/03/2026". */
export function isoToTyped(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${month}/${day}/${year}`;
}
