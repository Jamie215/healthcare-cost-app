import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useVisits } from '@/api/visits';
import { Card } from '@/components/card';
import { CostRow } from '@/components/cost-row';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { formatCents, summarizeCosts } from '@/domain/costs';
import { colors, space } from '@/theme/tokens';

/**
 * Every recorded entry and the overall total. The prototype has no Costs screen yet; a fuller
 * view of costs over time waits on the study's choice of categories and periods (handoff 4.1).
 */
export default function Costs() {
  const { visits, loading, error } = useVisits();
  const summary = summarizeCosts(visits);

  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        Your Costs
      </Text>

      <Card accessibilityLabel="All costs" style={styles.total}>
        <Text variant="muted">Related expenses recorded</Text>
        <Text style={styles.amount}>{formatCents(summary.totalExpenseCents)}</Text>
        <Text variant="muted">
          {summary.visitCount} {summary.visitCount === 1 ? 'visit' : 'visits'}
          {summary.hoursOffWork > 0 ? ` · ${summary.hoursOffWork} hours off paid work` : ''}
        </Text>
      </Card>

      {loading ? <ActivityIndicator color={colors.blue500} /> : null}
      {error ? <Text variant="error">{error}</Text> : null}
      {!loading && !error && visits.length === 0 ? (
        <Text variant="muted">No entries yet.</Text>
      ) : null}
      <View style={styles.rows}>
        {visits.map((v) => (
          <CostRow key={v.id} visit={v} />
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
