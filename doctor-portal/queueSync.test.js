import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueueSync } from './src/queueSync.js';

const waiting = id => ({ id, status: 'WAITING' });

function setup(read) {
  const arrivals = [];
  const failures = [];
  const sync = createQueueSync({
    read, busy() {}, failed: err => failures.push(err),
    publish: (_, added) => arrivals.push(added.map(row => row.id))
  });
  return { sync, arrivals, failures };
}

test('opening the queue is quiet, each new waiting visit alerts once', async () => {
  const rows = [waiting(1)];
  const { sync, arrivals } = setup(async () => [...rows]);
  await sync.refresh();
  rows.push(waiting(2), { id: 3, status: 'COMPLETED' });
  await sync.notify({ action: 'CHECKED_IN', id: 2 });
  await sync.notify({ action: 'CHECKED_IN', id: 2 });
  await sync.refresh();
  assert.deepEqual(arrivals, [[], [2], [], []]);
});

test('several signals during a slow fetch cause one follow-up read', async () => {
  const first = Promise.withResolvers();
  let reads = 0;
  const { sync, arrivals } = setup(() => ++reads === 1 ? first.promise : [waiting(2)]);
  const done = sync.refresh();
  sync.notify({ action: 'CHECKED_IN', id: 2 });
  sync.refresh();
  assert.equal(reads, 1);
  first.resolve([]);
  await done;
  assert.deepEqual(arrivals, [[], [2]]);
  assert.equal(reads, 2);
});

test('polling recovers missed arrivals after outage and ignores a late response after logout', async () => {
  let read = () => [waiting(1)];
  const { sync, arrivals, failures } = setup(() => read());
  await sync.refresh();
  read = () => { throw new Error('offline'); };
  await sync.refresh();
  read = () => [waiting(1), waiting(2)];
  await sync.refresh();
  read = () => [waiting(3)];
  const pending = sync.refresh();
  sync.stop();
  await pending;
  assert.equal(failures.length, 1);
  assert.deepEqual(arrivals, [[], [2]]);
});
