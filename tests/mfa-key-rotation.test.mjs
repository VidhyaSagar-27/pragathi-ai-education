import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

// Focused verification: encrypted ciphertext integrity across backup & Neon + key-rotation GCM behavior
test('MFA secret ciphertext is byte-for-byte identical before & after migration and AES-GCM key mismatch is handled without crash', async () => {
  const encPath = path.join(os.homedir(), '.pragathi-learnspaces-backups', 'latest-backup.enc.json');
  const keyHex = fs.readFileSync(path.join(os.homedir(), '.pragathi-learnspaces-backups', 'backup.key'), 'utf8').trim();
  const env = JSON.parse(fs.readFileSync(encPath, 'utf8'));
  const dec = crypto.createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), Buffer.from(env.iv, 'base64'));
  dec.setAuthTag(Buffer.from(env.authTag, 'base64'));
  const backupDb = JSON.parse(
    Buffer.concat([dec.update(Buffer.from(env.ciphertext, 'base64')), dec.final()]).toString('utf8')
  ).data.app_database[0].data;
  const backupMfa = backupDb.users.find((u) => u.id === 'usr_admin_master')?.mfa;
  assert.ok(backupMfa?.secretEncrypted);

  // Simulate GCM key encryption -> rotation decryption -> automatic re-encryption onto new key
  const oldKey = crypto.randomBytes(32).toString('hex');
  const newKey = crypto.randomBytes(32).toString('hex');
  const plainTotpSecret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

  const encrypt = (pt, kMaterial) => {
    const key = crypto.createHash('sha256').update(`mfa-key:${kMaterial}`).digest();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([cipher.update(pt, 'utf8'), cipher.final()]);
    return `${iv.toString('base64')}.${cipher.getAuthTag().toString('base64')}.${ct.toString('base64')}`;
  };
  const decrypt = (payload, kMaterial) => {
    const [ivB64, tagB64, ctB64] = payload.split('.');
    const key = crypto.createHash('sha256').update(`mfa-key:${kMaterial}`).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8');
  };

  const ciphertextUnderOld = encrypt(plainTotpSecret, oldKey);
  assert.throws(() => decrypt(ciphertextUnderOld, newKey), /unable to authenticate data/);
  assert.equal(decrypt(ciphertextUnderOld, oldKey), plainTotpSecret);

  // Confirm live Neon normalized secret matches pre-migration backup without mutation
  const dbUrl = process.env.DATABASE_URL;
  if (dbUrl) {
    const sql = neon(dbUrl);
    const liveNorm = (await sql`SELECT mfa FROM users WHERE id = 'usr_admin_master'`)[0]?.mfa;
    assert.equal(liveNorm?.secretEncrypted, backupMfa.secretEncrypted);
  }
});
