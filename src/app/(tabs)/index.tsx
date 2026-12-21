import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useAppointments } from '@/api/appointments';
import { useLocationCheck } from '@/api/location';
import { useMedications } from '@/api/medications';
import { useParticipant } from '@/api/participant';
import { useQuestionnaires } from '@/api/questionnaires';
import { useVisits } from '@/api/visits';
import { AddCostButton } from '@/components/add-cost-button';
import { AppointmentRow, logVisitFor } from '@/components/appointment-row';
import { Card, NotificationCard } from '@/components/card';
import { Footnote } from '@/components/footnote';
import { Icon } from '@/components/icon';
import { LoadError } from '@/components/load-error';
import { OsmCredit } from '@/components/osm-credit';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import {
  appointmentItems,
  appointmentReminder,
  dueAppointments,
  upcomingAppointments,
} from '@/domain/appointment';
import {
  costEntries,
  thisMonthCents,
  thisMonthUnknownCount,
  totalAmountParts,
} from '@/domain/costs';
import { matchHospital } from '@/data/search';
import { greeting, monthRangeLabel } from '@/domain/dates';
import { placeAddress, type ClosestPlace } from '@/domain/places';
import { isDue } from '@/domain/questionnaire';
import { localToday } from '@/domain/visit';
import { colors, fontSize, space } from '@/theme/tokens';

/** Opens the visit form for the place the participant seems to be at, dated today. */
function logVisitAt(place: ClosestPlace) {
  // A hospital takes the hospital list's spelling when it is on the list, so the same
  // hospital isn't saved under OpenStreetMap's name one time and the list's the next.
  const name = place.category === 'hospital' ? matchHospital(place.name) : place.name;
  const params = { date: localToday(), place: name };
  if (place.category) {
    router.push({
      pathname: '/visit/[category]',
      params: { ...params, category: place.category, type: place.visitType ?? '' },
    });
  } else {
    // A health place the app has no category for, such as a lab: the participant picks.
    router.push({ pathname: '/visit', params });
  }
}

/** The place's name, and its address when OpenStreetMap has one: "Maple Street Pharmacy, 120 Maple Street, Northgate". */
const placeWhere = (place: ClosestPlace) =>
  [place.name, placeAddress(place.tags)].filter(Boolean).join(', ');

const samePlace = (a: string | undefined, b: string) =>
  a !== undefined && a.trim().toLowerCase() === b.trim().toLowerCase();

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
  const visits = useVisits();
  const medications = useMedications();
  const questionnaires = useQuestionnaires();
  const appointments = useAppointments();
  const [answerError, setAnswerError] = useState<string | null>(null);
  const location = useLocationCheck();
  // "Not a visit": hidden for that place until the app is closed (kept in memory only).
  const [notAVisit, setNotAVisit] = useState<string[]>([]);
  const entries = costEntries(visits.visits, medications.medications);
  const unreadable = visits.unreadable + medications.unreadable;
  const loading = visits.loading || medications.loading;
  const error = visits.error ?? medications.error;
  // Download again only the lists that failed.
  const retry = () => {
    if (visits.error) visits.reload();
    if (medications.error) medications.reload();
  };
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

  // Until both lists have loaded, show no appointment reminders, rather than ask about an
  // appointment whose outcome hasn't arrived yet.
  const allAppointments =
    appointments.loading || appointments.error || visits.loading
      ? []
      : appointmentItems(appointments.appointments, visits.visits);
  const dueSoon = dueAppointments(allAppointments, appointments.outcomes, now);
  const nextAppointment = upcomingAppointments(allAppointments, appointments.outcomes, now).find(
    (a) => !dueSoon.some((d) => d.ref === a.ref),
  );
  const here = location.check.state === 'done' ? location.check.place : null;
  // If today's appointment is at this place, its own card already asks about the visit.
  const placeCard =
    here &&
    !notAVisit.includes(here.name) &&
    !dueSoon.some((a) => a.when === 'today' && samePlace(a.place, here.name))
      ? here
      : null;
  const didNotHappen = async (ref: string) => {
    try {
      setAnswerError(null);
      await appointments.recordOutcome({ appointmentRef: ref, outcome: 'didNotHappen' });
    } catch (e) {
      setAnswerError(e instanceof Error ? e.message : 'Could not save your answer');
    }
  };

  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        {greeting(now)}
        {participant ? `, ${participant.displayName}` : ''}
      </Text>

      {/* Straight after the greeting: recording a cost is the app's main job, so it stays
          on screen without scrolling, however many reminders there are. */}
      <AddCostButton />

      {dueSoon.length > 0 ||
      placeCard ||
      location.check.state === 'askPermission' ||
      questionnaires.error ||
      due.length > 0 ? (
        <View style={styles.cards}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            To do
          </Text>
          {dueSoon.map((a) => {
            const { title, description, actionLabel, didNotHappenLabel } = appointmentReminder(a);
            return (
              <NotificationCard
                key={a.ref}
                title={title}
                description={description}
                actionLabel={actionLabel}
                onPress={() => logVisitFor(a)}
                secondary={{ label: didNotHappenLabel, onPress: () => didNotHappen(a.ref) }}
              />
            );
          })}
          {answerError ? (
            <Text variant="error" accessibilityRole="alert">
              {answerError}
            </Text>
          ) : null}
          {placeCard ? (
            <NotificationCard
              title="Possible healthcare visit"
              description={`You seem to be at ${placeWhere(placeCard)}. If you have a visit or buy something here today, record it and its costs.`}
              actionLabel="Log visit"
              onPress={() => logVisitAt(placeCard)}
              secondary={{
                label: 'Not a visit',
                onPress: () => setNotAVisit((names) => [...names, placeCard.name]),
              }}
              credit={<OsmCredit />}
            />
          ) : null}
          {/* Without the list, Home can't tell which questionnaires are due, so it asks for
              none; say why, so a due questionnaire isn't silently missed. */}
          {questionnaires.error ? (
            <LoadError
              message={`Couldn't check which questionnaires are due. ${questionnaires.error}`}
              onRetry={questionnaires.reload}
              retrying={questionnaires.loading}
            />
          ) : null}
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
          {/* Last: an offer, not something the participant needs to do. */}
          {location.check.state === 'askPermission' ? (
            <NotificationCard
              title="Notice when you're at a health place?"
              description="When you open the app at a pharmacy, clinic or hospital, it can offer to record the visit. Your location is only used to find the place, and isn't saved. You can change this in Account."
              actionLabel="Turn on"
              onPress={location.turnOn}
              secondary={{ label: 'Not now', onPress: location.turnOff }}
            />
          ) : null}
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          At a glance
        </Text>

        <Card accessibilityLabel="Out-of-pocket costs this month" style={styles.glanceCard}>
          <View style={styles.glanceHeader}>
            {/* Always two lines, so the title reads the same on every phone. */}
            <Text variant="cardTitle" style={styles.glanceTitle} accessibilityRole="header">
              {'Out-of-pocket costs\nthis month'}
            </Text>
            <SummaryLink label="View costs" spoken="View all your costs" to="/costs" />
          </View>
          {loading ? <ActivityIndicator color={colors.blue500} /> : null}
          {error ? <LoadError message={error} onRetry={retry} retrying={loading} /> : null}
          {!loading && !error && entries.length === 0 ? (
            <Text variant="muted" style={styles.small}>
              You haven&apos;t added any costs yet. Add a healthcare visit or medication to see it
              here.
            </Text>
          ) : null}
          {entries.length > 0 ? (
            <View style={styles.monthText}>
              <Text style={styles.amount} accessibilityLabel={monthTotal.spoken}>
                {monthTotal.amount}
              </Text>
              <Text variant="muted" style={styles.small}>
                {monthRangeLabel(now)}
              </Text>
            </View>
          ) : null}
          {entries.length > 0 && monthTotal.footnote ? (
            <Footnote>{monthTotal.footnote}</Footnote>
          ) : null}
          {unreadable > 0 ? (
            <Text variant="muted" style={styles.small}>
              {unreadable === 1
                ? "1 saved entry couldn't be shown in the app. It's still saved."
                : `${unreadable} saved entries couldn't be shown in the app. They're still saved.`}{' '}
              Please let the study team know.
            </Text>
          ) : null}
        </Card>

        <Card accessibilityLabel="Your next appointment" style={styles.glanceCard}>
          <View style={styles.glanceHeader}>
            <Text variant="cardTitle" style={styles.glanceTitle} accessibilityRole="header">
              Next appointment
            </Text>
            <SummaryLink
              label="Appointments"
              spoken="Add or view your appointments"
              to="/appointments"
            />
          </View>
          {/* If appointments didn't load, say so, rather than "No upcoming appointments". */}
          {appointments.error ? (
            <LoadError
              message={appointments.error}
              onRetry={appointments.reload}
              retrying={appointments.loading}
            />
          ) : nextAppointment ? (
            <AppointmentRow item={nextAppointment} plain />
          ) : (
            <Text variant="muted" style={styles.small}>
              No upcoming appointments. Add one and we&apos;ll remind you on the day.
            </Text>
          )}
        </Card>
      </View>
    </Screen>
  );
}

/** "View costs >" at the top right of a summary card, to the tab that has the details. */
function SummaryLink({
  label,
  spoken,
  to,
}: {
  label: string;
  spoken: string;
  to: '/costs' | '/appointments';
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={spoken}
      hitSlop={12}
      onPress={() => router.push(to)}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={[styles.small, styles.linkText]}>{label}</Text>
      <Icon name="chevron" size={10} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cards: { gap: space[16] },
  section: { gap: space[12] },
  sectionHeader: { gap: space[8] },
  // "To do" and "At a glance": a step above the card titles beneath them.
  sectionTitle: { fontFamily: 'Inter-600', fontSize: fontSize.section, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 20 },
  glanceCard: { gap: space[12], padding: space[16] },
  glanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[12],
  },
  // A long title wraps rather than pushing its link off the card on narrow phones.
  glanceTitle: { flex: 1 },
  monthText: { gap: space[4] },
  amount: { fontFamily: 'Inter-700', fontSize: 24, lineHeight: 32, color: colors.blue300 },
  link: { flexDirection: 'row', alignItems: 'center', gap: space[8], minHeight: 44 },
  linkText: { color: colors.blue500 },
  pressed: { opacity: 0.6 },
});
