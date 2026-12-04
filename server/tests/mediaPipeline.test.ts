import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import sharp from 'sharp';
import { PrismaClient } from '@prisma/client';

const THROWAWAY_ADMIN_URL = 'postgresql://wedding_admin:admin123@localhost:5432/wedding_saas';
const TEST_DB_NAME = 'invitehub_media_test';
const TEST_DB_URL =
  process.env.MEDIA_TEST_DATABASE_URL ||
  `postgresql://wedding_admin:admin123@localhost:5432/${TEST_DB_NAME}?schema=public`;

const STRONG_ACCESS = 'A1_test_access_secret_key_with_more_than_32_characters_0123456789';
const STRONG_REFRESH = 'B2_test_refresh_secret_key_with_more_than_32_characters_9876543210';
const PEPPER_V1 = 'pepper_media_test_0123456789abcdef';
const ENC_KEY_V1 = 'enc_key_media_test_0123456789abcdef01';

let tempUploadDir = '';
let testPrisma: PrismaClient;
let server: Server;
let baseUrl: string;
let hostToken = '';
let hostId = '';
let invitationId = '';
let mediaMods: {
  waitForMediaJob: typeof import('../src/lib/mediaProcessor').waitForMediaJob;
  getQuotas: typeof import('../src/modules/entitlements/quotaService').getQuotas;
};

function setupThrowawayDatabase(): void {
  const parsed = new URL(TEST_DB_URL);
  if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error(`REFUSING to run tests against non-local host: ${parsed.hostname}`);
  }
  execFileSync('psql', [THROWAWAY_ADMIN_URL, '-c', `DROP DATABASE IF EXISTS ${TEST_DB_NAME} WITH (FORCE);`], {
    stdio: 'pipe',
  });
  execFileSync('psql', [THROWAWAY_ADMIN_URL, '-c', `CREATE DATABASE ${TEST_DB_NAME};`], {
    stdio: 'pipe',
  });
  const serverDir = path.resolve(__dirname, '..');
  const prismaBin =
    [
      path.join(serverDir, 'node_modules/.bin/prisma'),
      path.resolve(serverDir, '../node_modules/.bin/prisma'),
    ].find((p) => fs.existsSync(p)) || 'prisma';
  execFileSync(prismaBin, ['migrate', 'deploy'], {
    cwd: serverDir,
    env: {
      ...process.env,
      DATABASE_URL: TEST_DB_URL,
      DIRECT_URL: TEST_DB_URL,
    },
    stdio: 'pipe',
  });
}

function uploadUrlToDiskPath(urlPath: string): string {
  const cleaned = urlPath.replace(/^\/uploads\//, '');
  return path.join(tempUploadDir, cleaned);
}

before(async () => {
  setupThrowawayDatabase();
  tempUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'invitehub-media-test-'));

  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.DATABASE_URL = TEST_DB_URL;
  process.env.DIRECT_URL = TEST_DB_URL;
  process.env.JWT_SECRET = STRONG_ACCESS;
  process.env.JWT_REFRESH_SECRET = STRONG_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
  process.env.HOUSEHOLD_CODE_PEPPER = PEPPER_V1;
  process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY = ENC_KEY_V1;
  process.env.HOUSEHOLD_CODE_KEY_VERSION = '1';
  process.env.UPLOAD_DIR = tempUploadDir;
  process.env.MAX_FILE_SIZE = String(10 * 1024 * 1024);

  const [envMod, jwtMod, mediaProcMod, quotaMod, prismaMod, appMod] = await Promise.all([
    import('../src/config/env'),
    import('../src/lib/jwt'),
    import('../src/lib/mediaProcessor'),
    import('../src/modules/entitlements/quotaService'),
    import('../src/lib/prisma'),
    import('../src/index'),
  ]);

  envMod.resetEnvCacheForTests();
  mediaMods = {
    waitForMediaJob: mediaProcMod.waitForMediaJob,
    getQuotas: quotaMod.getQuotas,
  };

  testPrisma = prismaMod.prisma;
  await testPrisma.$connect();

  const host = await testPrisma.user.create({
    data: {
      email: 'media-host@example.com',
      passwordHash: 'hash',
      name: 'Media Host',
    },
  });
  hostId = host.id;
  hostToken = jwtMod.generateAccessToken({ userId: host.id, email: host.email, role: 'HOST' });

  const ct = await testPrisma.contentType.create({
    data: { slug: 'wedding-media-test', name: 'Wedding' },
  });
  const arch = await testPrisma.templateArchetype.create({
    data: { componentKey: 'RoyalJaipurTemplate', displayName: 'Royal Jaipur', supportedSections: ['HERO_BANNER'] },
  });
  await testPrisma.templateArchetypeVersion.create({
    data: { archetypeId: arch.id, schemaVersion: 1, supportedSections: ['HERO_BANNER'], tokenSchemaJson: {} },
  });
  const ctVer = await testPrisma.contentTypeVersion.create({
    data: { contentTypeId: ct.id, schemaVersion: 1, fieldsSnapshotJson: [] },
  });
  const theme = await testPrisma.theme.create({
    data: {
      slug: 'royal-jaipur-media-test',
      name: 'Royal Jaipur',
      archetypeId: arch.id,
      archetypeSchemaVersion: 1,
      primaryContentTypeId: ct.id,
      features: [],
    },
  });
  const inv = await testPrisma.invitation.create({
    data: {
      userId: host.id,
      contentTypeId: ct.id,
      contentSchemaVersion: ctVer.schemaVersion,
      draftThemeId: theme.id,
      title: 'Aarav & Meera Media',
      slug: 'aarav-meera-media-test',
      status: 'DRAFT',
    },
  });
  invitationId = inv.id;

  const app = appMod.createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Bind failed');
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  if (testPrisma) {
    await testPrisma.$disconnect();
  }
  if (tempUploadDir && fs.existsSync(tempUploadDir)) {
    fs.rmSync(tempUploadDir, { recursive: true, force: true });
  }
  try {
    execFileSync('psql', [THROWAWAY_ADMIN_URL, '-c', `DROP DATABASE IF EXISTS ${TEST_DB_NAME} WITH (FORCE);`], {
      stdio: 'pipe',
    });
  } catch {
    // best-effort test cleanup
  }
});

test('Media Pipeline: Sharp EXIF/GPS strip + thumb/display/og variants + MIME spoof & oversize guards', async () => {
  // 1. Build a JPEG containing sensitive EXIF/GPS metadata
  const rawWithExif = await sharp({
    create: { width: 1800, height: 1200, channels: 3, background: { r: 170, g: 32, b: 55 } },
  })
    .jpeg({ quality: 88 })
    .withExif({
      IFD0: { Software: 'SensitiveCameraGPS' },
    })
    .toBuffer();

  const srcMeta = await sharp(rawWithExif).metadata();
  assert.ok(srcMeta.exif, 'Synthetic source JPEG must include EXIF before upload');

  const form = new FormData();
  form.append('type', 'gallery');
  form.append('caption', 'Palace Entry');
  form.append('file', new Blob([rawWithExif], { type: 'image/jpeg' }), 'palace.jpg');

  const res = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${hostToken}` },
    body: form,
  });
  assert.equal(res.status, 201);
  const body = (await res.json()) as any;
  assert.equal(body.asset.status, 'ready');
  assert.ok(body.asset.variants?.thumb?.url);
  assert.ok(body.asset.variants?.display?.url);
  assert.ok(body.asset.variants?.og?.url);
  assert.equal(body.asset.variants.thumb.width, 400);
  assert.equal(body.asset.variants.display.width, 1600);
  assert.equal(body.asset.variants.og.width, 1200);
  assert.equal(body.asset.variants.og.height, 630);

  // Verify EXIF was completely stripped from display & og outputs on disk
  for (const variantKey of ['thumb', 'display', 'og']) {
    const filePath = uploadUrlToDiskPath(body.asset.variants[variantKey].url);
    assert.ok(fs.existsSync(filePath), `Variant ${variantKey} file missing on disk: ${filePath}`);
    const outBuf = fs.readFileSync(filePath);
    const outMeta = await sharp(outBuf).metadata();
    assert.equal(outMeta.exif, undefined, `EXIF must be stripped in ${variantKey}`);
    assert.equal(outBuf.includes('SensitiveCameraGPS'), false, `Sensitive EXIF text leaked in ${variantKey}`);
  }

  // 2. MIME spoofing: send GIF magic bytes disguised as image/png
  const fakePng = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'binary');
  const spoofForm = new FormData();
  spoofForm.append('file', new Blob([fakePng], { type: 'image/png' }), 'spoof.png');
  const spoofRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${hostToken}` },
    body: spoofForm,
  });
  assert.ok(spoofRes.status === 400 || spoofRes.status === 415);

  // 3. Reject SVG uploads
  const svgForm = new FormData();
  svgForm.append('file', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], { type: 'image/svg+xml' }), 'bad.svg');
  const svgRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${hostToken}` },
    body: svgForm,
  });
  assert.equal(svgRes.status, 415);

  // 4. Reject declared > 50 MB video on signed-upload
  const overVideoRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/signed-upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hostToken}`,
    },
    body: JSON.stringify({
      filename: 'huge.mp4',
      mimeType: 'video/mp4',
      fileSize: 55 * 1024 * 1024,
      slot: 'video',
    }),
  });
  assert.equal(overVideoRes.status, 413);
});

test('Media Pipeline: Animated GIF converts to muted MP4 + poster via async job', async () => {
  const gifPath = path.join(tempUploadDir, 'synth-anim.gif');
  execFileSync('ffmpeg', [
    '-f', 'lavfi',
    '-i', 'testsrc=duration=0.4:size=64x64:rate=5',
    '-y', gifPath,
  ], { stdio: 'pipe' });
  const gifBuf = fs.readFileSync(gifPath);

  const form = new FormData();
  form.append('type', 'gallery');
  form.append('file', new Blob([gifBuf], { type: 'image/gif' }), 'celebration.gif');

  const upRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${hostToken}` },
    body: form,
  });
  assert.equal(upRes.status, 202);
  const upBody = (await upRes.json()) as any;
  assert.equal(upBody.asset.status, 'processing');
  const assetId = upBody.asset.mediaAssetId;

  await mediaMods.waitForMediaJob(assetId);

  const stRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/${assetId}/status`, {
    headers: { Authorization: `Bearer ${hostToken}` },
  });
  assert.equal(stRes.status, 200);
  const stBody = (await stRes.json()) as any;
  assert.equal(stBody.asset.status, 'ready');
  assert.ok(stBody.asset.variants?.mp4?.url);
  assert.ok(stBody.asset.variants?.poster?.url);
  assert.ok(fs.existsSync(uploadUrlToDiskPath(stBody.asset.variants.mp4.url)));
  assert.ok(fs.existsSync(uploadUrlToDiskPath(stBody.asset.variants.poster.url)));
});

test('Media Pipeline: Signed video upload -> ffprobe ready status, corrupt video failed status, quota rejection & orphan cleanup', async () => {
  const mp4Path = path.join(tempUploadDir, 'synth-vid.mp4');
  execFileSync('ffmpeg', [
    '-f', 'lavfi',
    '-i', 'testsrc=duration=1:size=320x240:rate=10',
    '-pix_fmt', 'yuv420p',
    '-y', mp4Path,
  ], { stdio: 'pipe' });
  const mp4Buf = fs.readFileSync(mp4Path);

  // Step 1: request signed upload
  const signRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/signed-upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hostToken}`,
    },
    body: JSON.stringify({
      filename: 'teaser.mp4',
      mimeType: 'video/mp4',
      fileSize: mp4Buf.length,
      slot: 'video',
    }),
  });
  assert.equal(signRes.status, 201);
  const signBody = (await signRes.json()) as any;
  assert.equal(signBody.method, 'PUT');
  assert.equal(signBody.status, 'processing');
  const videoAssetId = signBody.assetId;
  const attachmentId = signBody.attachmentId;

  // Step 2: PUT binary video to signed upload URL
  const putUrl = signBody.uploadUrl.startsWith('http') ? signBody.uploadUrl : `${baseUrl}${signBody.uploadUrl}`;
  const putRes = await fetch(putUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/mp4' },
    body: mp4Buf,
  });
  assert.equal(putRes.status, 202);

  await mediaMods.waitForMediaJob(videoAssetId);

  const stRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/${videoAssetId}/status`, {
    headers: { Authorization: `Bearer ${hostToken}` },
  });
  assert.equal(stRes.status, 200);
  const stBody = (await stRes.json()) as any;
  assert.equal(stBody.asset.status, 'ready');
  assert.equal(stBody.asset.width, 320);
  assert.equal(stBody.asset.height, 240);
  assert.ok(stBody.asset.durationSeconds > 0);
  assert.ok(stBody.asset.variants?.poster?.url);

  const mainVideoDiskPath = uploadUrlToDiskPath(stBody.asset.url);
  const posterDiskPath = uploadUrlToDiskPath(stBody.asset.variants.poster.url);
  assert.ok(fs.existsSync(mainVideoDiskPath));
  assert.ok(fs.existsSync(posterDiskPath));

  // Corrupt video upload -> status becomes 'failed'
  const signBadRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/signed-upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hostToken}`,
    },
    body: JSON.stringify({
      filename: 'corrupt.mp4',
      mimeType: 'video/mp4',
      fileSize: 64,
      slot: 'video',
    }),
  });
  assert.equal(signBadRes.status, 201);
  const signBadBody = (await signBadRes.json()) as any;
  // Valid ftyp magic header followed by corrupt garbage bytes so ffprobe fails async
  const corruptMp4 = Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]),
    crypto.randomBytes(52),
  ]);
  const badPutUrl = signBadBody.uploadUrl.startsWith('http') ? signBadBody.uploadUrl : `${baseUrl}${signBadBody.uploadUrl}`;
  const badPutRes = await fetch(badPutUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/mp4' },
    body: corruptMp4,
  });
  assert.equal(badPutRes.status, 202);
  await mediaMods.waitForMediaJob(signBadBody.assetId);

  const failedStRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/${signBadBody.assetId}/status`, {
    headers: { Authorization: `Bearer ${hostToken}` },
  });
  const failedStBody = (await failedStRes.json()) as any;
  assert.equal(failedStBody.asset.status, 'failed');
  assert.ok(failedStBody.asset.error);

  // Quota enforcement: tighten maxVideos to 2 temporarily via PlatformSetting and verify 3rd upload fails with 422 QUOTA_EXCEEDED
  const origQuotas = await mediaMods.getQuotas(testPrisma, { id: invitationId });
  await testPrisma.platformSetting.upsert({
    where: { key: 'quotas.standard' },
    update: { valueJson: { ...origQuotas, maxVideos: 2 } as any },
    create: { key: 'quotas.standard', valueJson: { ...origQuotas, maxVideos: 2 } as any },
  });

  const quotaRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/signed-upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hostToken}`,
    },
    body: JSON.stringify({
      filename: 'extra.mp4',
      mimeType: 'video/mp4',
      fileSize: mp4Buf.length,
      slot: 'video',
    }),
  });
  assert.equal(quotaRes.status, 422);
  const quotaErr = (await quotaRes.json()) as any;
  assert.equal(quotaErr.error, 'QUOTA_EXCEEDED');

  // Restore default quotas
  await testPrisma.platformSetting.upsert({
    where: { key: 'quotas.standard' },
    update: { valueJson: origQuotas as any },
    create: { key: 'quotas.standard', valueJson: origQuotas as any },
  });

  // Deleting media attachment removes both primary file and poster/variant files from disk
  const delRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/${attachmentId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${hostToken}` },
  });
  assert.equal(delRes.status, 200);
  assert.equal(fs.existsSync(mainVideoDiskPath), false, 'Primary video file must be deleted on removal');
  assert.equal(fs.existsSync(posterDiskPath), false, 'Poster variant file must be deleted on removal');
});

test('Media Pipeline: Signed direct upload supports ~8 MB MP3 audio and signed-upload/complete finalization', async () => {
  // Synthetic 8 MB MP3 with valid ID3v2 header (exceeds Vercel 4.5 MB limit, within 10 MB MAX_FILE_SIZE)
  const audioBuf = Buffer.alloc(8 * 1024 * 1024, 0);
  Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00', 'binary').copy(audioBuf, 0);

  const signRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/signed-upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hostToken}`,
    },
    body: JSON.stringify({
      filename: 'wedding-song.mp3',
      mimeType: 'audio/mpeg',
      fileSize: audioBuf.length,
      slot: 'audio',
    }),
  });
  assert.equal(signRes.status, 201);
  const signBody = (await signRes.json()) as any;
  assert.equal(signBody.method, 'PUT');
  assert.ok(signBody.uploadUrl);
  assert.ok(signBody.assetId);

  const putRes = await fetch(`${baseUrl}${signBody.uploadUrl}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'audio/mpeg' },
    body: audioBuf,
  });
  assert.equal(putRes.status, 200);
  const putBody = (await putRes.json()) as any;
  assert.equal(putBody.status, 'ready');
  assert.ok(putBody.url);

  const completeRes = await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/signed-upload/complete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hostToken}`,
    },
    body: JSON.stringify({ assetId: signBody.assetId }),
  });
  assert.equal(completeRes.status, 200);
  const completeBody = (await completeRes.json()) as any;
  assert.equal(completeBody.asset.status, 'ready');
  assert.equal(completeBody.asset.url, putBody.url);

  // Clean up test audio attachment
  await fetch(`${baseUrl}/api/host/invitations/${invitationId}/media/${signBody.attachmentId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${hostToken}` },
  });
});

