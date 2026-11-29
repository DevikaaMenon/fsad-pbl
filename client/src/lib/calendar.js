// "Add to calendar" helpers: an .ics file (Outlook, Apple Calendar, Google import)
// and a Google Calendar link. Events have a start time only, so we assume 2 hours.
import { downloadFile } from './csv.js';

const DURATION_HOURS = 2;

function pad(n) {
  return String(n).padStart(2, '0');
}

// local "YYYY-MM-DD" + "HH:MM" -> Date
function startOf(event) {
  return new Date(`${event.date}T${event.time || '10:00'}:00`);
}

// Date -> "20261201T120000Z" (UTC, as calendars expect)
function stamp(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00Z`;
}

function escapeIcs(text = '') {
  return String(text).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function eventTimes(event) {
  const start = startOf(event);
  const end = new Date(start.getTime() + DURATION_HOURS * 3600000);
  return { start, end };
}

export function buildIcs(event, club) {
  const { start, end } = eventTimes(event);
  const details = [club ? `Organised by ${club.name}` : '', event.description || ''].filter(Boolean).join('\n\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RVCE ClubHub//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event._id}@clubhub`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `LOCATION:${escapeIcs(event.venue)}`,
    `DESCRIPTION:${escapeIcs(details)}`,
    event.status === 'Cancelled' ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcs(event, club) {
  const name = event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  downloadFile(`${name || 'event'}.ics`, buildIcs(event, club), 'text/calendar;charset=utf-8');
}

export function googleCalendarUrl(event, club) {
  const { start, end } = eventTimes(event);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${stamp(start)}/${stamp(end)}`,
    details: [club ? `Organised by ${club.name}` : '', event.description || ''].filter(Boolean).join('\n\n'),
    location: event.venue || '',
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

// weeks (Mon-Sun) covering a month, as arrays of "YYYY-MM-DD"
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - offset);
  const weeks = [];
  const cursor = new Date(start);
  do {
    const week = [];
    for (let i = 0; i < 7; i += 1) {
      week.push(`${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}-${pad(cursor.getDate())}`);
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  } while (cursor.getMonth() === month);
  return weeks;
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
