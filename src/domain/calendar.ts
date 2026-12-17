import { addDays, type Appointment } from './appointment';

/*
 * "Add to calendar": an appointment as an .ics file, the standard calendar format that phone
 * and computer calendars open (RFC 5545). The phone's own calendar then reminds the
 * participant, with no server needed, and the event links back to the appointment in the app.
 */

/**
 * The event's title. Calendars often sync to Google or iCloud, so it says only "Healthcare
 * appointment" and the place, not the type of visit (such as "Psychologist").
 * DRAFT wording for the study team.
 */
export const CALENDAR_TITLE = 'Healthcare appointment';

/** How long a timed appointment is shown for. The participant only gives its start. */
const DURATION_MINUTES = 60;

/** Text values escape backslashes, semicolons, commas and line breaks (RFC 5545, 3.3.11). */
const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/**
 * Lines longer than 75 bytes are folded: broken, with the rest on the next line after a space
 * (RFC 5545, 3.1). Counted in UTF-8 bytes, so accented place names fold correctly too.
 */
function fold(line: string): string {
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    // The first line holds 75 bytes; later ones 74, after their leading space.
    if (bytes + size > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-18" → "20261218". */
const day = (isoDay: string) => isoDay.replace(/-/g, '');

/** A moment in UTC, as calendars want for the time the file was made. */
const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T` +
  `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

/**
 * A date and time with no time zone ("floating"): the calendar reads it in the phone's own time
 * zone, which is where the appointment is.
 */
function localStamp(isoDay: string, time: string, plusMinutes = 0): string {
  const [y, m, d] = isoDay.split('-').map(Number) as [number, number, number];
  const [h, min] = time.split(':').map(Number) as [number, number];
  const at = new Date(y, m - 1, d, h, min + plusMinutes);
  return (
    `${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}T` +
    `${pad(at.getHours())}${pad(at.getMinutes())}00`
  );
}

/**
 * The .ics file for an appointment. A timed appointment lasts an hour, with a reminder an hour
 * before. One without a time is an all-day event, with a reminder at 9 AM that day.
 *
 * @param appUrl The appointment's page in the app, so the event can open it.
 */
export function appointmentToIcs(appointment: Appointment, appUrl: string, now = new Date()) {
  const when = appointment.time
    ? [
        `DTSTART:${localStamp(appointment.date, appointment.time)}`,
        `DTEND:${localStamp(appointment.date, appointment.time, DURATION_MINUTES)}`,
      ]
    : [
        `DTSTART;VALUE=DATE:${day(appointment.date)}`,
        `DTEND;VALUE=DATE:${day(addDays(appointment.date, 1))}`,
      ];
  const reminder = appointment.time ? '-PT1H' : 'PT9H';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Healthcare Costs study app//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${appointment.id}@healthcare-cost-app`,
    `DTSTAMP:${utcStamp(now)}`,
    ...when,
    `SUMMARY:${escapeText(`${CALENDAR_TITLE}: ${appointment.place}`)}`,
    `LOCATION:${escapeText(appointment.place)}`,
    `DESCRIPTION:${escapeText(`Afterwards, record the visit and its costs in the app: ${appUrl}`)}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(CALENDAR_TITLE)}`,
    `TRIGGER:${reminder}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  // Lines end with CRLF, as the standard requires.
  return lines.map(fold).join('\r\n') + '\r\n';
}
