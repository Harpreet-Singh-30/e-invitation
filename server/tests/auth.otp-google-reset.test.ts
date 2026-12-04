import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { resetEnvCacheForTests } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { setMailSenderForTests, type EmailMessage } from '../src/lib/mailer';
import { setGoogleVerifierForTests } from '../src/routes/auth';

const STRONG_ACCESS = 'AuthTest_access_secret_key_with_more_than_32_characters_0123456789';
const STRONG_REFRESH = 'AuthTest_refresh_secret_key_with_more_than_32_characters_9876543210';

let server: Server;
let baseUrl: string;
const createdEmails: string[] = [];
const sentEmails: EmailMessage[] = [];

function trackEmail(prefix: string): string {
  const email = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@gmail.com`;
  createdEmails.push(email);
  return email;
}

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.JWT_SECRET = STRONG_ACCESS;
  process.env.JWT_REFRESH_SECRET = STRONG_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
  process.env.ENABLE_EMAIL_VERIFICATION = 'true';
  process.env.SMTP_HOST = 'smtp.gmail.com';
  process.env.SMTP_PORT = '465';
  process.env.SMTP_USER = 'noreply-test@gmail.com';
  process.env.SMTP_PASS = 'abcdefghijklmnop';
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
  resetEnvCacheForTests();

  setMailSenderForTests(async (msg) => {
    sentEmails.push(msg);
  });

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
  setMailSenderForTests(null);
  setGoogleVerifierForTests(null);
  if (createdEmails.length > 0) {
    await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
  }
  await prisma.$disconnect();
  await new Promise<void>((resolve, reject) => {
    if (!server) return resolve();
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

test('Auth config exposes OTP & Google Sign-In capabilities cleanly', async () => {
  const res = await fetch(`${baseUrl}/api/auth/config`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.emailOtpEnabled, true);
  assert.equal(data.emailDeliveryConfigured, true);
  assert.equal(data.googleEnabled, true);
  assert.equal(data.googleClientId, 'test-google-client-id.apps.googleusercontent.com');
});

test('Signup requires 6-digit email OTP, blocks premature login, limits failed attempts, and enforces resend cooldown', async () => {
  sentEmails.length = 0;
  const email = trackEmail('otp-flow');
  const password = 'StrongPassword1';

  // 1. Signup issues OTP without returning auth tokens
  const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'OTP Host', email, password }),
  });
  assert.equal(signupRes.status, 201);
  const signupData = await signupRes.json();
  assert.equal(signupData.requiresOtpVerification, true);
  assert.equal(signupData.email, email);
  assert.equal(signupData.accessToken, undefined);
  assert.equal(signupData.refreshToken, undefined);

  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, email);
  const otpMatch = sentEmails[0].subject.match(/(\d{6})/);
  assert.ok(otpMatch, 'OTP email subject must contain 6-digit OTP');
  const initialOtp = otpMatch[1];

  // 2. Password login before OTP verification fails with 403 EMAIL_NOT_VERIFIED
  const preVerifyLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(preVerifyLogin.status, 403);
  const preVerifyBody = await preVerifyLogin.json();
  assert.equal(preVerifyBody.error, 'EMAIL_NOT_VERIFIED');
  assert.equal(preVerifyBody.requiresOtpVerification, true);

  // 3. Immediate resend hits 30s cooldown
  const cooldownRes = await fetch(`${baseUrl}/api/auth/resend-signup-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  assert.equal(cooldownRes.status, 429);
  const cooldownBody = await cooldownRes.json();
  assert.equal(cooldownBody.error, 'OTP_RESEND_COOLDOWN');

  // 4. Five wrong OTP guesses lock out the active OTP
  const wrongOtp = initialOtp === '000000' ? '111111' : '000000';
  for (let i = 1; i <= 5; i += 1) {
    const failRes = await fetch(`${baseUrl}/api/auth/verify-signup-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp: wrongOtp }),
    });
    assert.equal(failRes.status, i < 5 ? 400 : 429);
  }

  // Even the old correct OTP cannot be used once attempts exhausted
  const staleValidRes = await fetch(`${baseUrl}/api/auth/verify-signup-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: initialOtp }),
  });
  assert.equal(staleValidRes.status, 400);

  // Backdate OTP createdAt by 35s to test valid resend + verification
  const userRow = await prisma.user.findUniqueOrThrow({ where: { email } });
  await prisma.authVerificationToken.updateMany({
    where: { userId: userRow.id, purpose: { startsWith: 'SIGNUP_OTP:' } },
    data: { createdAt: new Date(Date.now() - 35_000) },
  });

  const resendRes = await fetch(`${baseUrl}/api/auth/resend-signup-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  assert.equal(resendRes.status, 200);
  assert.equal(sentEmails.length, 2);
  const freshOtp = sentEmails[1].subject.match(/(\d{6})/)![1];

  // 5. Verify fresh OTP activates account & returns tokens
  const verifyRes = await fetch(`${baseUrl}/api/auth/verify-signup-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: freshOtp }),
  });
  assert.equal(verifyRes.status, 200);
  const verifyData = await verifyRes.json();
  assert.ok(verifyData.accessToken);
  assert.ok(verifyData.refreshToken);
  assert.equal(verifyData.user.emailVerified, true);

  // 6. Password login now succeeds & OTP replay is rejected
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loginRes.status, 200);

  const replayRes = await fetch(`${baseUrl}/api/auth/verify-signup-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: freshOtp }),
  });
  assert.equal(replayRes.status, 400);
});

test('Google Sign-In creates verified host accounts and verifies pending unverified accounts', async () => {
  const freshGoogleEmail = trackEmail('google-new');
  const pendingOtpEmail = trackEmail('google-merge');

  setGoogleVerifierForTests(async (credential) => {
    if (credential === 'valid_fresh_google_token_1234567890') {
      return { email: freshGoogleEmail, emailVerified: true, name: 'Google Bride' };
    }
    if (credential === 'valid_merge_google_token_1234567890') {
      return { email: pendingOtpEmail, emailVerified: true, name: 'Merged Host' };
    }
    if (credential === 'unverified_google_token_1234567890') {
      return { email: 'unverified@gmail.com', emailVerified: false, name: 'Unverified' };
    }
    throw new Error('INVALID_TOKEN');
  });

  // Unverified Google account rejected
  const unverifiedRes = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'unverified_google_token_1234567890' }),
  });
  assert.equal(unverifiedRes.status, 403);

  // Invalid Google credential rejected
  const badRes = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'tampered_google_token_1234567890' }),
  });
  assert.equal(badRes.status, 401);

  // Fresh Google user created & verified immediately
  const newRes = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'valid_fresh_google_token_1234567890' }),
  });
  assert.equal(newRes.status, 200);
  const newData = await newRes.json();
  assert.ok(newData.accessToken);
  assert.equal(newData.user.email, freshGoogleEmail);
  assert.equal(newData.user.emailVerified, true);

  // Create unverified OTP signup, then finish sign-in with matching verified Google identity
  const preSignup = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Pending Host', email: pendingOtpEmail, password: 'Password123' }),
  });
  assert.equal(preSignup.status, 201);

  const mergeRes = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'valid_merge_google_token_1234567890' }),
  });
  assert.equal(mergeRes.status, 200);
  const mergeData = await mergeRes.json();
  assert.equal(mergeData.user.emailVerified, true);

  const userInDb = await prisma.user.findUniqueOrThrow({ where: { email: pendingOtpEmail } });
  assert.ok(userInDb.emailVerifiedAt);
});

test('Forgot password sends single-use Gmail reset link and blocks token replay', async () => {
  sentEmails.length = 0;
  const email = trackEmail('pwd-reset');
  const originalPassword = 'OldPassword1';
  const updatedPassword = 'NewPassword9';

  setGoogleVerifierForTests(async () => ({
    email,
    emailVerified: true,
    name: 'Reset Tester',
  }));
  const gRes = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'valid_reset_setup_token_1234567890' }),
  });
  assert.equal(gRes.status, 200);

  // Set known password first via direct forgot -> reset, OR trigger forgot-password with verified Origin
  const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://invitehub.example',
    },
    body: JSON.stringify({ email }),
  });
  assert.equal(forgotRes.status, 200);
  assert.equal(sentEmails.length, 1);

  const urlMatch = sentEmails[0].text.match(/https:\/\/invitehub\.example\/reset-password\?token=([a-f0-9]+)/);
  assert.ok(urlMatch, 'Reset email must include verified origin /reset-password?token=... link');
  const rawToken = urlMatch[1];

  // Reset password
  const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: rawToken, password: updatedPassword }),
  });
  assert.equal(resetRes.status, 200);

  // Same reset token cannot be replayed
  const replayRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: rawToken, password: originalPassword }),
  });
  assert.equal(replayRes.status, 400);

  // New password logs in, wrong password fails
  const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: originalPassword }),
  });
  assert.equal(badLogin.status, 401);

  const okLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: updatedPassword }),
  });
  assert.equal(okLogin.status, 200);
});

test('Production environment rejects OTP signup & reset without Gmail SMTP credentials and leaks no dev secrets', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSmtpUser = process.env.SMTP_USER;
  const prevSmtpPass = process.env.SMTP_PASS;
  const prevPepper = process.env.HOUSEHOLD_CODE_PEPPER;
  const prevEncKey = process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY;

  process.env.NODE_ENV = 'production';
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  process.env.HOUSEHOLD_CODE_PEPPER = 'prod_test_pepper_at_least_16';
  process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY = 'prod_test_enc_key_at_least_32_characters';
  resetEnvCacheForTests();

  try {
    const email = trackEmail('prod-guard');
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Prod Guard', email, password: 'Password123' }),
    });
    assert.equal(signupRes.status, 503);
    const signupBody = await signupRes.json();
    assert.equal(signupBody.error, 'EMAIL_DELIVERY_NOT_CONFIGURED');
    assert.equal(signupBody._devOtp, undefined);

    const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    assert.equal(forgotRes.status, 503);
    const forgotBody = await forgotRes.json();
    assert.equal(forgotBody.error, 'EMAIL_DELIVERY_NOT_CONFIGURED');
    assert.equal(forgotBody._devResetUrl, undefined);

    const orphan = await prisma.user.findUnique({ where: { email } });
    assert.equal(orphan, null);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    process.env.SMTP_USER = prevSmtpUser;
    process.env.SMTP_PASS = prevSmtpPass;
    if (prevPepper === undefined) delete process.env.HOUSEHOLD_CODE_PEPPER;
    else process.env.HOUSEHOLD_CODE_PEPPER = prevPepper;
    if (prevEncKey === undefined) delete process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY;
    else process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY = prevEncKey;
    resetEnvCacheForTests();
  }
});
