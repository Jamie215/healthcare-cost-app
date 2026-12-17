import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useMedications } from '@/api/medications';
import { useVisits } from '@/api/visits';
import { AddCostButton } from '@/components/add-cost-button';
import { Card } from '@/components/card';
import { CostRow } from '@/components/cost-row';
import { Footnote } from '@/components/footnote';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { costEntries, summarizeCosts, totalAmountParts } from '@/domain/costs';
import { colors, space } from '@/theme/tokens';

/**
 * "Add a cost", every recorded entry and the overall total of what the participant paid themselves (costs
 * paid by OHIP or insurance are left out). The prototype has no Costs screen yet; a fuller
 * view of costs over time waits on the study's choice of categories and periods (handoff 4.1).
 */
export default function Costs() {
  const visits = useVisits();
  const medications = useMedications();
  const summary = summarizeCosts(visits.visits, medications.medications);
  const entries = costEntries(visits.visits, medications.medications);
  const total = totalAmountParts(summary.totalExpenseCents, summary.unknownCount);
  const loading = visits.loading || medications.loading;
  const error = visits.error ?? medications.error;

  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        Your Costs
      </Text>
      <AddCostButton />

      <Card accessibilityLabel="All out-of-pocket costs" style={styles.total}>
        <Text variant="muted">Out-of-pocket costs recorded</Text>
        <Text style={styles.amount} accessibilityLabel={total.spoken}>
          {total.amount}
        </Text>
        <Text variant="muted">
          {summary.visitCount} {summary.visitCount === 1 ? 'visit' : 'visits'} ·{' '}
          {summary.medicationCount} {summary.medicationCount === 1 ? 'medication' : 'medications'}
          {summary.hoursOffWork > 0 ? ` · ${summary.hoursOffWork} hours off paid work` : ''}
        </Text>
        {total.footnote ? <Footnote>{total.footnote}</Footnote> : null}
      </Card>
      <Text variant="muted">
        Only what you paid yourself. Costs covered by OHIP or insurance aren&apos;t included.
      </Text>

      {loading ? <ActivityIndicator color={colors.blue500} /> : null}
      {error ? <Text variant="error">{error}</Text> : null}
      {!loading && !error && entries.length === 0 ? (
        <Text variant="muted">No entries yet.</Text>
      ) : null}
      <View style={styles.rows}>
        {entries.map((e) => (
          <CostRow key={e.id} entry={e} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  total: { gap: space[8] },
  amount: { fontFamily: 'Inter-700', fontSize: 24, lineHeight: 32, color: colors.blue300 },
  rows: { gap: space[8] },
});
