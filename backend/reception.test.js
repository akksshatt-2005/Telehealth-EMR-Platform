import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loginDoctor } from './controllers/authController.js';

test('configured receptionist login enforces password and role in production', async () => {
  const email = 'desk@example.test';
  const password = 'synthetic test password';
  Object.assign(process.env, {
    NODE_ENV: 'production', ENABLE_DEMO_LOGIN: 'true',
    RECEPTION_EMAIL: email, RECEPTION_PASSWORD_HASH: await bcrypt.hash(password, 4),
    JWT_ACCESS_SECRET: 'isolated-test-secret-never-used-in-production'
  });
  const login = value => loginDoctor(
    { body: { email: email.toUpperCase(), password: value, role: 'DOCTOR' } },
    { status: code => ({ json: data => ({ code, ...data }) }) }, assert.fail
  );
  assert.equal((await login('reception123')).code, 401);
  const result = await login(password);
  assert.equal(result.code, 200);
  assert.equal(result.user.role, 'RECEPTIONIST');
  assert.equal(jwt.verify(result.token, process.env.JWT_ACCESS_SECRET).role, 'RECEPTIONIST');
  delete process.env.RECEPTION_PASSWORD_HASH;
  assert.equal((await login(password)).code, 503);
});
