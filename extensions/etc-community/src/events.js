import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

export function parseDate(value, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))
    throw new Error('Folosește o dată ISO cu fus orar, de exemplu 2027-01-15T19:00+02:00.');
  const date = Date.parse(value);
  if (!Number.isFinite(date) || date <= now) throw new Error('Data trebuie să fie validă și în viitor.');
  return date;
}

export function eventStatus(event, now = Date.now()) {
  if (event.cancelled) return 'Anulat';
  if (event.startsAt <= now) return 'Început';
  if (event.startsAt - now <= 15 * 60_000) return 'În curând';
  return 'Programat';
}

export class EventStore {
  constructor(path) {
    this.path = path;
    this.events = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
  }
  save() {
    mkdirSync(dirname(this.path), { recursive: true });
    writeFileSync(this.path + '.tmp', JSON.stringify(this.events, null, 2));
    renameSync(this.path + '.tmp', this.path);
  }
  create(fields) {
    const event = { ...fields, id: randomUUID(), attendees: [], cancelled: false, reminded: false };
    this.events.push(event);
    this.save();
    return event;
  }
  find(id, guildId) {
    return this.events.find(e => e.id === id && e.guildId === guildId);
  }
  changeAttendance(event, userId, join, now = Date.now()) {
    if (event.cancelled || event.startsAt <= now) throw new Error('Evenimentul nu mai acceptă înscrieri.');
    if (join && !event.attendees.includes(userId)) event.attendees.push(userId);
    if (!join) event.attendees = event.attendees.filter(id => id !== userId);
    this.save();
  }
  reschedule(event, startsAt, now = Date.now()) {
    if (event.cancelled || event.startsAt <= now) throw new Error('Evenimentul nu mai poate fi reprogramat.');
    if (!Number.isFinite(startsAt) || startsAt <= now) throw new Error('Data trebuie să fie în viitor.');
    event.startsAt = startsAt;
    event.reminded = false;
    this.save();
  }
}
