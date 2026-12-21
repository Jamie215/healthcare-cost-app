import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { demoControls, useEmpower, type DemoControls } from '@/api/empower';
import { useLocationCheck } from '@/api/location';
import { useParticipant } from '@/api/participant';
import { DEMO_PLACES, usePlaces, type DemoPlaceKind } from '@/api/places';
import { useQuestionnaires } from '@/api/questionnaires';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Checkbox, Choice } from '@/components/fields';
import { OsmCredit } from '@/components/osm-credit';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { CHECKIN_INTERVAL_DAYS } from '@/domain/questionnaire';
import { space } from '@/theme/tokens';

/** Placeholder: the prototype has no account screens, and sign-in will come from EmPOWER. */
export default function Account() {
  const participant = useParticipant();
  const demo = demoControls(useEmpower());
  const placesDemo = usePlaces().demo;
  return (
    <Screen inTabs>
      <Text variant="title" accessibilityRole="header">
        Account
      </Text>
      <Card style={styles.card}>
        <Text variant="cardTitle" accessibilityRole="header">
          {participant?.displayName ?? 'Not signed in'}
        </Text>
        <Text variant="muted">Account settings aren&apos;t available in this version yet.</Text>
      </Card>
      <LocationCard />
      {demo || placesDemo ? <DemoCard demo={demo} placesDemo={placesDemo} /> : null}
    </Screen>
  );
}

type PlacesDemo = {
  pretend: DemoPlaceKind | null;
  setPretend: (kind: DemoPlaceKind | null) => void;
};

/**
 * For reviewers of the demo version only. Each part shows only while its service is the mock
 * (skip ahead: the mock EmPOWER; pretend: the mock places client), so with the real services
 * the card never appears.
 */
function DemoCard({ demo, placesDemo }: { demo?: DemoControls; placesDemo?: PlacesDemo }) {
  return (
    <Card style={styles.card}>
      <Text variant="cardTitle" accessibilityRole="header">
        Demo for reviewers
      </Text>
      <Text variant="muted">
        Only in this demo version. These controls never appear for participants.
      </Text>
      {demo ? <SkipAhead demo={demo} /> : null}
      {placesDemo ? <PretendPlace {...placesDemo} /> : null}
    </Card>
  );
}

/** The check-in is asked 90 days after the intake; this shows it on Home without waiting. */
function SkipAhead({ demo }: { demo: DemoControls }) {
  const questionnaires = useQuestionnaires();
  const [skipped, setSkipped] = useState(false);
  const intakeDone = questionnaires.saved.some((q) => q.kind === 'intake');

  const skipAhead = async () => {
    await demo.skipAhead(CHECKIN_INTERVAL_DAYS);
    questionnaires.reload();
    setSkipped(true);
  };

  return (
    <View style={styles.part}>
      <Text style={styles.partTitle} accessibilityRole="header">
        Skip ahead
      </Text>
      <Text variant="muted">
        The 3-Month Check-in is asked {CHECKIN_INTERVAL_DAYS} days after the intake questions. Skip
        ahead to see it on Home now.
      </Text>
      <View style={styles.action}>
        <Button
          label={`Skip ahead ${CHECKIN_INTERVAL_DAYS} days`}
          variant="secondary"
          size="compact"
          disabled={!intakeDone}
          onPress={skipAhead}
        />
      </View>
      {!intakeDone ? (
        <Text variant="muted">Finish the intake questions first.</Text>
      ) : skipped ? (
        <Text variant="muted" accessibilityLiveRegion="polite">
          Done. The 3-Month Check-in is now on Home.
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The location check's full explanation and its on/off switch. Home asks once, briefly; this
 * is where the participant can read more and change their answer at any time.
 */
function LocationCard() {
  const location = useLocationCheck();
  if (!location.available) return null;
  const on = location.setting !== 'off' && location.check.state !== 'askPermission';
  return (
    <Card style={styles.card}>
      <Text variant="cardTitle" accessibilityRole="header">
        Location check
      </Text>
      <Text variant="muted">
        When you open the app, it can check whether you&apos;re at a pharmacy, clinic, hospital or
        other health place, and offer to record the visit. To find the place, your location is sent
        to the study&apos;s server, which looks up nearby health places. Your location isn&apos;t
        saved, and it is only read while the app is open.
      </Text>
      <Text variant="muted">
        The server finds places in OpenStreetMap, the free, community-made world map. <OsmCredit />
      </Text>
      <Checkbox
        label="Check where I am when I open the app"
        value={on && !location.browserBlocked}
        onChange={(checked) => (checked ? location.turnOn() : location.turnOff())}
      />
      {location.browserBlocked ? (
        <Text variant="muted" accessibilityLiveRegion="polite">
          Your browser blocks location for this app. To use this, allow location in your
          browser&apos;s settings.
        </Text>
      ) : null}
    </Card>
  );
}

type PretendOption = DemoPlaceKind | 'off';

const PRETEND_OPTIONS: readonly PretendOption[] = [
  'off',
  ...(Object.keys(DEMO_PLACES) as DemoPlaceKind[]),
];

/**
 * A computer's browser rarely knows its position well enough for the location check, so this
 * pretends the phone is at a made-up health place, and Home then asks about a visit there.
 */
function PretendPlace({ pretend, setPretend }: PlacesDemo) {
  return (
    <View style={styles.part}>
      <Text style={styles.partTitle} accessibilityRole="header">
        Pretend I&apos;m at a health place
      </Text>
      <Text variant="muted">
        Home then asks about a visit at a made-up place, without using your real location.
      </Text>
      <Choice
        label="Pretend I'm at a health place"
        labelHidden
        layout="list"
        options={PRETEND_OPTIONS}
        value={pretend ?? 'off'}
        getLabel={(o) => (o === 'off' ? 'Off' : DEMO_PLACES[o].name)}
        onChange={(o) => setPretend(o === 'off' ? null : o)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[8] },
  action: { alignItems: 'flex-start' },
  part: { gap: space[8], marginTop: space[8] },
  // A part within a card: smaller and lighter than the card's title.
  partTitle: { fontFamily: 'Inter-500', fontSize: 15, lineHeight: 20 },
});
