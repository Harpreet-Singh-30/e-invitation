import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { loadEnvConfig, resetEnvCacheForTests } from '../src/config/env';
import { isOriginAllowed } from '../src/config/cors';
import { generateAccessToken, verifyAccessToken, generateTokenPair, verifyRefreshToken } from '../src/lib/jwt';
import { validateUploadedMedia, MediaValidationError } from '../src/lib/mediaValidation';

const STRONG_ACCESS = 'A1_test_access_secret_key_with_more_than_32_characters_0123456789';
const STRONG_REFRESH = 'B2_test_refresh_secret_key_with_more_than_32_characters_9876543210';

let uploadTmpDir: string;
let server: Server;
let baseUrl: string;

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.JWT_SECRET = STRONG_ACCESS;
  process.env.JWT_REFRESH_SECRET = STRONG_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
  uploadTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'invitehub-uploads-'));
  fs.writeFileSync(path.join(uploadTmpDir, 'sample.txt'), 'safe-static-asset');
  process.env.UPLOAD_DIR = uploadTmpDir;
  resetEnvCacheForTests();

  const { createApp } = await import('../src/index');
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        throw new Error('Failed to bind ephemeral HTTP test server');
      }
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    if (!server) return resolve();
    server.close((err) => (err ? reject(err) : resolve()));
  });
  fs.rmSync(uploadTmpDir, { recursive: true, force: true });
});

test('Environment validation rejects missing, short, placeholder, and reused JWT secrets', () => {
  assert.throws(
    () =>
      loadEnvConfig({
        NODE_ENV: 'development',
        JWT_REFRESH_SECRET: STRONG_REFRESH,
      }),
    /JWT_SECRET/
  );

  assert.throws(
    () =>
      loadEnvConfig({
        NODE_ENV: 'production',
        JWT_SECRET: 'dev-secret-key-change-in-production',
        JWT_REFRESH_SECRET: STRONG_REFRESH,
        CORS_ORIGIN: 'https://invitehub.example',
      }),
    /placeholder secret/
  );

  assert.throws(
    () =>
      loadEnvConfig({
        NODE_ENV: 'production',
        JWT_SECRET: STRONG_ACCESS,
        JWT_REFRESH_SECRET: STRONG_ACCESS,
        CORS_ORIGIN: 'https://invitehub.example',
      }),
    /distinct/
  );

  assert.throws(
    () =>
      loadEnvConfig({
        NODE_ENV: 'production',
        JWT_SECRET: STRONG_ACCESS,
        JWT_REFRESH_SECRET: STRONG_REFRESH,
        CORS_ORIGIN: 'https://*.vercel.app',
      }),
    /Wildcard CORS origin/
  );
});

test('JWT signing & verification require configured secrets and round-trip tokens cleanly', () => {
  const pair = generateTokenPair({
    userId: '11111111-1111-4111-8111-111111111111',
    email: 'host@example.com',
    role: 'host',
    subscriptionTier: 'free',
  });
  const decodedAccess = verifyAccessToken(pair.accessToken);
  assert.equal(decodedAccess.email, 'host@example.com');
  assert.equal(decodedAccess.role, 'host');

  const decodedRefresh = verifyRefreshToken(pair.refreshToken);
  assert.equal(decodedRefresh.userId, '11111111-1111-4111-8111-111111111111');
  assert.throws(() => verifyAccessToken(pair.refreshToken), /INVALID_ACCESS_TOKEN/);
});

test('Strict CORS helper & HTTP endpoints block arbitrary .vercel.app origins', async () => {
  assert.equal(
    isOriginAllowed('https://evil-attacker.vercel.app', {
      CORS_ORIGINS: ['https://invitehub.example'],
      CORS_ALLOW_LOCALHOST: false,
    }),
    false
  );
  assert.equal(
    isOriginAllowed('null', {
      CORS_ORIGINS: ['https://invitehub.example'],
      CORS_ALLOW_LOCALHOST: true,
    }),
    false
  );
  assert.equal(
    isOriginAllowed('https://invitehub.example', {
      CORS_ORIGINS: ['https://invitehub.example'],
      CORS_ALLOW_LOCALHOST: false,
    }),
    true
  );

  const blockedRes = await fetch(`${baseUrl}/api/nonexistent`, {
    headers: { Origin: 'https://evil-attacker.vercel.app' },
  });
  assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);

  const allowedRes = await fetch(`${baseUrl}/api/nonexistent`, {
    headers: { Origin: 'https://invitehub.example' },
  });
  assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'https://invitehub.example');
  assert.equal(allowedRes.headers.get('access-control-allow-credentials'), 'true');
});

test('Media validation rejects SVG mime, SVG disguised as PNG, and spoofed binary signatures', () => {
  assert.throws(
    () =>
      validateUploadedMedia({
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
        mimeType: 'image/svg+xml',
        originalFilename: 'banner.svg',
      }),
    (err: unknown) => err instanceof MediaValidationError && err.statusCode === 415
  );

  assert.throws(
    () =>
      validateUploadedMedia({
        buffer: Buffer.from('<?xml version="1.0"?><svg onload="alert(1)"/>'),
        mimeType: 'image/png',
        originalFilename: 'disguised.png',
      }),
    (err: unknown) => err instanceof MediaValidationError && err.code === 'ACTIVE_MARKUP_DETECTED'
  );

  assert.throws(
    () =>
      validateUploadedMedia({
        buffer: Buffer.from('plain text masquerading as image'),
        mimeType: 'image/png',
        originalFilename: 'fake.png',
      }),
    (err: unknown) => err instanceof MediaValidationError && err.code === 'INVALID_FILE_SIGNATURE'
  );

  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const res = validateUploadedMedia({
    buffer: validPng,
    mimeType: 'image/png',
    originalFilename: 'photo.png',
  });
  assert.deepEqual(res, { mimeType: 'image/png', extension: '.png' });
});

test('HTTP media upload endpoint rejects SVG & spoofed markup uploads before reaching DB', async () => {
  const token = generateAccessToken({
    userId: '11111111-1111-4111-8111-111111111111',
    email: 'host@example.com',
    role: 'host',
  });

  const svgForm = new FormData();
  svgForm.append('file', new Blob(['<svg></svg>'], { type: 'image/svg+xml' }), 'evil.svg');
  const svgRes = await fetch(
    `${baseUrl}/api/host/invitations/11111111-1111-4111-8111-111111111112/media`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: svgForm,
    }
  );
  assert.equal(svgRes.status, 415);

  const spoofForm = new FormData();
  spoofForm.append('file', new Blob(['<svg onload="alert(1)">'], { type: 'image/png' }), 'evil.png');
  const spoofRes = await fetch(
    `${baseUrl}/api/host/invitations/11111111-1111-4111-8111-111111111112/media`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: spoofForm,
    }
  );
  assert.equal(spoofRes.status, 415);
  const spoofBody = (await spoofRes.json()) as { error: string };
  assert.equal(spoofBody.error, 'ACTIVE_MARKUP_DETECTED');
});

test('Static /uploads blocks .svg requests and enforces nosniff + sandbox CSP headers', async () => {
  const svgStaticRes = await fetch(`${baseUrl}/uploads/legacy.svg`);
  assert.equal(svgStaticRes.status, 403);

  const txtStaticRes = await fetch(`${baseUrl}/uploads/sample.txt`);
  assert.equal(txtStaticRes.status, 200);
  assert.equal(txtStaticRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(txtStaticRes.headers.get('content-security-policy'), "default-src 'none'; sandbox");
});

test('Admin routes block unauthenticated requests (401) and non-admin roles (403)', async () => {
  const unauthRes = await fetch(`${baseUrl}/api/admin/me`);
  assert.equal(unauthRes.status, 401);

  const hostToken = generateAccessToken({
    userId: '11111111-1111-4111-8111-111111111111',
    email: 'host@example.com',
    role: 'host',
  });
  const forbiddenRes = await fetch(`${baseUrl}/api/admin/me`, {
    headers: { Authorization: `Bearer ${hostToken}` },
  });
  assert.equal(forbiddenRes.status, 403);
});

