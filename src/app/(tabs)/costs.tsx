import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useMedications } from '@/api/medications';
import { useVisits } from '@/api/visits';
import { AddCostButton } from '@/components/add-cost-button';
import { Card } from '@/components/card';
import { CostRow } from '@/components/cost-row';
import { Footnote } from '@/components/footnote';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import {
  costEntries,
  costsByMonth,
  summarizeCosts,
  thisMonthCents,
  thisMonthUnknownCount,
  totalAmountParts,
  UNKNOWN_COSTS_FOOTNOTE,
} from '@/domain/costs';
import { colors, space } from '@/theme/tokens';

/**
 * The Costs tab: "Add a cost", the totals of what the participant paid themselves (costs paid
 * by OHIP or insurance are left out), and every entry by month. The prototype has no Costs
 * screen yet; a fuller view of costs over time waits on the study's choice of categories and
 * periods (handoff 4.1).
 */
export default function Costs() {
  const visits = useVisits();
  const medications = useMedications();
  const summary = summarizeCosts(visits.visits, medications.medications);
  const entries = costEntries(visits.visits, medications.medications);
  const months = costsByMonth(entries);
  const now = new Date();
  const thisMonth = totalAmountParts(
    thisMonthCents(entries, now),
    thisMonthUnknownCount(entries, now),
  );
  const allTime = totalAmountParts(summary.totalExpenseCents, summary.unknownCount);
  const loading = visits.loading || medications.loading;
  const error = visits.error ?? medications.error;
  // Download again only the lists that failed.
  const retry = () => {
    if (visits.error) visits.reload();
    if (medications.error) medications.reload();
  };
  const unreadable = visits.unreadable + medications.unreadable;

  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        Your Costs
      </Text>
      <AddCostButton />

      {loading ? <ActivityIndicator color={colors.blue500} /> : null}
      {error ? <LoadError message={error} onRetry={retry} retrying={loading} /> : null}
      {unreadable > 0 ? (
        <Text variant="muted">
          {unreadable === 1
            ? "1 saved entry couldn't be shown in the app. It's still saved."
            : `${unreadable} saved entries couldn't be shown in the app. They're still saved.`}{' '}
          Please let the study team know.
        </Text>
      ) : null}
      {!loading && !error && entries.length === 0 ? (
        <Text variant="muted">
          You haven&apos;t added any costs yet. Add a healthcare visit or medication and it will
          appear here.
        </Text>
      ) : null}

      {entries.length > 0 ? (
        <>
          <Card accessibilityLabel="Your out-of-pocket costs" style={styles.card}>
            <View style={styles.totals}>
              <View style={styles.total}>
                <Text variant="muted" style={styles.small}>
                  This month
                </Text>
                <Text style={styles.amount} accessibilityLabel={thisMonth.spoken}>
                  {thisMonth.amount}
                </Text>
              </View>
              <View style={styles.total}>
                <Text variant="muted" style={styles.small}>
                  All recorded
                </Text>
                <Text style={styles.amount} accessibilityLabel={allTime.spoken}>
                  {allTime.amount}
                </Text>
              </View>
            </View>
            <Text variant="muted" style={styles.small}>
              {summary.visitCount} {summary.visitCount === 1 ? 'visit' : 'visits'} ·{' '}
              {summary.medicationCount}{' '}
              {summary.medicationCount === 1 ? 'medication' : 'medications'}
              {summary.hoursOffWork > 0 ? ` · ${summary.hoursOffWork} hours off paid work` : ''}
            </Text>
            {summary.unknownCount > 0 ? <Footnote>{UNKNOWN_COSTS_FOOTNOTE}</Footnote> : null}
            <Text variant="muted" style={styles.small}>
              Only what you paid yourself. Costs covered by OHIP or insurance aren&apos;t included.
            </Text>
          </Card>

          {months.map((m) => {
            const total = totalAmountParts(m.cents, m.unknownCount);
            return (
              <View key={m.month} style={styles.month}>
                <View
                  style={styles.monthHeader}
                  accessible
                  accessibilityRole="header"
                  accessibilityLabel={`${m.label}, ${total.spoken}`}
                >
                  <Text style={styles.monthTitle}>{m.label}</Text>
                  <Text style={styles.monthTitle}>{total.amount}</Text>
                </View>
                <View style={styles.rows}>
                  {m.entries.map((e) => (
                    <CostRow key={e.id} entry={e} />
                  ))}
                </View>
              </View>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[12] },
  totals: { flexDirection: 'row', gap: space[16] },
  total: { flex: 1, gap: space[4] },
  small: { fontSize: 14, lineHeight: 20 },
  amount: { fontFamily: 'Inter-700', fontSize: 24, lineHeight: 32, color: colors.blue300 },
  month: { gap: space[8] },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: space[8],
  },
  monthTitle: { fontFamily: 'Inter-600', lineHeight: 22 },
  rows: { gap: space[8] },
});
