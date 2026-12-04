import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useMedications } from '@/api/medications';
import { useQuestionnaires } from '@/api/questionnaires';
import { Button } from '@/components/button';
import { MedicationCard } from '@/components/medication-card';
import { Menu } from '@/components/menu';
import { QuestionnaireStep } from '@/components/questionnaire';
import { Text } from '@/components/text';
import { toIntakeAnswers, type IntakeEmploymentForm } from '@/domain/questionnaire';
import { space } from '@/theme/tokens';

const FROM_INTAKE = { from: 'intake' } as const;

/**
 * Intake, step 2 of 2: the medications the participant takes now. They are saved as
 * ordinary medications, through the same forms as "Add a cost", which bring the participant
 * back here. Finish sends the intake answers.
 */
export default function IntakeMedications() {
  const { medications } = useMedications();
  const { draft, submit } = useQuestionnaires();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = async () => {
    const employment = draft('intake').employment as IntakeEmploymentForm | undefined;
    if (!employment) {
      // Only if the app was reopened on this step: the first step's answers are gone.
      router.replace('/intake');
      return;
    }
    setBusy(true);
    try {
      setError(null);
      await submit({ kind: 'intake', answers: toIntakeAnswers(employment) });
      router.replace('/intake/complete');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your answers');
    } finally {
      setBusy(false);
    }
  };

  return (
    <QuestionnaireStep
      kind="intake"
      step={2}
      of={2}
      route="/intake/medications"
      heading="What medications are you currently taking?"
      intro="Add a medication manually or upload a photo of the medication label."
      nextLabel="Finish"
      onNext={finish}
      onBack={() => router.back()}
      busy={busy}
    >
      <View style={styles.actions}>
        <Button
          label="Upload medication label"
          icon="camera"
          variant="secondary"
          onPress={() => router.push({ pathname: '/medications/upload', params: FROM_INTAKE })}
        />
        <Text variant="muted" style={styles.or} aria-hidden>
          -- OR --
        </Text>
        <View>
          <Button
            label="Add medication"
            icon="add"
            expanded={menuOpen}
            onPress={() => setMenuOpen((open) => !open)}
          />
          {menuOpen ? (
            <Menu
              align="stretch"
              choices={[
                {
                  label: 'New medication',
                  onPress: () => {
                    setMenuOpen(false);
                    router.push({ pathname: '/medications/new', params: FROM_INTAKE });
                  },
                },
                {
                  label: 'Refill',
                  onPress: () => {
                    setMenuOpen(false);
                    router.push({ pathname: '/medications/refill', params: FROM_INTAKE });
                  },
                },
              ]}
            />
          ) : null}
        </View>
      </View>
      <View style={styles.list}>
        <Text style={styles.listHeading} accessibilityRole="header">
          Your Medications
        </Text>
        {medications.length === 0 ? (
          <Text variant="muted">
            No medications added. If you do not take any medications, select Finish.
          </Text>
        ) : (
          medications.map((m) => <MedicationCard key={m.id} medication={m} />)
        )}
      </View>
      {error ? (
        <Text variant="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </QuestionnaireStep>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space[12] },
  or: { textAlign: 'center' },
  list: { gap: space[12] },
  listHeading: { fontFamily: 'Inter-600', lineHeight: 20 },
});
