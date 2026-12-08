import { render, screen } from '@testing-library/react-native';

import { createMockEmpowerClient, EmpowerProvider } from '@/api/empower';
import { VisitsProvider } from '@/api/visits';
import { VisitForm } from '@/components/visit-form';

// A different study: every event-of-interest question should follow the setting.
jest.mock('@/config/study', () => ({
  STUDY: { eventOfInterest: 'hip replacement', eventShort: 'hip' },
}));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  useIsFocused: () => true,
}));

describe('study settings', () => {
  it('words the event-of-interest question from the setting', async () => {
    await render(
      <EmpowerProvider client={createMockEmpowerClient()}>
        <VisitsProvider>
          <VisitForm category="primary" visitType="Family Doctor" />
        </VisitsProvider>
      </EmpowerProvider>,
    );
    expect(
      screen.getByRole('checkbox', { name: 'Visit was related to hip replacement' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/knee/)).not.toBeOnTheScreen();
  });
});
