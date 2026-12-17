import { costsByMonth, type CostEntry } from '@/domain/costs';

// Fictional entries.
const entry = (id: string, date: string, cents: number, unknownCount = 0): CostEntry => ({
  id,
  kind: 'pharmacy',
  title: 'Pharmacy',
  date,
  cents,
  unknownCount,
});

describe('costs by month', () => {
  it('groups entries by month, newest month and newest entry first, with totals', () => {
    const months = costsByMonth([
      entry('a', '2026-11-03', 500),
      entry('b', '2026-12-01', 1250, 1),
      entry('c', '2026-12-15', 1000),
      entry('d', '2025-12-31', 200),
    ]);
    expect(
      months.map((m) => [m.label, m.cents, m.unknownCount, m.entries.map((e) => e.id)]),
    ).toEqual([
      ['December 2026', 2250, 1, ['c', 'b']],
      ['November 2026', 500, 0, ['a']],
      ['December 2025', 200, 0, ['d']],
    ]);
    expect(months[0]!.month).toBe('2026-12');
  });

  it('gives no months when there are no entries', () => {
    expect(costsByMonth([])).toEqual([]);
  });
});
