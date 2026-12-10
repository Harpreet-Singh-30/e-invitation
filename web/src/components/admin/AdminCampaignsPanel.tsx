import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

interface Props {
  onNotify: (msg: string) => void;
}

/** Admin Promotions & Coupon Codes management panel. */
export default function AdminCampaignsPanel({ onNotify }: Props) {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create campaign form
  const [campName, setCampName] = useState('');
  const [campDiscountValue, setCampDiscountValue] = useState('1500');
  const [campDays, setCampDays] = useState('14');

  // Create coupon form
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT'>('PERCENTAGE');
  const [couponValue, setCouponValue] = useState('1000');
  const [couponMaxUses, setCouponMaxUses] = useState('100');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [cRes, kRes] = await Promise.all([
        api.get('/api/admin/campaigns'),
        api.get('/api/admin/coupons'),
      ]);
      setCampaigns(cRes.data.campaigns || []);
      setCoupons(kRes.data.coupons || []);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Unable to load campaigns and coupons for your role.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const now = new Date();
      const ends = new Date(now.getTime() + Number(campDays || 14) * 86400_000);
      await api.post('/api/admin/campaigns', {
        name: campName.trim(),
        status: 'ACTIVE',
        currency: 'INR',
        startsAt: now.toISOString(),
        endsAt: ends.toISOString(),
        stackingPolicy: 'STACK_WITH_COUPON',
        rule: {
          name: `${campName.trim()} Default Rule`,
          scopeType: 'ALL_TEMPLATES',
          discountType: 'PERCENTAGE',
          discountValue: Number(campDiscountValue),
          combinableWithCoupons: true,
        },
      });
      setCampName('');
      onNotify('Promotional campaign created');
      void loadData();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to create campaign');
    }
  };

  const handleCampaignStatus = async (id: string, status: string) => {
    try {
      await api.put(`/api/admin/campaigns/${id}`, { status });
      onNotify(`Campaign set to ${status}`);
      void loadData();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to update campaign status');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const now = new Date();
      const ends = new Date(now.getTime() + 30 * 86400_000);
      await api.post('/api/admin/coupons', {
        code: couponCode.trim().toUpperCase(),
        currency: 'INR',
        discountType: couponType,
        discountValue: Number(couponValue),
        maxTotalUses: Number(couponMaxUses) || null,
        startsAt: now.toISOString(),
        endsAt: ends.toISOString(),
        isActive: true,
      });
      setCouponCode('');
      onNotify('Coupon code created');
      void loadData();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to create coupon');
    }
  };

  const handleToggleCoupon = async (id: string, isActive: boolean) => {
    try {
      await api.put(`/api/admin/coupons/${id}/toggle`, { isActive: !isActive });
      onNotify(`Coupon ${!isActive ? 'enabled' : 'disabled'}`);
      void loadData();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to toggle coupon');
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-xs text-[#4A5B78] bg-[#FFFDF9] border border-[#D4AF37]/30 rounded-2xl">
        Loading campaigns &amp; coupons...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Promotional Campaigns */}
      <div className="space-y-4">
        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <h3 className="text-base font-serif font-bold text-[#0F2D56] mb-3">Launch Promotional Campaign</h3>
          <form onSubmit={handleCreateCampaign} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Campaign Name (e.g. Festive Season Sale)"
              value={campName}
              onChange={(e) => setCampName(e.target.value)}
              className="sm:col-span-2 px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
            />
            <input
              type="number"
              required
              min={100}
              max={9000}
              placeholder="Discount bps (1500 = 15%)"
              value={campDiscountValue}
              onChange={(e) => setCampDiscountValue(e.target.value)}
              className="px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
            />
            <div className="flex gap-2">
              <input
                type="number"
                required
                min={1}
                placeholder="Days"
                value={campDays}
                onChange={(e) => setCampDays(e.target.value)}
                className="w-20 px-3 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
              />
              <button
                type="submit"
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] shadow-sm cursor-pointer transition-all"
              >
                Create
              </button>
            </div>
          </form>
        </div>

        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase text-[10px] tracking-wider border-b border-[#D4AF37]/25">
                <tr>
                  <th className="py-3.5 px-4">Campaign</th>
                  <th className="py-3.5 px-4">Rule / Policy</th>
                  <th className="py-3.5 px-4">Usage</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4AF37]/15">
                {campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#4A5B78]">No campaigns created yet.</td>
                  </tr>
                ) : (
                  campaigns.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#0F2D56]">{c.name}</p>
                        <p className="text-[10px] font-mono text-[#4A5B78]">{c.slug}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#0F2D56]">
                        <span>{c.stackingPolicy}</span>
                        {c.rules?.[0] && (
                          <p className="text-[10px] font-semibold text-[#8A6410]">
                            {c.rules[0].discountType} ({c.rules[0].discountValue})
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#4A5B78]">
                        {c.currentRedemptions} used / {c.reservedRedemptions} reserved
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            c.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : c.status === 'CANCELLED' || c.status === 'ENDED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-[#F3E5AB]/55 text-[#8A6410] border-[#D4AF37]/40'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <select
                          value={c.status}
                          onChange={(e) => handleCampaignStatus(c.id, e.target.value)}
                          className="bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-lg px-2.5 py-1 text-[11px] font-medium text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
                        >
                          {['DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'ENDED', 'CANCELLED'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Coupon Codes */}
      <div className="space-y-4">
        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <h3 className="text-base font-serif font-bold text-[#0F2D56] mb-3">Create Coupon Code</h3>
          <form onSubmit={handleCreateCoupon} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <input
              type="text"
              required
              placeholder="Code (e.g. WELCOME20)"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              className="px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] uppercase font-mono focus:outline-none focus:border-[#B58E24]"
            />
            <select
              value={couponType}
              onChange={(e) => setCouponType(e.target.value as any)}
              className="px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
            >
              <option value="PERCENTAGE">PERCENTAGE (bps)</option>
              <option value="FIXED_AMOUNT">FIXED_AMOUNT (paise)</option>
            </select>
            <input
              type="number"
              required
              min={1}
              placeholder="Value (1000 = 10% or ₹10)"
              value={couponValue}
              onChange={(e) => setCouponValue(e.target.value)}
              className="px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
            />
            <input
              type="number"
              min={1}
              placeholder="Max Total Uses"
              value={couponMaxUses}
              onChange={(e) => setCouponMaxUses(e.target.value)}
              className="px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] shadow-sm cursor-pointer transition-all"
            >
              Add Coupon
            </button>
          </form>
        </div>

        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase text-[10px] tracking-wider border-b border-[#D4AF37]/25">
                <tr>
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Discount</th>
                  <th className="py-3.5 px-4">Redemptions</th>
                  <th className="py-3.5 px-4">State</th>
                  <th className="py-3.5 px-4 text-right">Toggle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4AF37]/15">
                {coupons.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#4A5B78]">No coupons configured yet.</td>
                  </tr>
                ) : (
                  coupons.map((cp) => (
                    <tr key={cp.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#8A6410]">{cp.code}</td>
                      <td className="py-3.5 px-4 text-[#0F2D56]">
                        {cp.discountType} • {cp.discountValue}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#4A5B78]">
                        {cp.currentUses} / {cp.maxTotalUses ?? '∞'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            cp.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {cp.isActive ? 'ACTIVE' : 'DISABLED'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleToggleCoupon(cp.id, cp.isActive)}
                          className="px-3.5 py-1 bg-[#FAF9F6] hover:bg-[#F3E5AB]/40 text-[#0F2D56] border border-[#D4AF37]/40 rounded-full text-[11px] font-semibold cursor-pointer transition-colors"
                        >
                          {cp.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

