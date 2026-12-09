import { useEffect, useState } from 'react';
import {
  buildWhatsAppChatUrl,
  DEFAULT_SUPPORT_WHATSAPP_NUMBER,
  formatMinorCurrency,
  normalizeWhatsAppDigits,
  SUPPORT_WHATSAPP_SETTING_KEY,
  validateWhatsAppNumberInput,
} from '@invitehub/shared';
import { MessageCircle } from 'lucide-react';
import { api } from '../../lib/api';

interface Props {
  onNotify: (msg: string) => void;
}

/** Admin Platform Settings editor for WhatsApp support, GST, switch fees, reservation TTL, RSVP limits, and SEO posture. */
export default function AdminSettingsPanel({ onNotify }: Props) {
  const [settings, setSettings] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSettings = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get('/api/admin/settings');
      const rows = res.data.settings || [];
      setSettings(rows);
      const map: Record<string, any> = {};
      for (const s of rows) {
        map[s.key] = s.valueJson;
      }
      if (!map[SUPPORT_WHATSAPP_SETTING_KEY]) {
        map[SUPPORT_WHATSAPP_SETTING_KEY] = DEFAULT_SUPPORT_WHATSAPP_NUMBER;
      }
      setDrafts(map);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Unable to load platform settings for your role.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const handleSave = async (key: string) => {
    try {
      setSavingKey(key);
      let val = drafts[key];
      let description: string | undefined;
      if (
        key === 'tax.gst_rate_bps' ||
        key === 'credits.free_lateral_swap_allowance' ||
        key === 'credits.post_allowance_switch_fee_minor' ||
        key === 'checkout.reservation_ttl_minutes' ||
        key === 'rsvp.public_max_guests_per_party' ||
        key === 'media.max_video_bytes' ||
        key === 'influencer.min_withdrawal_minor'
      ) {
        val = Number(val);
      } else if (key === SUPPORT_WHATSAPP_SETTING_KEY) {
        const check = validateWhatsAppNumberInput(String(val ?? ''));
        if (!check.ok) {
          onNotify(check.message);
          return;
        }
        val = check.value;
        description = 'Public WhatsApp support number used across template catalog CTAs and the floating chat button';
      }
      await api.put(`/api/admin/settings/${encodeURIComponent(key)}`, {
        valueJson: val,
        ...(description ? { description } : {}),
      });
      onNotify(`Saved setting ${key}`);
      void loadSettings();
    } catch (err: any) {
      onNotify(err.response?.data?.message || `Failed to save setting ${key}`);
    } finally {
      setSavingKey(null);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-xs text-slate-400">Loading platform settings...</div>;
  }

  const whatsappValue = String(drafts[SUPPORT_WHATSAPP_SETTING_KEY] ?? DEFAULT_SUPPORT_WHATSAPP_NUMBER);
  const whatsappPreviewUrl = buildWhatsAppChatUrl({ number: whatsappValue });
  const otherSettings = settings.filter((s) => s.key !== SUPPORT_WHATSAPP_SETTING_KEY);

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Highlighted Support & Sales WhatsApp Configuration Card */}
      <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-xl">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-300">
              <MessageCircle className="w-4 h-4" />
            </span>
            <p className="font-bold text-emerald-200 text-sm">Support &amp; Lead WhatsApp Number</p>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-950/70 text-emerald-300 border border-emerald-500/20">
              {SUPPORT_WHATSAPP_SETTING_KEY}
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
            Controls every &ldquo;Chat with us on WhatsApp&rdquo; button on the Templates Catalog and the floating bottom-right WhatsApp button. Enter a 10-digit Indian number (default <span className="font-mono text-emerald-300">6284716328</span>) or full international digits.
          </p>
          <p className="text-[11px] text-emerald-300/90 mt-1.5 font-mono break-all">
            Active link target: https://wa.me/{normalizeWhatsAppDigits(whatsappValue)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="text"
            aria-label="Support WhatsApp Number"
            data-testid="admin-whatsapp-number-input"
            value={whatsappValue}
            onChange={(e) => setDrafts({ ...drafts, [SUPPORT_WHATSAPP_SETTING_KEY]: e.target.value })}
            placeholder={DEFAULT_SUPPORT_WHATSAPP_NUMBER}
            className="w-48 px-3 py-2 bg-slate-950 border border-emerald-500/40 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
          />
          <button
            type="button"
            data-testid="admin-whatsapp-save-btn"
            disabled={savingKey === SUPPORT_WHATSAPP_SETTING_KEY}
            onClick={() => handleSave(SUPPORT_WHATSAPP_SETTING_KEY)}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold rounded-lg text-xs cursor-pointer"
          >
            {savingKey === SUPPORT_WHATSAPP_SETTING_KEY ? 'Saving...' : 'Save Number'}
          </button>
          <a
            href={whatsappPreviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-lg border border-emerald-500/30 bg-slate-950/60 hover:bg-slate-900 text-emerald-200 text-xs font-semibold"
          >
            Test Link
          </a>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800 overflow-hidden">
        {otherSettings.map((s) => {
          const val = drafts[s.key];
          const isBool = typeof s.valueJson === 'boolean';
          const isTaxMode = s.key === 'tax.default_mode';
          const isNum = typeof s.valueJson === 'number';
          return (
            <div key={s.key} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="max-w-xl">
                <p className="font-mono font-bold text-amber-300 text-xs">{s.key}</p>
                <p className="text-xs text-slate-400 mt-1">{s.description || 'Platform runtime setting'}</p>
                {s.key === 'credits.post_allowance_switch_fee_minor' && Number.isFinite(Number(val)) && (
                  <p className="text-[11px] text-emerald-400 mt-0.5">
                    Formatted INR value: {formatMinorCurrency(Number(val), 'INR')}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isBool ? (
                  <select
                    value={String(Boolean(val))}
                    onChange={(e) => setDrafts({ ...drafts, [s.key]: e.target.value === 'true' })}
                    className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                  >
                    <option value="true">true (Enabled)</option>
                    <option value="false">false (Disabled)</option>
                  </select>
                ) : isTaxMode ? (
                  <select
                    value={String(val || 'TAX_INCLUSIVE')}
                    onChange={(e) => setDrafts({ ...drafts, [s.key]: e.target.value })}
                    className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                  >
                    <option value="TAX_INCLUSIVE">TAX_INCLUSIVE</option>
                    <option value="TAX_EXCLUSIVE">TAX_EXCLUSIVE</option>
                  </select>
                ) : (
                  <input
                    type={isNum ? 'number' : 'text'}
                    value={val ?? ''}
                    onChange={(e) => setDrafts({ ...drafts, [s.key]: e.target.value })}
                    className="w-40 px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white font-mono"
                  />
                )}
                <button
                  onClick={() => handleSave(s.key)}
                  className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

