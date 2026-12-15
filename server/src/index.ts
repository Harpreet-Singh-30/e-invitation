import crypto from 'node:crypto';
import express, { Express, Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { FORBIDDEN_UPLOAD_EXTENSIONS } from '@invitehub/shared';
import { prisma, isTransientDbError, withDbRetry } from './lib/prisma';
import { getEnvConfig, EnvConfig } from './config/env';
import { createCorsOptions, isOriginAllowed } from './config/cors';
import { MediaValidationError } from './lib/mediaValidation';
import { DomainError } from './modules/common/errors';
import {
  buildHtmlWithMeta,
  buildRobotsTxt,
  buildSitemapXml,
  resolveRouteSeoMeta,
} from './lib/seoMeta';
import { renderInvitationGateHtml } from './lib/gateHtml';
import { generateGateCookieToken, hashGuestToken, verifyGateCookieToken, verifyPreviewToken } from './lib/jwt';
import { getBrandingPolicy, isInvitationExpired } from './modules/entitlements/quotaService';
import { PgRateLimitStore, purgeExpiredRateLimitEntries } from './lib/pgRateLimitStore';
import { assertPublicTablesRlsEnabled } from './lib/rlsCheck';
import { EntitlementStatus, InvitationStatus, VisibilityMode } from '@prisma/client';

import authRoutes from './routes/auth';
import invitationRoutes from './routes/invitations';
import adminRoutes from './routes/admin';
import partnerRoutes from './routes/partner';
import publicInvitationRoutes from './routes/publicInvitations';
import webhookRoutes from './routes/webhooks';
import { expireStaleCheckouts } from './modules/checkout/checkoutService';

async function testDatabaseConnection() {
  try {
    await prisma.$connect();
    console.log('✅ Database connected successfully');
  } catch (error: any) {
    console.warn('⚠️ Initial database connection check note:', error?.message || error);
  }
}

function readCookieFromHeader(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      const rawVal = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return undefined;
}

/** Construct and configure the hardened InviteHub Express application. */
export function createApp(
  env: EnvConfig = getEnvConfig(),
  options?: { webDistDir?: string }
): Express {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  if (!process.env.VERCEL && env.NODE_ENV !== 'test') {
    void testDatabaseConnection();
  }
  if (env.NODE_ENV !== 'test' && process.env.SKIP_RLS_CHECK !== '1') {
    void assertPublicTablesRlsEnabled(prisma)
      .then(({ totalTables }) => {
        console.log(`✅ Startup RLS check passed (${totalTables} public tables protected)`);
      })
      .catch((err) => {
        console.error('❌ Startup RLS check failed:', err?.message || err);
        if (!process.env.VERCEL) {
          process.exit(1);
        }
      });
  }

  // ============================================================================
  // SECURITY MIDDLEWARE
  // ============================================================================

  app.use(
    helmet({
      contentSecurityPolicy:
        env.NODE_ENV === 'production'
          ? {
              directives: {
                defaultSrc: ["'self'"],
                scriptSrc: [
                  "'self'",
                  "'unsafe-inline'",
                  'https://accounts.google.com',
                  'https://checkout.razorpay.com',
                  'https://js.stripe.com',
                ],
                styleSrc: ["'self'", "'unsafe-inline'", 'https:'],
                fontSrc: ["'self'", 'https:', 'data:'],
                imgSrc: ["'self'", 'https:', 'data:', 'blob:'],
                mediaSrc: ["'self'", 'https:', 'data:', 'blob:'],
                connectSrc: ["'self'", 'https:'],
                frameSrc: [
                  "'self'",
                  'https://accounts.google.com',
                  'https://www.youtube.com',
                  'https://www.youtube-nocookie.com',
                  'https://checkout.razorpay.com',
                  'https://api.razorpay.com',
                  'https://js.stripe.com',
                  'https://maps.google.com',
                  'https://www.google.com',
                ],
                objectSrc: ["'none'"],
              },
            }
          : false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );

  const corsOptions = createCorsOptions(env);
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  // ============================================================================
  // OPTIONAL PROTOTYPE BASIC AUTH (EXEMPTS WEBHOOKS & HEALTH CHECKS)
  // ============================================================================

  const basicAuthActive = Boolean(
    env.NODE_ENV !== 'test' && env.BASIC_AUTH_USER && env.BASIC_AUTH_PASS
  );

  if (basicAuthActive && env.BASIC_AUTH_USER && env.BASIC_AUTH_PASS) {
    const expectedUserHash = crypto.createHash('sha256').update(env.BASIC_AUTH_USER).digest();
    const expectedPassHash = crypto.createHash('sha256').update(env.BASIC_AUTH_PASS).digest();
    const protoCookieName = 'ih_proto_auth';
    const protoCookieToken = crypto
      .createHmac('sha256', env.JWT_SECRET)
      .update(`proto:${env.BASIC_AUTH_USER}:${env.BASIC_AUTH_PASS}`)
      .digest('hex');
    const protoCookieTokenBuf = Buffer.from(protoCookieToken, 'utf8');

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (
        req.method === 'OPTIONS' ||
        req.path === '/healthz' ||
        req.path === '/api/healthz' ||
        req.path === '/api/webhooks/razorpay' ||
        req.path.startsWith('/api/webhooks/')
      ) {
        return next();
      }

      // Allow authenticated API requests that already passed Basic Auth via signed HttpOnly cookie,
      // preventing Authorization: Bearer <jwt> from clobbering Authorization: Basic <creds>.
      const cookieVal = readCookieFromHeader(req.headers.cookie, protoCookieName);
      if (cookieVal) {
        const cookieBuf = Buffer.from(cookieVal, 'utf8');
        if (
          cookieBuf.length === protoCookieTokenBuf.length &&
          crypto.timingSafeEqual(cookieBuf, protoCookieTokenBuf)
        ) {
          return next();
        }
      }

      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Basic ')) {
        try {
          const decoded = Buffer.from(authHeader.slice(6).trim(), 'base64').toString('utf8');
          const sepIdx = decoded.indexOf(':');
          if (sepIdx !== -1) {
            const suppliedUser = decoded.slice(0, sepIdx);
            const suppliedPass = decoded.slice(sepIdx + 1);
            const userHash = crypto.createHash('sha256').update(suppliedUser).digest();
            const passHash = crypto.createHash('sha256').update(suppliedPass).digest();
            if (
              crypto.timingSafeEqual(userHash, expectedUserHash) &&
              crypto.timingSafeEqual(passHash, expectedPassHash)
            ) {
              res.cookie(protoCookieName, protoCookieToken, {
                httpOnly: true,
                sameSite: 'lax',
                secure: env.NODE_ENV === 'production',
                path: '/',
                maxAge: 7 * 24 * 60 * 60 * 1000,
              });
              return next();
            }
          }
        } catch {
          // Fall through to 401 challenge
        }
      }

      res.setHeader('WWW-Authenticate', 'Basic realm="InviteHub Prototype", charset="UTF-8"');
      res.setHeader('Cache-Control', 'private, no-store');
      return res.status(401).send('Authentication required');
    });
  }

  // ============================================================================
  // GATEWAY WEBHOOKS (RAW BODY REQUIRED BEFORE JSON PARSER)
  // ============================================================================

  app.use('/api/webhooks', webhookRoutes);

  // ============================================================================
  // BODY PARSING
  // ============================================================================

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  // ============================================================================
  // RATE LIMITING
  // ============================================================================

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? 500 : 400,
    store: new PgRateLimitStore('api:'),
    message: { error: 'Too many requests, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? 100 : 15,
    store: new PgRateLimitStore('auth:'),
    message: { error: 'Too many authentication attempts, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
  });

  // ============================================================================
  // FILE UPLOADS (STRICT STATIC HEADERS & SVG BLOCK)
  // ============================================================================

  const uploadsPath =
    env.UPLOAD_DIR ||
    (process.env.VERCEL ? '/tmp/uploads' : path.join(process.cwd(), 'uploads'));

  try {
    if (!fs.existsSync(uploadsPath)) {
      fs.mkdirSync(uploadsPath, { recursive: true });
    }
  } catch {
    // Read-only serverless filesystem
  }

  app.use('/uploads', (req: Request, res: Response, next: NextFunction) => {
    const ext = path.extname(req.path).toLowerCase();
    if ((FORBIDDEN_UPLOAD_EXTENSIONS as readonly string[]).includes(ext)) {
      return res.status(403).json({
        error: 'FORBIDDEN_MEDIA_TYPE',
        message: 'Serving active markup or SVG uploads is prohibited',
      });
    }
    return next();
  });

  app.use(
    '/uploads',
    express.static(uploadsPath, {
      maxAge: env.NODE_ENV === 'production' ? '365d' : 0,
      immutable: env.NODE_ENV === 'production',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    })
  );

  // ============================================================================
  // HEALTH CHECK
  // ============================================================================

  const handleHealthz = async (_req: Request, res: Response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        environment: env.NODE_ENV,
        database: 'connected',
      });
    } catch {
      res.status(503).json({
        status: 'error',
        timestamp: new Date().toISOString(),
        environment: env.NODE_ENV,
        database: 'disconnected',
      });
    }
  };
  app.get('/healthz', handleHealthz);
  app.get('/api/healthz', handleHealthz);

  // ============================================================================
  // API ROUTES
  // ============================================================================

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/host/invitations', apiLimiter, invitationRoutes);
  app.use('/api/partner', apiLimiter, partnerRoutes);
  app.use('/api/admin', apiLimiter, adminRoutes);
  app.use('/api/public', apiLimiter, publicInvitationRoutes);

  app.use('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not found',
      message: `API endpoint ${req.method} ${req.path} not found`,
    });
  });

  // ============================================================================
  // SEO CRAWLER ENDPOINTS & DYNAMIC OG / WHATSAPP PREVIEW SPA SERVING
  // ============================================================================

  const resolveRequestOrigin = (req: Request): string => {
    const host = req.get('host') || `localhost:${env.PORT}`;
    return `${req.protocol}://${host}`;
  };

  app.get('/robots.txt', (req: Request, res: Response) => {
    res.type('text/plain').send(buildRobotsTxt(resolveRequestOrigin(req)));
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const xml = await buildSitemapXml(prisma, resolveRequestOrigin(req));
    res.type('application/xml').send(xml);
  });

  const handleInvitationSsr = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = req.params.slug;
      if (!slug || slug.toLowerCase() === 'new') return next();

      const previewToken = typeof req.query.previewToken === 'string' ? req.query.previewToken : null;
      if (previewToken) {
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        try {
          verifyPreviewToken(previewToken);
          return next();
        } catch {
          return next();
        }
      }

      const inv = await withDbRetry(() =>
        prisma.invitation.findUnique({
          where: { slug },
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            deletedAt: true,
            visibilityMode: true,
            language: true,
            expiresAt: true,
            tagline: true,
            welcomeMessage: true,
            allowSearchIndexing: true,
            customFieldsJson: true,
            publishedThemeId: true,
            draftThemeId: true,
            publishedTheme: { select: { previewImageUrl: true } },
            draftTheme: { select: { previewImageUrl: true } },
            contentType: { select: { name: true } },
            mediaAssets: {
              orderBy: { orderIndex: 'asc' },
              take: 50,
              select: {
                slot: true,
                mediaAsset: { select: { cdnUrl: true, mimeType: true, variantsJson: true } },
              },
            },
            entitlements: {
              where: { status: EntitlementStatus.ACTIVE },
              select: { id: true, themeId: true },
            },
          },
        })
      );

      if (!inv || inv.deletedAt || inv.status !== InvitationStatus.PUBLISHED || isInvitationExpired(inv)) {
        return next();
      }

      const activeThemeId = inv.publishedThemeId || inv.draftThemeId;
      const activeEnt = Array.isArray(inv.entitlements)
        ? inv.entitlements.some((ent) => ent.themeId === activeThemeId)
        : Boolean(
            await withDbRetry(() =>
              prisma.invitationEntitlement.findFirst({
                where: {
                  invitationId: inv.id,
                  themeId: activeThemeId,
                  status: EntitlementStatus.ACTIVE,
                },
                select: { id: true },
              })
            )
          );
      if (!activeEnt) return next();

      res.locals.preloadedInvitation = inv;
      res.locals.isPublicOpenInvitation = inv.visibilityMode === VisibilityMode.PUBLIC_LINK;

      const guestTokenParam = typeof req.query.guest === 'string' ? req.query.guest.trim() : null;
      if (guestTokenParam) {
        const party = await prisma.guestParty.findFirst({
          where: { invitationId: inv.id, tokenHash: hashGuestToken(guestTokenParam) },
          select: { id: true },
        });
        if (party) {
          const shortHash = require('node:crypto').createHash('sha256').update(inv.id).digest('hex').slice(0, 12);
          const cookieVal = generateGateCookieToken({
            invitationId: inv.id,
            slug: inv.slug,
            visibilityMode: inv.visibilityMode,
            guestPartyId: party.id,
          });
          res.cookie(`ih_gate_${shortHash}`, cookieVal, {
            httpOnly: true,
            sameSite: 'lax',
            secure: env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 60 * 60 * 1000,
            path: '/',
          });
          res.setHeader('Referrer-Policy', 'no-referrer');
          res.setHeader('Cache-Control', 'private, no-store');
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
          return res.redirect(302, `/i/${encodeURIComponent(inv.slug)}`);
        }
      }

      if (inv.visibilityMode !== VisibilityMode.PUBLIC_LINK) {
        const shortHash = require('node:crypto').createHash('sha256').update(inv.id).digest('hex').slice(0, 12);
        const cookieToken = req.cookies?.[`ih_gate_${shortHash}`];
        const gateSession = verifyGateCookieToken(cookieToken);
        if (!gateSession || gateSession.invitationId !== inv.id) {
          const branding = await getBrandingPolicy(prisma);
          res.setHeader('Referrer-Policy', 'no-referrer');
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
          res.setHeader('Cache-Control', 'private, no-store');
          return res.status(200).type('html').send(
            renderInvitationGateHtml({
              slug: inv.slug,
              visibilityMode: inv.visibilityMode,
              language: inv.language,
              brandName: branding.brandName,
            })
          );
        }
      }
      return next();
    } catch {
      return next();
    }
  };

  app.get('/i/:slug', handleInvitationSsr);
  app.get('/invites/:slug', handleInvitationSsr);

  const webBuildPath = options?.webDistDir || path.join(__dirname, '../../web/dist');
  if (fs.existsSync(webBuildPath)) {
    app.use(
      '/assets',
      express.static(path.join(webBuildPath, 'assets'), {
        maxAge: env.NODE_ENV === 'production' ? '365d' : 0,
        immutable: env.NODE_ENV === 'production',
      })
    );
    app.use(
      express.static(webBuildPath, {
        index: false,
        maxAge: env.NODE_ENV === 'production' ? '7d' : 0,
      })
    );

    const htmlPath = path.join(webBuildPath, 'index.html');
    let cachedBaseHtml: string | null = null;

    app.get('*', async (req: Request, res: Response) => {
      if (!fs.existsSync(htmlPath)) {
        return res.status(503).send('Service unavailable - frontend not built');
      }
      if (!cachedBaseHtml) {
        cachedBaseHtml = fs.readFileSync(htmlPath, 'utf8');
      }
      const isPreview = Boolean(req.query.previewToken || req.query.preview);
      const meta = await resolveRouteSeoMeta(prisma, req.path, resolveRequestOrigin(req), {
        isPreview,
        preloadedInvitation: res.locals.preloadedInvitation,
      });
      res.setHeader('X-Robots-Tag', meta.robots);
      if (basicAuthActive) {
        res.setHeader('Cache-Control', 'private, no-store');
      } else if (!isPreview && res.locals.isPublicOpenInvitation && !req.query.guest) {
        res.removeHeader('Vary');
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
      } else {
        res.setHeader('Vary', 'User-Agent');
      }
      return res.type('html').send(buildHtmlWithMeta(cachedBaseHtml, meta));
    });
  } else {
    let cachedRemoteHtml: string | null = null;
    app.get('*', async (req: Request, res: Response) => {
      if (process.env.VERCEL === '1' || env.NODE_ENV === 'production') {
        try {
          const origin = resolveRequestOrigin(req);
          const isPreview = Boolean(req.query.previewToken || req.query.preview);
          const [htmlText, meta] = await Promise.all([
            cachedRemoteHtml
              ? Promise.resolve(cachedRemoteHtml)
              : fetch(`${origin}/index.html`, {
                  headers: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
                    ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
                    : undefined,
                }).then(async (upstream) => {
                  if (!upstream.ok) return null;
                  const body = await upstream.text();
                  cachedRemoteHtml = body;
                  return body;
                }),
            resolveRouteSeoMeta(prisma, req.path, origin, {
              isPreview,
              preloadedInvitation: res.locals.preloadedInvitation,
            }),
          ]);
          if (htmlText) {
            res.setHeader('X-Robots-Tag', meta.robots);
            if (basicAuthActive) {
              res.setHeader('Cache-Control', 'private, no-store');
            } else if (!isPreview && res.locals.isPublicOpenInvitation && !req.query.guest) {
              res.removeHeader('Vary');
              res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
            } else {
              res.setHeader('Vary', 'User-Agent');
            }
            return res.type('html').send(buildHtmlWithMeta(htmlText, meta));
          }
        } catch {
          // Fall through to 503 if remote shell cannot be loaded
        }
      }
      res.status(503).send(`
        <html>
          <head><title>Development Mode</title></head>
          <body style="font-family: system-ui; padding: 2rem; max-width: 600px; margin: 0 auto;">
            <h1>Development Mode</h1>
            <p>The frontend has not been built yet. API server is running at <code>http://localhost:${env.PORT}</code>.</p>
          </body>
        </html>
      `);
    });
  }

  // ============================================================================
  // ERROR HANDLING
  // ============================================================================

  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not found',
      message: 'The requested resource was not found',
      path: req.path,
    });
  });

  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && isOriginAllowed(origin, env)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }

    if (err instanceof DomainError) {
      return res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      });
    }

    if (err instanceof MediaValidationError) {
      return res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
      });
    }

    if (err instanceof multer.MulterError) {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({
        error: err.code,
        message: err.message,
      });
    }

    console.error('❌ Unhandled error:', err);

    if (isTransientDbError(err)) {
      return res.status(503).json({
        error: 'DATABASE_UNAVAILABLE',
        message: 'Database connection is temporarily busy or waking up. Please try again in a few seconds.',
      });
    }

    if (err.constructor?.name?.includes('Prisma')) {
      const code = (err as { code?: string }).code;
      return res.status(500).json({
        error: 'DATABASE_ERROR',
        message: code ? `Database request failed (${code}).` : 'A database error occurred. Please try again.',
      });
    }

    return res.status(500).json({
      error: 'Internal server error',
      message: env.NODE_ENV === 'development' ? err.message : 'An unexpected error occurred',
    });
  });

  return app;
}

let app: Express;
let env: EnvConfig | null = null;
try {
  env = getEnvConfig();
  app = createApp(env);
} catch (err: any) {
  if (!process.env.VERCEL) {
    throw err;
  }
  console.error('❌ Vercel server initialization failed:', err?.message || err);
  const fallbackApp = express();
  fallbackApp.use((_req: Request, res: Response) => {
    res.status(500).json({
      error: 'SERVER_MISCONFIGURED',
      message: err?.message || 'Server failed to initialize',
    });
  });
  app = fallbackApp;
}

if (require.main === module && !process.env.VERCEL && env) {
  const expiryTimer =
    env.NODE_ENV !== 'test'
      ? setInterval(() => {
          void expireStaleCheckouts(prisma).catch((err) => {
            console.error('⚠️ Stale checkout expiry sweep failed:', err);
          });
        }, 5 * 60 * 1000)
      : null;
  expiryTimer?.unref();

  const rateLimitSweepTimer =
    env.NODE_ENV !== 'test'
      ? setInterval(() => {
          void purgeExpiredRateLimitEntries(prisma).catch((err) => {
            console.error('⚠️ Rate limit entry sweep failed:', err);
          });
        }, 60 * 60 * 1000)
      : null;
  rateLimitSweepTimer?.unref();

  process.on('SIGTERM', async () => {
    if (expiryTimer) clearInterval(expiryTimer);
    if (rateLimitSweepTimer) clearInterval(rateLimitSweepTimer);
    console.log('SIGTERM received, shutting down gracefully...');
    await prisma.$disconnect();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    if (expiryTimer) clearInterval(expiryTimer);
    if (rateLimitSweepTimer) clearInterval(rateLimitSweepTimer);
    console.log('\nSIGINT received, shutting down gracefully...');
    await prisma.$disconnect();
    process.exit(0);
  });

  app.listen(env.PORT, () => {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🚀 InviteHub SaaS Platform');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`✅ Server:      http://localhost:${env.PORT}`);
    console.log(`✅ Environment: ${env.NODE_ENV}`);
    console.log(`✅ CORS:        ${env.CORS_ORIGINS.join(', ') || (env.CORS_ALLOW_LOCALHOST ? 'localhost only (dev)' : 'none configured')}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  });
}

export default app;
