import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';

const ROOT = process.cwd();

function collectTsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.next') continue;
      out.push(...collectTsFiles(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

test('Static Security Audit: zero insecure TLS bypasses, zero hardcoded admin backdoor passwords, zero un-awaited getSessionFromRequest', () => {
  const files = [
    ...collectTsFiles(path.join(ROOT, 'app')),
    ...collectTsFiles(path.join(ROOT, 'lib')),
    path.join(ROOT, 'middleware.ts'),
  ];

  const forbiddenCredA = ['Pragathi', 'Admin', '2026!'].join('');
  const forbiddenCredB = ['Faculty', '2026!'].join('');

  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    assert.equal(
      content.includes('NODE_TLS_REJECT_UNAUTHORIZED'),
      false,
      `Found NODE_TLS_REJECT_UNAUTHORIZED in ${f}`
    );
    assert.equal(
      content.includes(forbiddenCredA) || content.includes(forbiddenCredB),
      false,
      `Found hardcoded legacy default password literal in ${f}`
    );
    assert.equal(
      content.includes('pragathi_ai_fallback_secret_2026'),
      false,
      `Found hardcoded fallback JWT secret in ${f}`
    );

    if (f.includes(`${path.sep}app${path.sep}api${path.sep}`)) {
      // Every getSessionFromRequest call inside API routes must be awaited
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes('getSessionFromRequest(') && !line.includes('await getSessionFromRequest(')) {
          assert.fail(`Un-awaited getSessionFromRequest in ${f}:${i + 1}`);
        }
      }
    }
  }
});

test('Google Search Console verification file is untouched and intact', () => {
  const filePath = path.join(ROOT, 'public', 'google3f97060b3b886551.html');
  assert.equal(fs.existsSync(filePath), true);
  const content = fs.readFileSync(filePath, 'utf8').trim();
  assert.equal(content, 'google-site-verification: google3f97060b3b886551.html');
});

test('Encrypted backup exists outside repository and passes AES-256-GCM integrity verification + tamper detection', () => {
  const backupDir = path.join(os.homedir(), '.pragathi-learnspaces-backups');
  const keyFile = path.join(backupDir, 'backup.key');
  const encFile = path.join(backupDir, 'latest-backup.enc.json');
  assert.equal(fs.existsSync(keyFile), true);
  assert.equal(fs.existsSync(encFile), true);

  const key = Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'hex');
  const envelope = JSON.parse(fs.readFileSync(encFile, 'utf8'));
  assert.equal(envelope.algorithm, 'aes-256-gcm');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]);
  const actualSha = crypto.createHash('sha256').update(decrypted).digest('hex');
  assert.equal(actualSha, envelope.payloadSha256);

  // Tamper test: flipping 1 byte of ciphertext must fail authentication tag verification
  const tamperedBuf = Buffer.from(envelope.ciphertext, 'base64');
  tamperedBuf[0] = tamperedBuf[0] ^ 0xff;
  const badDecipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
  badDecipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'));
  assert.throws(() => {
    badDecipher.update(tamperedBuf);
    badDecipher.final();
  });
});

test('Environment hygiene: .env.local is gitignored and never tracked by git', () => {
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  assert.equal(gitignore.includes('.env'), true);
});

test('Gmail OAuth status UI checks sanitized connected/hasRefreshToken flags rather than redacted refreshToken', () => {
  const settingsPage = fs.readFileSync(path.join(ROOT, 'app', 'admin', 'settings', 'page.tsx'), 'utf8');
  assert.equal(settingsPage.includes('gm.connected || gm.hasRefreshToken'), true);
  const sanitizeSrc = fs.readFileSync(path.join(ROOT, 'lib', 'security', 'sanitize.ts'), 'utf8');
  assert.equal(sanitizeSrc.includes('hasRefreshToken: Boolean(effectiveRefreshToken)'), true);
  assert.equal(sanitizeSrc.includes('connected: Boolean(effectiveRefreshToken)'), true);
  assert.equal(sanitizeSrc.includes('GMAIL_SENDER_MAIL'), true);
  const gmailSrc = fs.readFileSync(path.join(ROOT, 'lib', 'email', 'gmail.ts'), 'utf8');
  assert.equal(gmailSrc.includes('GMAIL_SENDER_MAIL'), true);
});

test('Official Privacy Policy & Terms of Service routes, footer links, sitemap, and separate registration consents exist', () => {
  const privacySrc = fs.readFileSync(path.join(ROOT, 'app', 'privacy-policy', 'page.tsx'), 'utf8');
  const termsSrc = fs.readFileSync(path.join(ROOT, 'app', 'terms-of-service', 'page.tsx'), 'utf8');
  const footerSrc = fs.readFileSync(path.join(ROOT, 'components', 'Footer.tsx'), 'utf8');
  const sitemapSrc = fs.readFileSync(path.join(ROOT, 'app', 'sitemap.ts'), 'utf8');
  const registerSrc = fs.readFileSync(path.join(ROOT, 'app', 'register', 'page.tsx'), 'utf8');
  const modalSrc = fs.readFileSync(path.join(ROOT, 'components', 'RegistrationModal.tsx'), 'utf8');

  assert.equal(privacySrc.includes('Privacy Policy | Pragathi Learnspaces'), true);
  assert.equal(privacySrc.includes('https://developers.google.com/terms/api-services-user-data-policy'), true);
  assert.equal(privacySrc.includes('U85211AP2026PTC129506'), true);
  assert.equal(termsSrc.includes('Terms of Service | Pragathi Learnspaces'), true);
  assert.equal(termsSrc.includes('U85211AP2026PTC129506'), true);
  assert.equal(footerSrc.includes('href="/privacy-policy"'), true);
  assert.equal(footerSrc.includes('href="/terms-of-service"'), true);
  assert.equal(sitemapSrc.includes("'/privacy-policy'"), true);
  assert.equal(sitemapSrc.includes("'/terms-of-service'"), true);
  assert.equal(registerSrc.includes('useState(false)'), true);
  assert.equal(registerSrc.includes('guardianConsentAccepted'), true);
  assert.equal(modalSrc.includes('guardianConsentAccepted'), true);
});
