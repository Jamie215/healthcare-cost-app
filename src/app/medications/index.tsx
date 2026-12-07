import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useMedications } from '@/api/medications';
import { ADD_MEDICATION_CHOICES } from '@/data/medications';
import { ActionSheet } from '@/components/action-sheet';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { MedicationCard } from '@/components/medication-card';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { colors, space } from '@/theme/tokens';

const NOTHING_TO_REFILL = 'Add a new medication first, then you can refill it';

/**
 * "Add medications", as in the prototype: upload a photo of a label, or add a medication or a
 * refill by hand, and see the medications already logged. Refill is greyed out until a
 * medication has been logged: it has nothing to start from before then.
 *
 * Each medication is saved as soon as its form is done, so this screen has no "Save &
 * Continue" button: there is nothing left unsaved when the participant leaves.
 */
export default function Medications() {
  const { medications, unreadable, loading, error } = useMedications();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <Screen header={{ title: 'Add medications', leading: 'close' }}>
      <Text>
        Record medication costs by manually adding the medication or uploading a photo of the label.
      </Text>
      <View style={styles.actions}>
        <Button
          label="Upload medication label"
          icon="camera"
          variant="secondary"
          onPress={() => router.push('/medications/upload')}
        />
        <Text variant="muted" style={styles.or} aria-hidden>
          -- OR --
        </Text>
        <View>
          <Button label="Add medication" icon="add" onPress={() => setMenuOpen(true)} />
          <ActionSheet
            visible={menuOpen}
            title="Add medication"
            onClose={() => setMenuOpen(false)}
            choices={ADD_MEDICATION_CHOICES.map((c) =>
              // A refill starts from a medication already logged, so it waits for one.
              c.path === '/medications/refill' && medications.length === 0
                ? { ...c, disabled: true, description: NOTHING_TO_REFILL, onPress: () => {} }
                : { ...c, onPress: () => router.push(c.path) },
            )}
          />
        </View>
      </View>

      <View style={styles.list}>
        <Text style={styles.heading} accessibilityRole="header">
          Your Medications
        </Text>
        {loading ? <ActivityIndicator color={colors.blue500} /> : null}
        {error ? <Text variant="error">{error}</Text> : null}
        {unreadable > 0 ? (
          <Text variant="muted">
            {unreadable === 1 ? '1 saved medication' : `${unreadable} saved medications`}{' '}
            couldn&apos;t be shown in the app. Please let the study team know.
          </Text>
        ) : null}
        {!loading && !error && medications.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="medication" size={44} color={colors.muted} />
            <Text variant="muted" style={styles.emptyText}>
              You haven&apos;t added any medications yet. Add a medication to see it listed here.
            </Text>
          </View>
        ) : null}
        {medications.map((m) => (
          <MedicationCard key={m.id} medication={m} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space[12] },
  or: { textAlign: 'center' },
  list: { gap: space[12], marginTop: space[16] },
  heading: { fontFamily: 'Inter-600', lineHeight: 20 },
  empty: { alignItems: 'center', gap: space[16], paddingVertical: space[16] },
  emptyText: { textAlign: 'center' },
});
