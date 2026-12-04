import { router } from 'expo-router';

import { NotificationCard } from '@/components/card';
import { DoneScreen } from '@/components/done-screen';

/** Shown after a visit is saved, as in the prototype, with a nudge to log medications. */
export default function VisitSaved() {
  return (
    <DoneScreen title="Visit saved" message="Your visit has been added">
      <NotificationCard
        title="Did you get any medications?"
        description="Log your medications to keep track of what you're taking and the costs"
        actionLabel="Log a medication"
        onPress={() => router.replace('/medications')}
      />
    </DoneScreen>
  );
}
