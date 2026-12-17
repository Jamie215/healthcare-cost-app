import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useForm } from 'react-hook-form';

import { useAppointments } from '@/api/appointments';
import { useVisits } from '@/api/visits';
import { Button } from '@/components/button';
import {
  FormDateField,
  FormSelect,
  FormSuggestionField,
  FormTextField,
} from '@/components/form-fields';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { suggestHospitals } from '@/components/visit-form';
import {
  addDays,
  APPOINTMENT_VISIT_TYPES,
  APPOINTMENT_MAX_DAYS_AHEAD,
  appointmentFormSchema,
  emptyAppointmentForm,
  toNewAppointment,
  type AppointmentFormValues,
} from '@/domain/appointment';
import { previousAnswers } from '@/domain/suggestions';
import { localToday } from '@/domain/visit';
import { colors } from '@/theme/tokens';

const NO_PLACE_MATCH = 'No suggestions found. You can enter the place manually.';

/**
 * "Add an appointment": the type of visit, where, the date, and the time if known. Opened with
 * `replaces`, it records a moved appointment: the new one starts from the old one's details,
 * and saving it marks the old one as moved. The old one itself is never changed.
 */
export default function NewAppointmentRoute() {
  const { replaces } = useLocalSearchParams<{ replaces?: string }>();
  const { loading } = useAppointments();
  // A moved appointment's form starts from the earlier one, so wait until it has loaded.
  if (loading) {
    return (
      <Screen header={{ title: 'Add an appointment', leading: 'back' }}>
        <ActivityIndicator color={colors.blue500} />
      </Screen>
    );
  }
  return <NewAppointment replaces={replaces} />;
}

function NewAppointment({ replaces }: { replaces?: string }) {
  const { appointments, addAppointment, recordOutcome } = useAppointments();
  const { visits } = useVisits();
  const moved = appointments.find((a) => a.id === replaces);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentFormSchema),
    defaultValues: emptyAppointmentForm(moved),
  });
  // Places from earlier appointments and visits come first.
  const previousPlaces = previousAnswers([
    ...appointments.map((a) => a.place).reverse(),
    ...visits.map((v) => v.hospitalName),
  ]);
  const today = localToday();

  const save = handleSubmit(async (values) => {
    try {
      setSaveError(null);
      const saved = await addAppointment(toNewAppointment(values, replaces));
      if (replaces) await recordOutcome({ appointmentRef: replaces, outcome: 'moved' });
      router.replace({ pathname: '/appointment/[id]', params: { id: saved.id, added: '1' } });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save the appointment');
    }
  });

  return (
    <Screen
      header={{
        title: replaces ? 'New date for your appointment' : 'Add an appointment',
        leading: 'back',
      }}
      footer={<Button label="Save appointment" onPress={save} disabled={formState.isSubmitting} />}
    >
      {replaces ? (
        <Text variant="muted">
          Enter the new date and time. Your earlier date will be marked as moved.
        </Text>
      ) : null}
      <FormSelect
        control={control}
        name="visitType"
        label="Type of visit"
        number={1}
        options={APPOINTMENT_VISIT_TYPES}
        placeholder="Select a type"
      />
      <FormSuggestionField
        control={control}
        name="place"
        label="Where is the appointment?"
        number={2}
        placeholder="Type the name of the place"
        suggest={suggestHospitals(previousPlaces)}
        noMatchText={NO_PLACE_MATCH}
      />
      <FormDateField
        control={control}
        name="date"
        label="Date of appointment"
        number={3}
        min={today}
        max={addDays(today, APPOINTMENT_MAX_DAYS_AHEAD)}
      />
      <FormTextField
        control={control}
        name="time"
        label="Time"
        number={4}
        optional
        placeholder="e.g. 2:30 PM"
        autoCapitalize="characters"
      />
      {saveError ? (
        <Text variant="error" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
    </Screen>
  );
}
