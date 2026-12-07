import { StyleSheet } from 'react-native';

import { formatLongDate } from '@/domain/dates';
import { medicationSummary, medicationTitle, type Medication } from '@/domain/medication';
import { space } from '@/theme/tokens';

import { Card } from './card';
import { Text } from './text';

/** A logged medication: "Aspirin 325 mg", how it's taken, and its dates. */
export function MedicationCard({ medication }: { medication: Medication }) {
  const { startDate, endDate } = medication;
  const dates =
    startDate && endDate
      ? `${formatLongDate(startDate)} – ${formatLongDate(endDate)}`
      : startDate
        ? `Starts ${formatLongDate(startDate)}`
        : endDate
          ? `Ends ${formatLongDate(endDate)}`
          : 'Dates not provided';
  return (
    <Card style={styles.card}>
      <Text variant="button">{medicationTitle(medication)}</Text>
      <Text>{medicationSummary(medication)}</Text>
      <Text variant="muted">{dates}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[4] },
});
