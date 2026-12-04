import { formatLongDate, greeting, monthRangeLabel } from '@/domain/dates';

describe('dates for display', () => {
  it('writes a visit date in words, on the same day', () => {
    // Read as local time: in Toronto, reading it as UTC would give November 19.
    expect(formatLongDate('2026-11-20')).toBe('November 20, 2026');
  });

  it('labels the whole current month', () => {
    expect(monthRangeLabel(new Date(2026, 11, 4))).toBe('December 1 - December 31');
    expect(monthRangeLabel(new Date(2028, 1, 10))).toBe('February 1 - February 29');
    expect(monthRangeLabel(new Date(2027, 1, 10))).toBe('February 1 - February 28');
  });

  it('greets by time of day', () => {
    const at = (hour: number, minute = 0) => greeting(new Date(2026, 11, 4, hour, minute));
    expect(at(0)).toBe('Good morning');
    expect(at(11, 59)).toBe('Good morning');
    expect(at(12)).toBe('Good afternoon');
    expect(at(17, 59)).toBe('Good afternoon');
    expect(at(18)).toBe('Good evening');
  });
});
