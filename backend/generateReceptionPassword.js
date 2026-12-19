import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

if (!process.stdout.isTTY) throw new Error('Run privately in a local terminal.');
const password = randomBytes(24).toString('base64url');
const hash = await bcrypt.hash(password, 12);
console.log('Save this password in your password manager:', password);
console.log('Set RECEPTION_PASSWORD_HASH in Render to:', hash);
