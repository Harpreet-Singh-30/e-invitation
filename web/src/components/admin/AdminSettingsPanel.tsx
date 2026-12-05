import { useEffect, useState } from 'react';
import { formatMinorCurrency } from '@invitehub/shared';
import { api } from '../../lib/api';

interface Props {
  onNotify: (msg: string) => void;
}

/** Admin Platform Settings editor for GST, switch fees, reservation TTL, RSVP limits, and SEO posture. */
export default function AdminSettingsPanel({ onNotify }: Props) {
  const [settings, setSettings] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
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
      let val = drafts[key];
      if (
        key === 'tax.gst_rate_bps' ||
        key === 'credits.free_lateral_swap_allowance' ||
        key === 'credits.post_allowance_switch_fee_minor' ||
        key === 'checkout.reservation_ttl_minutes' ||
        key === 'rsvp.public_max_guests_per_party'
      ) {
        val = Number(val);
      }
      await api.put(`/api/admin/settings/${encodeURIComponent(key)}`, { valueJson: val });
      onNotify(`Saved setting ${key}`);
      void loadSettings();
    } catch (err: any) {
      onNotify(err.response?.data?.message || `Failed to save setting ${key}`);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-xs text-slate-400">Loading platform settings...</div>;
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800 overflow-hidden">
        {settings.map((s) => {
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

