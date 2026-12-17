import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { paidSummary } from '@/domain/costs';
import type { DetailSection } from '@/domain/entry-details';
import { colors, space } from '@/theme/tokens';

import { Card } from './card';
import { Screen } from './screen';
import { Text } from './text';

/** One card of answers, such as "Expenses": each question above its answer. */
export function DetailSectionCard({ section }: { section: DetailSection }) {
  return (
    <Card style={styles.card}>
      <Text variant="button" accessibilityRole="header">
        {section.title}
      </Text>
      {section.rows.map((row, i) => (
        // Read as one phrase by screen readers: "Date of visit, December 1, 2026".
        <View key={i} accessible accessibilityLabel={`${row.label}, ${row.value}`}>
          <Text variant="muted">{row.label}</Text>
          <Text>{row.value}</Text>
        </View>
      ))}
    </Card>
  );
}

type Props = {
  title: string;
  /** What and when, such as "Pharmacy · December 1, 2026", at the top of the first card. */
  subtitle?: string;
  loading: boolean;
  error: string | null;
  /** The entry's answers, or null when no saved entry has this id. */
  sections: DetailSection[] | null;
  /** What the participant paid themselves: the known amounts, and those answered "I don't know". */
  paid: { cents: number; unknownItems: string[] };
};

/**
 * A saved visit or medication, read only: what the participant paid, then every answer.
 * EmPOWER doesn't let participants edit or delete entries, so there is neither.
 */
export function EntryDetailsScreen({ title, subtitle, loading, error, sections, paid }: Props) {
  const header = { title, leading: 'back' as const };
  if (loading || error || !sections) {
    return (
      <Screen header={header}>
        {loading ? (
          <ActivityIndicator color={colors.blue500} />
        ) : error ? (
          <Text variant="error">{error}</Text>
        ) : (
          // The header's back arrow takes the participant back to the list.
          <Text>This entry couldn&apos;t be found. It may no longer be saved.</Text>
        )}
      </Screen>
    );
  }
  const summary = paidSummary(paid.cents, paid.unknownItems);
  return (
    <Screen header={header}>
      <Card accessibilityLabel="What you paid" style={styles.card}>
        {subtitle ? <Text>{subtitle}</Text> : null}
        <Text variant="muted">What you paid</Text>
        <Text style={styles.amount}>{summary.amount}</Text>
        {summary.note ? <Text>{summary.note}</Text> : null}
        <Text variant="muted">
          Only what you paid yourself. Costs covered by OHIP or insurance aren&apos;t included.
        </Text>
      </Card>
      {sections.map((s) => (
        <DetailSectionCard key={s.title} section={s} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[12] },
  amount: { fontFamily: 'Inter-700', fontSize: 24, lineHeight: 32, color: colors.blue300 },
});
