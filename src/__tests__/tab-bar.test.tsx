import { fireEvent, render, screen } from '@testing-library/react-native';
import type { BottomTabBarProps } from 'expo-router/tabs';

import { TabBar } from '@/components/tab-bar';

/** Just enough of what the tab navigator passes to its tab bar. */
function props(selected: number, defaultPrevented = false) {
  const routes = ['index', 'costs', 'appointments', 'account'].map((name) => ({
    key: `${name}-key`,
    name,
  }));
  const titles: Record<string, string> = {
    index: 'Home',
    costs: 'Costs',
    appointments: 'Appointments',
    account: 'Account',
  };
  const descriptors = Object.fromEntries(
    routes.map((r) => [r.key, { options: { title: titles[r.name] } }]),
  );
  const emit = jest.fn(() => ({ defaultPrevented }));
  const navigateToTab = jest.fn();
  return {
    emit,
    navigateToTab,
    tabBarProps: {
      state: { index: selected, routes },
      descriptors,
      emitter: { emit },
      navigateToTab,
      insets: { top: 0, bottom: 34, left: 0, right: 0 },
    } as unknown as BottomTabBarProps,
  };
}

describe('TabBar', () => {
  it('marks the current tab as selected', async () => {
    await render(<TabBar {...props(1).tabBarProps} />);
    expect(screen.getByRole('tab', { name: 'Costs' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Home' })).not.toBeSelected();
  });

  it('has four tabs, Appointments among them', async () => {
    await render(<TabBar {...props(2).tabBarProps} />);
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByRole('tab', { name: 'Appointments' })).toBeSelected();
  });

  it('switches tabs when another tab is pressed', async () => {
    const p = props(0);
    await render(<TabBar {...p.tabBarProps} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Account' }));
    expect(p.emit).toHaveBeenCalledWith(expect.objectContaining({ type: 'tabPress' }));
    expect(p.navigateToTab).toHaveBeenCalledWith('account-key');
  });

  it('stays put when the current tab is pressed, or a screen cancels the press', async () => {
    const same = props(0);
    await render(<TabBar {...same.tabBarProps} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(same.navigateToTab).not.toHaveBeenCalled();

    const cancelled = props(0, true);
    await render(<TabBar {...cancelled.tabBarProps} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Costs' }));
    expect(cancelled.navigateToTab).not.toHaveBeenCalled();
  });
});
