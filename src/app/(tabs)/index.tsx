import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useMedications } from '@/api/medications';
import { useParticipant } from '@/api/participant';
import { useQuestionnaires } from '@/api/questionnaires';
import { useVisits } from '@/api/visits';
import { ActionSheet } from '@/components/action-sheet';
import { Button } from '@/components/button';
import { Card, NotificationCard } from '@/components/card';
import { CostRow } from '@/components/cost-row';
import { Footnote } from '@/components/footnote';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import {
  costEntries,
  thisMonthCents,
  thisMonthUnknownCount,
  totalAmountParts,
} from '@/domain/costs';
import { greeting, monthRangeLabel } from '@/domain/dates';
import { isDue } from '@/domain/questionnaire';
import { colors, space } from '@/theme/tokens';

const RECENT_COUNT = 5;

/** The prototype's reminders on Home, shown while each questionnaire is due. */
const QUESTIONNAIRES = [
  {
    kind: 'intake',
    title: 'Complete your intake questions',
    description: 'Please answer a few questions about your lifestyle and healthcare needs.',
    start: '/intake',
    startLabel: 'Start questionnaire',
  },
  {
    kind: 'checkin',
    title: '3-Month Check-in',
    description: 'Tell us about any changes to your living status.',
    start: '/checkin',
    startLabel: 'Start check-in',
  },
] as const;

export default function Home() {
  const participant = useParticipant();
  // "Add a cost" asks which kind, in a sheet from the bottom of the screen.
  const [menuOpen, setMenuOpen] = useState(false);
  const visits = useVisits();
  const medications = useMedications();
  const questionnaires = useQuestionnaires();
  const entries = costEntries(visits.visits, medications.medications);
  const unreadable = visits.unreadable + medications.unreadable;
  const loading = visits.loading || medications.loading;
  const error = visits.error ?? medications.error;
  const now = new Date();
  const monthTotal = totalAmountParts(
    thisMonthCents(entries, now),
    thisMonthUnknownCount(entries, now),
  );
  // Until EmPOWER says which are done, show none, rather than ask for one already answered.
  const due =
    questionnaires.loading || questionnaires.error
      ? []
      : QUESTIONNAIRES.filter((q) => isDue(q.kind, questionnaires.saved, now));

  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        {greeting(now)}
        {participant ? `, ${participant.displayName}` : ''}
      </Text>

      {due.length > 0 ? (
        <View style={styles.cards}>
          {due.map((q) => {
            // Started but not finished: carry on from the step the participant left.
            const step = questionnaires.progress(q.kind);
            return (
              <NotificationCard
                key={q.kind}
                title={q.title}
                description={q.description}
                actionLabel={step ? 'Continue questionnaire' : q.startLabel}
                // Steps are typed routes in the app; the cast only restores that.
                onPress={() => router.push((step ?? q.start) as typeof q.start)}
              />
            );
          })}
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Your Healthcare Costs
          </Text>
          <Text style={styles.small}>Track your healthcare visits and medications</Text>
        </View>
        <View>
          <Button label="Add a cost" icon="add" size="compact" onPress={() => setMenuOpen(true)} />
          <ActionSheet
            visible={menuOpen}
            title="Add a cost"
            onClose={() => setMenuOpen(false)}
            choices={[
              {
                label: 'Healthcare visit',
                description: 'Hospital, doctor, specialist, pharmacy or other visit',
                icon: 'hospital',
                onPress: () => router.push('/visit'),
              },
              {
                label: 'Medication',
                description: 'Typed in, or from a photo of the label',
                icon: 'medication',
                onPress: () => router.push('/medications'),
              },
            ]}
          />
        </View>

        {loading ? <ActivityIndicator color={colors.blue500} /> : null}
        {error ? <Text variant="error">{error}</Text> : null}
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
            You haven&apos;t added any costs yet. Add a healthcare visit or medication to see it
            listed here.
          </Text>
        ) : null}
      </View>

      {entries.length > 0 ? (
        <>
          <Card accessibilityLabel="Out-of-pocket costs this month" style={styles.monthCard}>
            <View style={styles.monthRow}>
              <View style={styles.monthText}>
                <Text style={styles.small}>Out-of-pocket costs this Month</Text>
                <Text style={styles.amount} accessibilityLabel={monthTotal.spoken}>
                  {monthTotal.amount}
                </Text>
                <Text variant="muted" style={styles.small}>
                  {monthRangeLabel(now)}
                </Text>
              </View>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="View details of your costs"
                hitSlop={12}
                onPress={() => router.push('/costs')}
                style={({ pressed }) => [styles.link, pressed && styles.pressed]}
              >
                <Text style={[styles.small, styles.linkText]}>View details</Text>
                <Icon name="chevron" size={10} />
              </Pressable>
            </View>
            {monthTotal.footnote ? <Footnote>{monthTotal.footnote}</Footnote> : null}
          </Card>

          <View style={styles.section}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              Recent Costs
            </Text>
            <View style={styles.rows}>
              {entries.slice(0, RECENT_COUNT).map((e) => (
                <CostRow key={e.id} entry={e} />
              ))}
            </View>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cards: { gap: space[16] },
  section: { gap: space[12] },
  sectionHeader: { gap: space[8] },
  sectionTitle: { fontFamily: 'Inter-600', lineHeight: 20 },
  small: { fontSize: 12, lineHeight: 16 },
  monthCard: { gap: space[16] },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  monthText: { flex: 1, gap: space[4] },
  amount: { fontFamily: 'Inter-700', fontSize: 24, lineHeight: 32, color: colors.blue300 },
  link: { flexDirection: 'row', alignItems: 'center', gap: space[8], minHeight: 44 },
  linkText: { color: colors.blue500 },
  pressed: { opacity: 0.6 },
  rows: { gap: space[8] },
});
