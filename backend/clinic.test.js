import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import offline from './routes/offlinePrescriptionRoutes.js';
import medicines from './routes/medicineRoutes.js';
import analytics from './routes/analyticsRoutes.js';
import queue from './routes/opdQueueRoutes.js';
import { verifyPaymentSignature, handleWebhook } from './controllers/paymentController.js';

process.env.NODE_ENV = 'production';
process.env.JWT_ACCESS_SECRET = 'ephemeral-test-only';
delete process.env.RAZORPAY_WEBHOOK_SECRET;

test('clinic middleware limits access without blocking reception at unrelated routes', async t => {
  const app = express();
  app.use(offline, medicines, analytics, queue);
  // A sentinel below the queue middleware avoids any database calls.
  app.get('/opd/probe', (_, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  async function status(path, role) {
    const token = jwt.sign({ role }, process.env.JWT_ACCESS_SECRET);
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return response.status;
  }
  assert.equal(await status('/opd/probe', 'RECEPTIONIST'), 204);
  assert.equal(await status('/opd/probe', 'PATIENT'), 403);
  assert.equal(await status('/medicines', 'RECEPTIONIST'), 403);
  assert.equal(await status('/doctor/analytics/overview', 'RECEPTIONIST'), 403);
});

test('production rejects simulated checkout and an unconfigured webhook', async () => {
  const res = { status: code => ({ json: () => code }) };
  const body = { razorpay_order_id: 'order_mock_test', razorpay_payment_id: 'pay_mock_test', razorpay_signature: 'sim_sig_test' };
  assert.equal(await verifyPaymentSignature({ body }, res, assert.fail), 400);
  assert.equal(await handleWebhook({ headers: {} }, res, assert.fail), 503);
});
