import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { InvitationStatus } from '@prisma/client';
import { resetEnvCacheForTests } from '../src/config/env';
import {
  buildHtmlWithMeta,
  buildRobotsTxt,
  buildSitemapXml,
  escapeHtml,
  resolveRouteSeoMeta,
  sanitizeMetaImageUrl,
} from '../src/lib/seoMeta';

const STRONG_ACCESS = 'A1_test_access_secret_key_with_more_than_32_characters_0123456789';
const STRONG_REFRESH = 'B2_test_refresh_secret_key_with_more_than_32_characters_9876543210';

const SAMPLE_INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Static Default</title>
    <meta name="description" content="Default Desc">
    <meta name="robots" content="index, follow">
    <meta property="og:title" content="Static OG">
  </head>
  <body><div id="root"></div></body>
</html>`;

let tmpWebDist: string;
let server: Server;
let baseUrl: string;

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.JWT_SECRET = STRONG_ACCESS;
  process.env.JWT_REFRESH_SECRET = STRONG_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
  resetEnvCacheForTests();

  tmpWebDist = fs.mkdtempSync(path.join(os.tmpdir(), 'invitehub-dist-'));
  fs.writeFileSync(path.join(tmpWebDist, 'index.html'), SAMPLE_INDEX_HTML);

  const { createApp } = await import('../src/index');
  const app = createApp(undefined, { webDistDir: tmpWebDist });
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
  fs.rmSync(tmpWebDist, { recursive: true, force: true });
});

test('SEO helpers sanitize dangerous URLs and escape HTML attributes cleanly', () => {
  assert.equal(escapeHtml('<script>"alert"</script>'), '&lt;script&gt;&quot;alert&quot;&lt;/script&gt;');
  assert.equal(
    sanitizeMetaImageUrl('javascript:alert(1)', 'https://invitehub.example'),
    'https://invitehub.example/assets/social/social-banner.jpg'
  );
  assert.equal(
    sanitizeMetaImageUrl('/uploads/hero.jpg', 'https://invitehub.example'),
    'https://invitehub.example/uploads/hero.jpg'
  );

  const injected = buildHtmlWithMeta(SAMPLE_INDEX_HTML, {
    title: 'Aarav & Meera "Wedding"',
    description: 'Join us <Jaipur>',
    url: 'https://invitehub.example/i/aarav-meera',
    imageUrl: 'https://invitehub.example/uploads/hero.jpg',
    ogType: 'article',
    robots: 'noindex, nofollow',
  });

  assert.match(injected, /<title>Aarav &amp; Meera &quot;Wedding&quot;<\/title>/);
  assert.match(injected, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(injected, /<meta property="og:image" content="https:\/\/invitehub\.example\/uploads\/hero\.jpg">/);
  assert.doesNotMatch(injected, /Static Default/);
});

test('resolveRouteSeoMeta respects indexing defaults for published invitations, drafts, templates, and private routes', async () => {
  const stubPrisma = {
    invitation: {
      findUnique: async ({ where }: any) => {
        if (where.slug === 'private-wedding') {
          return {
            title: 'Kabir & Ananya',
            slug: 'private-wedding',
            status: InvitationStatus.PUBLISHED,
            deletedAt: null,
            tagline: 'Two hearts, one journey',
            welcomeMessage: null,
            allowSearchIndexing: false,
            customFieldsJson: { heroImageUrl: '/uploads/kabir.jpg' },
            publishedTheme: { previewImageUrl: '/uploads/theme.jpg' },
            draftTheme: null,
            mediaAssets: [],
            contentType: { name: 'Wedding' },
          };
        }
        if (where.slug === 'indexed-gala') {
          return {
            title: 'Annual Founders Gala',
            slug: 'indexed-gala',
            status: InvitationStatus.PUBLISHED,
            deletedAt: null,
            tagline: null,
            welcomeMessage: 'Public celebration.',
            allowSearchIndexing: true,
            customFieldsJson: {},
            publishedTheme: null,
            draftTheme: null,
            mediaAssets: [{ mediaAsset: { cdnUrl: 'https://cdn.example.com/gala.png' } }],
            contentType: { name: 'Corporate' },
          };
        }
        if (where.slug === 'secret-draft') {
          return {
            title: 'Unpublished Draft Secrets',
            slug: 'secret-draft',
            status: InvitationStatus.DRAFT,
            deletedAt: null,
            tagline: 'Do not leak this draft tagline',
            welcomeMessage: null,
            allowSearchIndexing: true,
            customFieldsJson: {},
            publishedTheme: null,
            draftTheme: null,
            mediaAssets: [],
            contentType: { name: 'Wedding' },
          };
        }
        return null;
      },
      findMany: async () => [{ slug: 'indexed-gala' }],
    },
    theme: {
      findFirst: async ({ where }: any) =>
        where.slug === 'imperial-burgundy'
          ? {
              name: 'Imperial Burgundy',
              slug: 'imperial-burgundy',
              description: 'Royal palace velvet grandeur.',
              previewImageUrl: '/uploads/imperial.jpg',
              primaryContentType: { name: 'Wedding' },
            }
          : null,
      findMany: async () => [{ slug: 'imperial-burgundy' }],
    },
  } as any;

  const priv = await resolveRouteSeoMeta(stubPrisma, '/i/private-wedding', 'https://invitehub.example');
  assert.equal(priv.robots, 'noindex, nofollow');
  assert.equal(priv.imageUrl, 'https://invitehub.example/uploads/kabir.jpg');
  assert.match(priv.title, /Kabir & Ananya/);

  const pubIdx = await resolveRouteSeoMeta(stubPrisma, '/i/indexed-gala', 'https://invitehub.example');
  assert.equal(pubIdx.robots, 'index, follow');
  assert.equal(pubIdx.imageUrl, 'https://cdn.example.com/gala.png');

  const draft = await resolveRouteSeoMeta(stubPrisma, '/i/secret-draft', 'https://invitehub.example');
  assert.equal(draft.robots, 'noindex, nofollow');
  assert.doesNotMatch(draft.title, /Secret/);
  assert.doesNotMatch(draft.description, /Do not leak/);

  const tmpl = await resolveRouteSeoMeta(stubPrisma, '/templates/imperial-burgundy', 'https://invitehub.example');
  assert.equal(tmpl.robots, 'index, follow');
  assert.match(tmpl.title, /Imperial Burgundy — Wedding Invitation Template/);

  const dash = await resolveRouteSeoMeta(stubPrisma, '/dashboard', 'https://invitehub.example');
  assert.equal(dash.robots, 'noindex, nofollow');

  const aboutMeta = await resolveRouteSeoMeta(stubPrisma, '/about', 'https://invitehub.example');
  assert.equal(aboutMeta.robots, 'index, follow');
  assert.equal(aboutMeta.url, 'https://invitehub.example/about');
  assert.match(aboutMeta.title, /About Studio/);

  const contactMeta = await resolveRouteSeoMeta(stubPrisma, '/contact', 'https://invitehub.example');
  assert.equal(contactMeta.robots, 'index, follow');
  assert.equal(contactMeta.url, 'https://invitehub.example/contact');
  assert.match(contactMeta.title, /Contact Us/);

  const robots = buildRobotsTxt('https://invitehub.example');
  assert.match(robots, /Disallow: \/admin\//);
  assert.match(robots, /Allow: \/about/);
  assert.match(robots, /Allow: \/contact/);
  assert.match(robots, /Sitemap: https:\/\/invitehub\.example\/sitemap\.xml/);

  const sitemap = await buildSitemapXml(stubPrisma, 'https://invitehub.example');
  assert.match(sitemap, /https:\/\/invitehub\.example\/templates\/imperial-burgundy/);
  assert.match(sitemap, /https:\/\/invitehub\.example\/i\/indexed-gala/);
  assert.match(sitemap, /https:\/\/invitehub\.example\/about/);
  assert.match(sitemap, /https:\/\/invitehub\.example\/contact/);
  assert.doesNotMatch(sitemap, /private-wedding/);
});

test('resolveRouteSeoMeta prioritizes customFieldsJson.settings.share_image and share_description', async () => {
  const stubPrisma = {
    invitation: {
      findUnique: async () => ({
        slug: 'og-settings-test',
        title: 'Riya & Aarav',
        tagline: 'Fallback tagline',
        welcomeMessage: 'Fallback welcome',
        status: InvitationStatus.PUBLISHED,
        deletedAt: null,
        expiresAt: null,
        allowSearchIndexing: true,
        customFieldsJson: {
          settings: {
            share_image: 'https://cdn.example.com/custom-og.jpg',
            share_description: 'Join us in Udaipur for our wedding celebrations.',
          },
          hero: {
            hero_photo: 'https://cdn.example.com/hero-fallback.jpg',
          },
        },
        publishedTheme: null,
        draftTheme: null,
        mediaAssets: [],
        contentType: { name: 'Wedding' },
      }),
    },
  } as any;

  const meta = await resolveRouteSeoMeta(stubPrisma, '/i/og-settings-test', 'https://invitehub.example');
  assert.equal(meta.imageUrl, 'https://cdn.example.com/custom-og.jpg');
  assert.equal(meta.description, 'Join us in Udaipur for our wedding celebrations.');
});

test('resolveRouteSeoMeta prefers JPEG variantsJson.og over WebP and emits WhatsApp image metadata', async () => {
  const preloadedInvitation = {
    slug: 'whatsapp-jpeg-test',
    title: 'Sunny & Mira',
    tagline: null,
    welcomeMessage: null,
    status: InvitationStatus.PUBLISHED,
    deletedAt: null,
    expiresAt: null,
    allowSearchIndexing: false,
    customFieldsJson: {
      settings: {
        share_image: 'https://cdn.example.com/invitations/abc/photo-display.webp',
      },
    },
    publishedTheme: null,
    draftTheme: null,
    mediaAssets: [
      {
        slot: 'settings',
        mediaAsset: {
          cdnUrl: 'https://cdn.example.com/invitations/abc/photo-display.webp',
          mimeType: 'image/webp',
          variantsJson: {
            og: {
              url: 'https://cdn.example.com/invitations/abc/photo-og.jpg',
              mimeType: 'image/jpeg',
              width: 1200,
              height: 630,
            },
          },
        },
      },
    ],
    contentType: { name: 'Wedding' },
  };

  let dbCalled = false;
  const stubPrisma = {
    invitation: {
      findUnique: async () => {
        dbCalled = true;
        return null;
      },
    },
  } as any;

  const meta = await resolveRouteSeoMeta(stubPrisma, '/i/whatsapp-jpeg-test', 'https://invitehub.example', {
    preloadedInvitation,
  });
  assert.equal(dbCalled, false);
  assert.equal(meta.imageUrl, 'https://cdn.example.com/invitations/abc/photo-og.jpg');
  assert.equal(meta.imageType, 'image/jpeg');
  assert.equal(meta.imageWidth, 1200);
  assert.equal(meta.imageHeight, 630);

  const html = buildHtmlWithMeta(
    '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><script src="/app.js"></script></head><body></body></html>',
    meta
  );
  assert.match(html, /<meta property="og:image:type" content="image\/jpeg">/);
  assert.match(html, /<meta property="og:image:width" content="1200">/);
  assert.match(html, /<meta property="og:image:height" content="630">/);
  assert.ok(html.indexOf('og:image') < html.indexOf('<script src="/app.js">'));
});

test('resolveRouteSeoMeta retries transient pooler disconnects so WhatsApp OG metadata still resolves', async () => {
  let calls = 0;
  const flakyPrisma = {
    invitation: {
      findUnique: async () => {
        calls += 1;
        if (calls === 1) {
          const err: any = new Error("Can't reach database server");
          err.code = 'P1001';
          throw err;
        }
        return {
          slug: 'trending-wed',
          title: 'Trending Wedding',
          tagline: 'Warm celebrations in Jaipur',
          welcomeMessage: null,
          status: InvitationStatus.PUBLISHED,
          deletedAt: null,
          expiresAt: null,
          allowSearchIndexing: false,
          customFieldsJson: {
            settings: {
              share_image: '/images/royal-jaipur/hero-couple.jpg',
            },
          },
          publishedTheme: null,
          draftTheme: null,
          mediaAssets: [],
          contentType: { name: 'Wedding' },
        };
      },
    },
  } as any;

  const meta = await resolveRouteSeoMeta(flakyPrisma, '/i/trending-wed', 'https://invitehub.example');
  assert.equal(calls, 2);
  assert.match(meta.title, /Trending Wedding/);
  assert.equal(meta.imageUrl, 'https://invitehub.example/images/royal-jaipur/hero-couple.jpg');
});

test('Express HTTP serves OG meta & X-Robots-Tag headers alongside robots.txt and sitemap.xml', async () => {
  const inviteHtmlRes = await fetch(`${baseUrl}/i/sample-invite`);
  assert.equal(inviteHtmlRes.status, 200);
  assert.equal(inviteHtmlRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  const inviteHtml = await inviteHtmlRes.text();
  assert.match(inviteHtml, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(inviteHtml, /<meta property="og:title"/);

  const marketHtmlRes = await fetch(`${baseUrl}/templates`);
  assert.equal(marketHtmlRes.status, 200);
  assert.equal(marketHtmlRes.headers.get('x-robots-tag'), 'index, follow');
  const marketHtml = await marketHtmlRes.text();
  assert.match(marketHtml, /52\+ Luxury Digital Invitation Templates/);

  const aboutHtmlRes = await fetch(`${baseUrl}/about`);
  assert.equal(aboutHtmlRes.status, 200);
  assert.equal(aboutHtmlRes.headers.get('x-robots-tag'), 'index, follow');
  assert.match(await aboutHtmlRes.text(), /About Studio/);

  const contactHtmlRes = await fetch(`${baseUrl}/contact`);
  assert.equal(contactHtmlRes.status, 200);
  assert.equal(contactHtmlRes.headers.get('x-robots-tag'), 'index, follow');
  assert.match(await contactHtmlRes.text(), /Studio Support/);

  const robotsRes = await fetch(`${baseUrl}/robots.txt`);
  assert.equal(robotsRes.status, 200);
  const robotsBody = await robotsRes.text();
  assert.match(robotsBody, /User-agent: \*/);

  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
  assert.equal(sitemapRes.status, 200);
  const sitemapBody = await sitemapRes.text();
  assert.match(sitemapBody, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
});

