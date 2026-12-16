import type { Appointment } from '@/domain/appointment';
import { appointmentToIcs } from '@/domain/calendar';

// Fictional appointment.
const appointment: Appointment = {
  id: 'appointment-1',
  createdAt: '2026-12-01T12:00:00Z',
  category: 'rehab',
  visitType: 'Physiotherapist',
  place: 'Riverside Physiotherapy, Unit 2; side door',
  date: '2026-12-31',
};
const URL = 'https://app.example.org/appointments/appointment-1';
const NOW = new Date('2026-12-16T17:05:09Z');

/** The file's lines, with folded lines joined back together. */
const lines = (ics: string) => ics.replace(/\r\n /g, '').split('\r\n');

describe('calendar file', () => {
  it('makes a timed event of an hour, with a reminder an hour before', () => {
    const ics = appointmentToIcs({ ...appointment, time: '23:30' }, URL, NOW);
    expect(lines(ics)).toEqual(
      expect.arrayContaining([
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'UID:appointment-1@healthcare-cost-app',
        'DTSTAMP:20261216T170509Z',
        'DTSTART:20261231T233000',
        // Across midnight and into the new year.
        'DTEND:20270101T003000',
        'TRIGGER:-PT1H',
        `URL:${URL}`,
        'END:VCALENDAR',
      ]),
    );
  });

  it('makes an all-day event when there is no time, with a reminder at 9 AM', () => {
    const l = lines(appointmentToIcs(appointment, URL, NOW));
    expect(l).toContain('DTSTART;VALUE=DATE:20261231');
    expect(l).toContain('DTEND;VALUE=DATE:20270101');
    expect(l).toContain('TRIGGER:PT9H');
  });

  it('names only the place, not the type of visit, and escapes special characters', () => {
    const ics = appointmentToIcs(appointment, URL, NOW);
    const l = lines(ics);
    expect(l).toContain(
      'SUMMARY:Healthcare appointment: Riverside Physiotherapy\\, Unit 2\\; side door',
    );
    expect(l).toContain('LOCATION:Riverside Physiotherapy\\, Unit 2\\; side door');
    expect(ics).not.toContain('Physiotherapist');
  });

  it('uses CRLF line endings and folds long lines at 75 bytes', () => {
    const ics = appointmentToIcs(
      { ...appointment, place: 'Clinique Médicale '.repeat(8) },
      URL,
      NOW,
    );
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toContain('\n');
    for (const line of ics.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(lines(ics)).toContain(`LOCATION:${'Clinique Médicale '.repeat(8)}`);
  });
});
