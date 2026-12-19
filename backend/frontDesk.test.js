import assert from 'node:assert/strict';
import test from 'node:test';

// Run only against an empty, migrated local desk_test database.
test('concurrent reception check-ins, fee confirmation and stale cancellation', {
  skip: !process.env.DESK_TEST_URL
}, async () => {
  const url = new URL(process.env.DESK_TEST_URL);
  assert.equal(url.pathname, '/desk_test');
  assert.equal(url.hostname, 'localhost');
  process.env.DATABASE_URL = process.env.DESK_TEST_URL;
  const api = await import('./controllers/opdQueueController.js');
  const call = (name, body = {}, id) => api[name](
    { app: { get: () => null }, body, params: { id }, query: {} },
    { status: code => ({ json: data => ({ code, ...data }) }) }
  );
  const check = patientName => call('checkInPatient', {
    patientName, patientAge: '30', feeStatus: 'PENDING', feeAmount: 350
  });
  await api.ensureOpdQueueTable();
  assert.deepEqual((await call('getOpdQueue')).queue, []);
  const visits = await Promise.all(['A', 'B', 'A', 'C'].map(check));
  assert.deepEqual(visits.map(v => v.code).sort(), [200, 201, 201, 201]);
  assert.equal(visits[0].item.id, visits[2].item.id);
  const { queue } = await call('getOpdQueue');
  assert.deepEqual(queue.map(v => v.token_number), [1, 2, 3]);
  assert.equal(new Set(queue.map(v => v.reference_id)).size, 3);
  const { id } = queue[0];
  assert.equal((await call('updateQueueStatus', { feeAmount: -20 }, id)).code, 400);
  const paid = await call('updateQueueStatus', {
    feeStatus: 'PAID', paymentMode: 'UPI', feeAmount: 350
  }, id);
  assert.equal(paid.item.payment_mode, 'UPI');
  assert.equal(Number(paid.item.fee_amount), 350);
  await call('updateQueueStatus', { status: 'IN_CONSULTATION' }, id);
  assert.equal((await call('deleteQueueItem', {}, id)).code, 409);
  assert.equal((await call('deleteQueueItem', {}, queue[1].id)).code, 200);
  assert.equal((await call('deleteQueueItem', {}, queue[1].id)).code, 409);
});
