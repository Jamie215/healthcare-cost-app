import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { DoneScreen } from '@/components/done-screen';
import { leaveFlow, rememberTab } from '@/components/leave-flow';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn() },
  useIsFocused: () => true,
}));

beforeEach(() => {
  jest.mocked(router.dismissTo).mockClear();
  rememberTab('index');
});

describe('leaving a task', () => {
  it('returns to the tab the task was started from', () => {
    rememberTab('costs');
    leaveFlow();
    expect(router.dismissTo).toHaveBeenCalledWith('/costs');
  });

  it('ignores screens that are not tabs, and starts at Home', () => {
    leaveFlow();
    expect(router.dismissTo).toHaveBeenLastCalledWith('/');
    rememberTab('appointments');
    rememberTab('something-else');
    leaveFlow();
    expect(router.dismissTo).toHaveBeenLastCalledWith('/appointments');
  });

  it('"Done" on a saved screen goes back to that tab', async () => {
    rememberTab('appointments');
    await render(<DoneScreen title="Visit saved" message="Your visit has been added" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/appointments');
  });

  it("a form's close button goes back to that tab too", async () => {
    rememberTab('costs');
    await render(
      <Screen header={{ title: 'Record a healthcare visit', leading: 'close' }}>
        <Text>Form</Text>
      </Screen>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/costs');
  });
});
