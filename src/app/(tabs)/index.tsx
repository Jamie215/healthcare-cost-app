import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useParticipant } from '@/api/participant';
import { useVisits } from '@/api/visits';
import { Button } from '@/components/button';
import { Card, NotificationCard } from '@/components/card';
import { CostRow } from '@/components/cost-row';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { formatCents, thisMonthCents } from '@/domain/costs';
import { greeting, monthRangeLabel } from '@/domain/dates';
import { colors, radius, space } from '@/theme/tokens';

const RECENT_COUNT = 5;

/**
 * The questionnaires aren't built yet. Their reminders are shown, as in the prototype, so
 * reviewers see the layout, but their buttons are off until the screens exist.
 */
const QUESTIONNAIRES = [
  {
    title: 'Complete your intake questions',
    description: 'Please answer a few questions about your lifestyle and healthcare needs.',
    actionLabel: 'Start questionnaire',
  },
  {
    title: '3-Month Check-in',
    description: 'Tell us about any changes to your living status.',
    actionLabel: 'Start check-in',
  },
];

export default function Home() {
  const participant = useParticipant();
  // "Add a cost" opens a short menu under it, like the prototype's expandable button.
  const [menuOpen, setMenuOpen] = useState(false);
  const { visits, unreadable, loading, error } = useVisits();
  const now = new Date();

  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        {greeting(now)}
        {participant ? `, ${participant.displayName}` : ''}
      </Text>

      <View style={styles.cards}>
        {QUESTIONNAIRES.map((q) => (
          <NotificationCard key={q.title} {...q} onPress={() => {}} disabled />
        ))}
        <Text variant="muted">Questionnaires aren&apos;t available in this version yet.</Text>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Your Healthcare Costs
          </Text>
          <Text style={styles.small}>Track your healthcare visits and medications</Text>
        </View>
        <View>
          <Button
            label="Add a cost"
            icon="add"
            size="compact"
            expanded={menuOpen}
            onPress={() => setMenuOpen((open) => !open)}
          />
          {menuOpen ? (
            <View style={styles.menu}>
              <MenuItem
                label="Healthcare visit"
                onPress={() => {
                  setMenuOpen(false);
                  router.push('/visit');
                }}
              />
              {/* TODO: the medication and refill flow from prototype/ (#medications). */}
              <MenuItem label="Medication (coming soon)" disabled divider />
            </View>
          ) : null}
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
        {!loading && !error && visits.length === 0 ? (
          <Text variant="muted">
            You haven&apos;t added any costs yet. Add a healthcare visit or medication to see it
            listed here.
          </Text>
        ) : null}
      </View>

      {visits.length > 0 ? (
        <>
          <Card accessibilityLabel="Costs this month" style={styles.monthCard}>
            <View style={styles.monthText}>
              <Text style={styles.small}>Costs this Month</Text>
              <Text style={styles.amount}>{formatCents(thisMonthCents(visits, now))}</Text>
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
          </Card>

          <View style={styles.section}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              Recent Costs
            </Text>
            <View style={styles.rows}>
              {visits.slice(0, RECENT_COUNT).map((v) => (
                <CostRow key={v.id} visit={v} />
              ))}
            </View>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function MenuItem({
  label,
  onPress,
  disabled,
  divider,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  divider?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuItem,
        divider && styles.menuDivider,
        pressed && styles.menuPressed,
      ]}
    >
      <Text variant="muted" style={disabled && styles.menuDisabled}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cards: { gap: space[16] },
  section: { gap: space[12] },
  sectionHeader: { gap: space[8] },
  sectionTitle: { fontFamily: 'Inter-600', lineHeight: 20 },
  small: { fontSize: 12, lineHeight: 16 },
  monthCard: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  monthText: { flex: 1, gap: space[4] },
  amount: { fontFamily: 'Inter-700', fontSize: 24, lineHeight: 32, color: colors.blue300 },
  link: { flexDirection: 'row', alignItems: 'center', gap: space[8], minHeight: 44 },
  linkText: { color: colors.blue500 },
  pressed: { opacity: 0.6 },
  rows: { gap: space[8] },
  menu: {
    alignSelf: 'flex-start',
    minWidth: 166,
    marginTop: -1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.button,
    overflow: 'hidden',
  },
  menuItem: { minHeight: 44, justifyContent: 'center', alignItems: 'center', padding: space[12] },
  menuDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  menuPressed: { backgroundColor: colors.selectedTab },
  menuDisabled: { opacity: 0.5 },
});
