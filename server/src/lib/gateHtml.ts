import { VisibilityMode } from '@prisma/client';
import { getUiStrings } from '@invitehub/shared';
import { escapeHtml } from './seoMeta';

/**
 * Render an isolated curtain-matched HTML gate page before any private invitation data is sent.
 * Contains ZERO private names, dates, photos, or household details.
 */
export function renderInvitationGateHtml(input: {
  slug: string;
  visibilityMode: VisibilityMode;
  language?: string | null;
  brandName?: string;
}): string {
  const strings = getUiStrings(input.language, input.brandName);
  const safeSlug = escapeHtml(input.slug);
  const isCodeOnly = input.visibilityMode === VisibilityMode.GUEST_TOKEN_ONLY;
  const promptText = isCodeOnly ? strings['gate.codePrompt'] : strings['gate.passwordPrompt'];

  return `<!DOCTYPE html>
<html lang="${escapeHtml(input.language || 'en')}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(strings['gate.passwordTitle'])} | ${escapeHtml(input.brandName || 'InviteHub')}</title>
  <style>
    :root { --accent:#6E2336; --deep:#3A0D18; --gold:#C9A66B; --gold-lt:#EAD39E; --cream:#FBF7F2; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body {
      min-height:100vh; display:flex; align-items:center; justify-content:center; padding:1.5rem;
      background:radial-gradient(circle at 50% 35%, #5C1A2B 0%, var(--deep) 78%);
      color:var(--cream); font-family: Georgia, 'Times New Roman', serif;
    }
    .gate-card {
      width:100%; max-width:440px; padding:2.5rem 2rem; border-radius:20px; text-align:center;
      background:rgba(42, 10, 19, 0.92); border:1px solid rgba(201, 166, 107, 0.35);
      box-shadow:0 24px 60px rgba(0, 0, 0, 0.45);
    }
    .seal {
      width:64px; height:64px; margin:0 auto 1.25rem; border-radius:999px;
      border:1px solid rgba(201, 166, 107, 0.55); display:flex; align-items:center; justify-content:center;
      color:var(--gold-lt); font-size:1.5rem; background:rgba(201, 166, 107, 0.08);
    }
    h1 { font-size:1.65rem; font-weight:600; color:var(--gold-lt); margin-bottom:0.65rem; letter-spacing:0.03em; }
    p.sub { font-family: system-ui, -apple-system, sans-serif; font-size:0.9rem; line-height:1.55; color:rgba(251,247,242,0.8); margin-bottom:1.6rem; }
    input {
      width:100%; padding:0.85rem 1rem; border-radius:999px; border:1px solid rgba(201,166,107,0.45);
      background:rgba(255,255,255,0.06); color:#fff; font-size:1rem; text-align:center; outline:none;
      font-family: system-ui, -apple-system, sans-serif; letter-spacing:0.08em; margin-bottom:0.9rem;
    }
    input:focus { border-color:var(--gold-lt); background:rgba(255,255,255,0.1); }
    button {
      width:100%; padding:0.9rem 1.25rem; border-radius:999px; border:none; cursor:pointer;
      background:linear-gradient(135deg, #EAD39E 0%, #C9A66B 100%); color:#2B0A12;
      font-family: system-ui, -apple-system, sans-serif; font-weight:700; font-size:0.85rem;
      letter-spacing:0.12em; text-transform:uppercase;
    }
    button:disabled { opacity:0.6; cursor:not-allowed; }
    .err {
      margin-top:0.9rem; font-family: system-ui, -apple-system, sans-serif;
      font-size:0.82rem; color:#FCA5A5; min-height:1.1rem;
    }
  </style>
</head>
<body>
  <main class="gate-card">
    <div class="seal" aria-hidden="true">&#10022;</div>
    <h1>${escapeHtml(strings['gate.passwordTitle'])}</h1>
    <p class="sub">${escapeHtml(promptText)}</p>
    <form id="gate-form" autocomplete="off">
      <input id="gate-secret" type="${isCodeOnly ? 'text' : 'password'}" required placeholder="${isCodeOnly ? 'XXXX-XXXX' : '••••••••'}" />
      <button id="gate-btn" type="submit">${escapeHtml(strings['gate.unlockBtn'])}</button>
      <div id="gate-err" class="err" role="alert"></div>
    </form>
  </main>
  <script>
    (function () {
      var form = document.getElementById('gate-form');
      var input = document.getElementById('gate-secret');
      var errEl = document.getElementById('gate-err');
      var btn = document.getElementById('gate-btn');
      var slug = ${JSON.stringify(safeSlug)};
      var invalidMsg = ${JSON.stringify(strings['gate.invalidError'])};
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        errEl.textContent = '';
        btn.disabled = true;
        fetch('/api/public/invitations/' + encodeURIComponent(slug) + '/gate/verify', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ secret: input.value.trim() })
        })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (!res.ok) {
            errEl.textContent = (res.d && res.d.message) || invalidMsg;
            btn.disabled = false;
            return;
          }
          window.location.reload();
        })
        .catch(function () {
          errEl.textContent = invalidMsg;
          btn.disabled = false;
        });
      });
    })();
  </script>
</body>
</html>`;
}

