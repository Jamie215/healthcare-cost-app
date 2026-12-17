import { Tabs } from 'expo-router/tabs';

import { rememberTab } from '@/components/leave-flow';
import { TabBar } from '@/components/tab-bar';
import { colors } from '@/theme/tokens';

/** Home, Costs, Appointments and Account, with the prototype's bottom tab bar. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.page } }}
      // Closing a task later returns to the tab it was started from.
      screenListeners={({ route }) => ({ focus: () => rememberTab(route.name) })}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="costs" options={{ title: 'Costs' }} />
      <Tabs.Screen name="appointments" options={{ title: 'Appointments' }} />
      <Tabs.Screen name="account" options={{ title: 'Account' }} />
    </Tabs>
  );
}
