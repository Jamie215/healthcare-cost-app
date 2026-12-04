import { StyleSheet } from 'react-native';

import { useParticipant } from '@/api/participant';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { space } from '@/theme/tokens';

/** Placeholder: the prototype has no account screens, and sign-in will come from EmPOWER. */
export default function Account() {
  const participant = useParticipant();
  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        Account
      </Text>
      <Card style={styles.card}>
        <Text variant="label">{participant?.displayName ?? 'Not signed in'}</Text>
        <Text variant="muted">Account settings aren&apos;t available in this version yet.</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: space[8] } });
