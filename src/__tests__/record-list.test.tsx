import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createMockEmpowerClient, EmpowerProvider } from '@/api/empower';
import { useVisits, VisitsProvider } from '@/api/visits';
import type { NewVisit, Visit } from '@/domain/visit';

// Fictional visits.
const visit = (date: string): NewVisit => ({
  category: 'pharmacy',
  visitType: 'Pharmacy',
  date,
  expenses: [],
});

describe('saving a visit', () => {
  it('adds it to the list in date order, without downloading the list again', async () => {
    const earlier: Visit = { ...visit('2026-11-20'), id: 'visit-1', createdAt: '' };
    const client = createMockEmpowerClient({ visits: [earlier] });
    const listVisits = jest.spyOn(client, 'listVisits');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <EmpowerProvider client={client}>
        <VisitsProvider>{children}</VisitsProvider>
      </EmpowerProvider>
    );
    const { result } = await renderHook(() => useVisits(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    // Saved after the earlier one, but dated before it.
    await act(() => result.current.addVisit(visit('2026-11-02')));
    await act(() => result.current.addVisit(visit('2026-12-01')));

    expect(result.current.visits.map((v) => v.date)).toEqual([
      '2026-12-01',
      '2026-11-20',
      '2026-11-02',
    ]);
    expect(listVisits).toHaveBeenCalledTimes(1);
  });
});
