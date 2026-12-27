import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventStore, parseDate, eventStatus } from '../src/events.js';

test('data necesită fus orar și trebuie să fie în viitor', () => {
  assert.equal(parseDate('2027-01-15T19:00+02:00', 0), Date.parse('2027-01-15T17:00Z'));
  assert.throws(() => parseDate('2027-01-15T19:00', 0));
  assert.throws(() => parseDate('2020-01-01T00:00Z', Date.now()));
});
test('înscrieri fără duplicate și persistență', () => {
  const dir = mkdtempSync(join(tmpdir(), 'etc-events-'));
  try {
    const path = join(dir, 'events.json');
    const store = new EventStore(path);
    const event = store.create({ guildId: 'g', startsAt: 9999999999999 });
    store.changeAttendance(event, 'u', true);
    store.changeAttendance(event, 'u', true);
    assert.deepEqual(new EventStore(path).find(event.id, 'g').attendees, ['u']);
    store.changeAttendance(event, 'u', false);
    assert.deepEqual(event.attendees, []);
    assert.equal(store.find(event.id, 'other'), undefined);
    event.cancelled = true;
    assert.throws(() => store.changeAttendance(event, 'u', true));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('stări și reprogramare', () => {
  const dir = mkdtempSync(join(tmpdir(), 'etc-events-'));
  try {
    const store = new EventStore(join(dir, 'events.json'));
    const event = store.create({ guildId: 'g', startsAt: 2_000_000 });
    assert.equal(eventStatus(event, 0), 'Programat');
    assert.equal(eventStatus(event, 1_500_000), 'În curând');
    assert.equal(eventStatus(event, 2_000_000), 'Început');
    event.reminded = true;
    store.reschedule(event, 3_000_000, 1_000_000);
    assert.equal(event.reminded, false);
    assert.equal(new EventStore(store.path).find(event.id, 'g').startsAt, 3_000_000);
    assert.throws(() => store.reschedule(event, 0, 1_000_000));
    event.cancelled = true;
    assert.equal(eventStatus(event, 0), 'Anulat');
    assert.throws(() => store.reschedule(event, 4_000_000, 1_000_000));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
