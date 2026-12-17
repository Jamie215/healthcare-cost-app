import { router } from 'expo-router';

/*
 * Closing a task (a form's ✕, or "Done" on a saved screen) returns to the tab the participant
 * started from: Home, Costs, Appointments or Account. The tab layout tells us which tab was
 * shown last. Expo Router's dismissAll() isn't enough, because the medication and
 * questionnaire screens sit in their own stacks: it would stop at their first screen.
 */

const TAB_PATHS = {
  index: '/',
  costs: '/costs',
  appointments: '/appointments',
  account: '/account',
} as const;

type TabName = keyof typeof TAB_PATHS;

let lastTab: TabName = 'index';

/** Called by the tab layout whenever a tab is shown. */
export function rememberTab(name: string) {
  if (name in TAB_PATHS) lastTab = name as TabName;
}

/** The path of the tab shown last, such as "/costs". */
export const lastTabPath = () => TAB_PATHS[lastTab];

/** Closes the task and returns to the tab it was started from. */
export function leaveFlow() {
  router.dismissTo(lastTabPath());
}
