import { Platform } from 'react-native';

import type { Appointment } from '@/domain/appointment';
import { appointmentToIcs } from '@/domain/calendar';

import { Button } from './button';

/**
 * Saves an appointment as a calendar file (.ics), which the phone's calendar opens. The
 * calendar then reminds the participant, and the event links back to the appointment.
 *
 * Web only for now: in a browser, the file is made on the phone (a Blob) and downloaded. The
 * iOS and Android apps would need a sharing library for this, so they don't show the button.
 */
export function AddToCalendar({ appointment }: { appointment: Appointment }) {
  if (Platform.OS !== 'web') return null;
  const save = () => {
    const url = `${window.location.origin}/appointments/${encodeURIComponent(appointment.id)}`;
    const file = new Blob([appointmentToIcs(appointment, url)], { type: 'text/calendar' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'appointment.ics';
    document.body.append(link);
    link.click();
    link.remove();
    // Let the download start before releasing the file.
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return <Button label="Add to calendar" icon="calendar" variant="secondary" onPress={save} />;
}
