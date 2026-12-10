import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { formatMinorCurrency } from '@invitehub/shared';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  IndianRupee,
  Layers,
  Mail,
  Palette,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';

export interface EarningsDayPoint {
  date: string;
  label: string;
  grossMinor: number;
  netMinor: number;
  ordersCount: number;
}

export interface EarningsMonthPoint {
  month: string;
  label: string;
  grossMinor: number;
  netMinor: number;
  ordersCount: number;
}

export interface AdminEarningsDto {
  totalEarningsMinor: number;
  totalGrossRevenueMinor: number;
  totalRefundedMinor: number;
  totalCommissionMinor: number;
  netAfterCommissionsMinor: number;
  todayEarningsMinor: number;
  yesterdayEarningsMinor: number;
  thisWeekEarningsMinor: number;
  thisMonthEarningsMinor: number;
  lastMonthEarningsMinor: number;
  todayOrdersCount: number;
  thisMonthOrdersCount: number;
  paidCashOrdersCount: number;
  averageOrderValueMinor: number;
  dailySeries: EarningsDayPoint[];
  monthlySeries: EarningsMonthPoint[];
}

export interface AdminStatsDto {
  totalUsers: number;
  activeUsers?: number;
  totalInvitations: number;
  publishedInvitations: number;
  liveInvitations: number;
  paidOrders?: number;
  totalThemes: number;
  quarantinedPayments?: number;
  totalRevenueMinor: number;
  earnings?: AdminEarningsDto;
  categoryDistribution?: Array<{
    category: string;
    name: string;
    count: number;
    revenueMinor?: number;
    ordersCount?: number;
  }>;
  recentUsers?: any[];
  recentInvitations?: any[];
}

interface AdminAnalyticsOverviewProps {
  stats: AdminStatsDto;
  onSelectTab: (tab: 'users' | 'invitations' | 'themes' | 'finance') => void;
  onOpenCategory: (slug: string) => void;
}

function useAnimatedValue(target: number, durationMs = 550): number {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const startVal = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

function AnimatedCurrency({ minor }: { minor: number }) {
  const val = useAnimatedValue(minor);
  return <span className="tabular-nums">{formatMinorCurrency(val, 'INR')}</span>;
}

function AnimatedNumber({ value }: { value: number }) {
  const val = useAnimatedValue(value);
  return <span className="tabular-nums">{val.toLocaleString('en-IN')}</span>;
}

function formatDeltaBadge(current: number, previous: number, periodLabel: string) {
  if (previous === 0 && current === 0) {
    return { text: `No change vs ${periodLabel}`, positive: null as boolean | null };
  }
  if (previous === 0 && current > 0) {
    return { text: `New earnings vs ${periodLabel}`, positive: true };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct >= 0) {
    return { text: `+${pct}% vs ${periodLabel}`, positive: true };
  }
  return { text: `${pct}% vs ${periodLabel}`, positive: false };
}

/**
 * Animated executive KPI strip, daily/monthly interactive revenue charts,
 * category mix breakdown, and recent activity feeds for Admin Overview.
 */
export default function AdminAnalyticsOverview({
  stats,
  onSelectTab,
  onOpenCategory,
}: AdminAnalyticsOverviewProps) {
  const [chartRange, setChartRange] = useState<'daily' | 'monthly'>('daily');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const earnings: AdminEarningsDto = stats.earnings ?? {
    totalEarningsMinor: stats.totalRevenueMinor ?? 0,
    totalGrossRevenueMinor: stats.totalRevenueMinor ?? 0,
    totalRefundedMinor: 0,
    totalCommissionMinor: 0,
    netAfterCommissionsMinor: stats.totalRevenueMinor ?? 0,
    todayEarningsMinor: 0,
    yesterdayEarningsMinor: 0,
    thisWeekEarningsMinor: 0,
    thisMonthEarningsMinor: 0,
    lastMonthEarningsMinor: 0,
    todayOrdersCount: 0,
    thisMonthOrdersCount: 0,
    paidCashOrdersCount: stats.paidOrders ?? 0,
    averageOrderValueMinor: 0,
    dailySeries: [],
    monthlySeries: [],
  };

  const todayDelta = formatDeltaBadge(
    earnings.todayEarningsMinor,
    earnings.yesterdayEarningsMinor,
    'yesterday'
  );
  const monthDelta = formatDeltaBadge(
    earnings.thisMonthEarningsMinor,
    earnings.lastMonthEarningsMinor,
    'last mo'
  );

  const series = chartRange === 'daily' ? earnings.dailySeries : earnings.monthlySeries;
  const maxSeriesNet = Math.max(100, ...series.map((p) => p.netMinor));
  const periodTotalNet = series.reduce((sum, p) => sum + p.netMinor, 0);
  const periodOrders = series.reduce((sum, p) => sum + p.ordersCount, 0);
  const peakPoint = series.reduce(
    (best, cur) => (cur.netMinor > best.netMinor ? cur : best),
    series[0] || { label: '—', netMinor: 0, grossMinor: 0, ordersCount: 0 }
  );
  const activePoint =
    hoveredIdx !== null && series[hoveredIdx] ? series[hoveredIdx] : peakPoint;

  const categoryList = stats.categoryDistribution || [];
  const totalInv = Math.max(0, stats.totalInvitations || 0);
  const publishedInv = Math.max(0, stats.publishedInvitations || 0);
  const draftInv = Math.max(0, totalInv - publishedInv);
  const publishedRatio = totalInv > 0 ? Math.round((publishedInv / totalInv) * 100) : 0;

  // Donut geometry
  const donutRadius = 42;
  const donutCirc = 2 * Math.PI * donutRadius;
  const publishedDash = totalInv > 0 ? (publishedInv / totalInv) * donutCirc : 0;

  // Sparkline SVG points for area trend
  const svgW = 560;
  const svgH = 150;
  const padX = 18;
  const padTop = 14;
  const padBottom = 10;
  const usableW = svgW - padX * 2;
  const usableH = svgH - padTop - padBottom;

  const coords = series.map((pt, i) => {
    const x =
      series.length > 1 ? padX + (i / (series.length - 1)) * usableW : svgW / 2;
    const y = padTop + usableH - (pt.netMinor / maxSeriesNet) * usableH;
    return { x, y };
  });

  const linePath =
    coords.length > 1
      ? coords
          .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
          .join(' ')
      : `M ${padX} ${(padTop + usableH).toFixed(1)} L ${svgW - padX} ${(padTop + usableH).toFixed(1)}`;

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + usableH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + usableH).toFixed(1)} Z`
      : '';

  const earningsCards = [
    {
      title: 'Total Net Earnings',
      minor: earnings.totalEarningsMinor,
      icon: Wallet,
      iconBg: 'bg-gradient-to-br from-[#DFBA52] to-[#B58E24] text-[#0F2D56]',
      badge: `After partners: ${formatMinorCurrency(earnings.netAfterCommissionsMinor, 'INR')}`,
      badgeStyle: 'bg-[#0F2D56]/5 text-[#0F2D56] border-[#D4AF37]/40',
      sub: `Gross ${formatMinorCurrency(earnings.totalGrossRevenueMinor, 'INR')}${
        earnings.totalRefundedMinor > 0
          ? ` · Refunded ${formatMinorCurrency(earnings.totalRefundedMinor, 'INR')}`
          : ''
      }`,
      accent: 'from-[#DFBA52]/15 via-transparent to-transparent',
    },
    {
      title: 'Daily Earnings (Today)',
      minor: earnings.todayEarningsMinor,
      icon: IndianRupee,
      iconBg: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      badge: todayDelta.text,
      positive: todayDelta.positive,
      badgeStyle:
        todayDelta.positive === true
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : todayDelta.positive === false
          ? 'bg-rose-50 text-rose-700 border-rose-200'
          : 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/30',
      sub: `${earnings.todayOrdersCount} paid ${earnings.todayOrdersCount === 1 ? 'order' : 'orders'} today · Yesterday ${formatMinorCurrency(earnings.yesterdayEarningsMinor, 'INR')}`,
      accent: 'from-emerald-500/10 via-transparent to-transparent',
    },
    {
      title: 'Monthly Earnings',
      minor: earnings.thisMonthEarningsMinor,
      icon: CalendarDays,
      iconBg: 'bg-[#F7CBD3]/35 text-[#0F2D56] border border-[#D4AF37]/40',
      badge: monthDelta.text,
      positive: monthDelta.positive,
      badgeStyle:
        monthDelta.positive === true
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : monthDelta.positive === false
          ? 'bg-rose-50 text-rose-700 border-rose-200'
          : 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/30',
      sub: `${earnings.thisMonthOrdersCount} orders this month · Prev ${formatMinorCurrency(earnings.lastMonthEarningsMinor, 'INR')}`,
      accent: 'from-[#F7CBD3]/25 via-transparent to-transparent',
    },
    {
      title: '7-Day Revenue Pulse',
      minor: earnings.thisWeekEarningsMinor,
      icon: TrendingUp,
      iconBg: 'bg-[#0F2D56] text-[#F3E5AB]',
      badge: `Avg Order ${formatMinorCurrency(earnings.averageOrderValueMinor, 'INR')}`,
      badgeStyle: 'bg-[#F3E5AB]/45 text-[#8A6410] border-[#D4AF37]/45',
      sub: `${earnings.paidCashOrdersCount} total paid checkouts · Partner comm. ${formatMinorCurrency(earnings.totalCommissionMinor, 'INR')}`,
      accent: 'from-[#A7A1D6]/20 via-transparent to-transparent',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Row 1: Animated Earnings Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {earningsCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              whileHover={{ y: -3 }}
              className="relative overflow-hidden bg-[#FFFDF9] rounded-2xl p-5 border border-[#D4AF37]/35 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.09)] hover:border-[#D4AF37]/70 transition-colors"
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${card.accent}`}
              />
              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A5B78]">
                    {card.title}
                  </span>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-2xs ${card.iconBg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                <div className="font-serif text-2xl sm:text-[1.75rem] font-bold text-[#0F2D56] leading-none">
                  <AnimatedCurrency minor={card.minor} />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${card.badgeStyle}`}
                  >
                    {card.positive === true && <ArrowUpRight className="w-3 h-3" />}
                    {card.positive === false && <ArrowDownRight className="w-3 h-3" />}
                    <span>{card.badge}</span>
                  </span>
                </div>

                <p className="text-[11px] text-[#4A5B78] leading-snug pt-0.5">{card.sub}</p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Row 2: Operational Quick-Jump Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Users',
            value: stats.totalUsers,
            sub: `${stats.activeUsers ?? stats.totalUsers} active accounts`,
            icon: Users,
            tab: 'users' as const,
            tone: 'text-[#0F2D56] bg-[#0F2D56]/5 border-[#0F2D56]/15',
          },
          {
            label: 'Invitations',
            value: stats.totalInvitations,
            sub: `${stats.publishedInvitations} published · ${stats.liveInvitations} live`,
            icon: Mail,
            tab: 'invitations' as const,
            tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
          },
          {
            label: 'Theme Catalog',
            value: stats.totalThemes,
            sub: `Across ${categoryList.length || 9} categories`,
            icon: Palette,
            tab: 'themes' as const,
            tone: 'text-[#9C7314] bg-[#F3E5AB]/50 border-[#D4AF37]/40',
          },
          {
            label: 'Settled Orders',
            value: stats.paidOrders ?? earnings.paidCashOrdersCount,
            sub:
              (stats.quarantinedPayments ?? 0) > 0
                ? `${stats.quarantinedPayments} quarantined alert(s)`
                : '0 quarantined payments',
            icon: (stats.quarantinedPayments ?? 0) > 0 ? AlertTriangle : CheckCircle2,
            tab: 'finance' as const,
            tone:
              (stats.quarantinedPayments ?? 0) > 0
                ? 'text-rose-700 bg-rose-50 border-rose-200'
                : 'text-[#0F2D56] bg-[#F7CBD3]/30 border-[#D4AF37]/40',
          },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.label}
              type="button"
              onClick={() => onSelectTab(item.tab)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.2 + idx * 0.05 }}
              whileHover={{ y: -2 }}
              className="text-left bg-[#FFFDF9] hover:bg-white rounded-2xl p-4 sm:p-5 border border-[#D4AF37]/30 hover:border-[#D4AF37]/70 shadow-[0_8px_24px_-12px_rgba(15,45,86,0.08)] transition cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A5B78]">
                  {item.label}
                </span>
                <span className={`w-8 h-8 rounded-lg border flex items-center justify-center ${item.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-serif text-2xl sm:text-3xl font-bold text-[#0F2D56]">
                  <AnimatedNumber value={item.value} />
                </p>
                <ArrowRight className="w-4 h-4 text-[#B58E24] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition" />
              </div>
              <p className="text-[11px] text-[#4A5B78] mt-1 truncate">{item.sub}</p>
            </motion.button>
          );
        })}
      </div>

      {/* Row 3: Interactive Revenue Chart + Invitation Mix Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Interactive Earnings Chart */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.25 }}
          className="xl:col-span-8 bg-[#FFFDF9] rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#D4AF37]/35 shadow-[0_14px_38px_-14px_rgba(15,45,86,0.09)] flex flex-col justify-between"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#B58E24]" />
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#0F2D56]">
                  Earnings &amp; Order Velocity
                </h3>
              </div>
              <p className="text-xs text-[#4A5B78] mt-0.5">
                {chartRange === 'daily'
                  ? 'Net collected revenue across the last 14 days (IST)'
                  : 'Net collected revenue across the last 6 months (IST)'}
              </p>
            </div>

            {/* Animated Segmented Toggle */}
            <div className="inline-flex p-1 rounded-full bg-[#FAF9F6] border border-[#D4AF37]/35 self-start sm:self-auto">
              {(['daily', 'monthly'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setChartRange(mode);
                    setHoveredIdx(null);
                  }}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    chartRange === mode ? 'text-[#0F2D56]' : 'text-[#4A5B78] hover:text-[#0F2D56]'
                  }`}
                >
                  {chartRange === mode && (
                    <motion.span
                      layoutId="earningsPeriodPill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">
                    {mode === 'daily' ? 'Daily (14D)' : 'Monthly (6M)'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Highlight Bar for Hovered / Peak Bucket */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FAF9F6] border border-[#D4AF37]/25 mb-5">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-[#4A5B78] block text-[10px] uppercase tracking-wider font-semibold">
                  {hoveredIdx !== null ? 'Selected Period' : 'Peak Period'}
                </span>
                <span className="font-bold text-[#0F2D56]">{activePoint?.label || '—'}</span>
              </div>
              <div className="h-6 w-px bg-[#D4AF37]/30" />
              <div>
                <span className="text-[#4A5B78] block text-[10px] uppercase tracking-wider font-semibold">
                  Net Earnings
                </span>
                <span className="font-bold text-[#0F2D56] tabular-nums">
                  {formatMinorCurrency(activePoint?.netMinor ?? 0, 'INR')}
                </span>
              </div>
              <div className="h-6 w-px bg-[#D4AF37]/30" />
              <div>
                <span className="text-[#4A5B78] block text-[10px] uppercase tracking-wider font-semibold">
                  Paid Orders
                </span>
                <span className="font-bold text-[#0F2D56] tabular-nums">
                  {activePoint?.ordersCount ?? 0}
                </span>
              </div>
            </div>

            <div className="text-right text-xs">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#4A5B78] block">
                {chartRange === 'daily' ? '14-Day Total' : '6-Month Total'}
              </span>
              <span className="font-bold text-[#B58E24] tabular-nums">
                {formatMinorCurrency(periodTotalNet, 'INR')} · {periodOrders} orders
              </span>
            </div>
          </div>

          {/* Interactive Animated Area Curve + Column Bars */}
          <AnimatePresence mode="wait">
            <motion.div
              key={chartRange}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="space-y-2"
            >
              {/* SVG Smooth Area Trend */}
              <div className="relative h-36 w-full">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  preserveAspectRatio="none"
                  className="w-full h-full overflow-visible"
                  aria-label="Earnings trend chart"
                >
                  <defs>
                    <linearGradient id="tisEarningsArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.02" />
                    </linearGradient>
                    <clipPath id="tisEarningsReveal">
                      <motion.rect
                        x={-10}
                        y={-10}
                        height={svgH + 20}
                        initial={{ width: 0 }}
                        animate={{ width: svgW + 20 }}
                        transition={{ duration: 0.7, ease: 'easeOut' }}
                      />
                    </clipPath>
                  </defs>

                  {[0.25, 0.5, 0.75, 1].map((frac) => {
                    const y = padTop + usableH * (1 - frac);
                    return (
                      <line
                        key={frac}
                        x1={padX}
                        x2={svgW - padX}
                        y1={y}
                        y2={y}
                        stroke="#D4AF37"
                        strokeOpacity="0.18"
                        strokeDasharray="4 4"
                      />
                    );
                  })}

                  <g clipPath="url(#tisEarningsReveal)">
                    {areaPath && (
                      <path
                        d={areaPath}
                        fill="url(#tisEarningsArea)"
                      />
                    )}

                    <path
                      d={linePath}
                      fill="none"
                      stroke="#0F2D56"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>

                  {coords.map((pt, i) => {
                    const isActive = hoveredIdx === i;
                    return (
                      <circle
                        key={i}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 5.5 : 3.2}
                        fill={isActive ? '#D4AF37' : '#0F2D56'}
                        stroke="#FFFDF9"
                        strokeWidth="2"
                        className="transition-all duration-150"
                      />
                    );
                  })}
                </svg>
              </div>

              {/* Interactive Animated Bar Columns */}
              <div
                className="grid gap-1.5 sm:gap-2 items-end pt-1 border-t border-[#D4AF37]/20"
                style={{ gridTemplateColumns: `repeat(${Math.max(1, series.length)}, minmax(0, 1fr))` }}
              >
                {series.map((pt, idx) => {
                  const pct = pt.netMinor > 0 ? Math.max(8, (pt.netMinor / maxSeriesNet) * 100) : 4;
                  const isActive = hoveredIdx === idx;
                  return (
                    <button
                      key={pt.label + idx}
                      type="button"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onFocus={() => setHoveredIdx(idx)}
                      onClick={() => setHoveredIdx(isActive ? null : idx)}
                      className="group flex flex-col items-center gap-1.5 cursor-pointer focus:outline-none"
                    >
                      <div className="w-full h-14 flex items-end justify-center px-0.5">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${pct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.025, ease: 'easeOut' }}
                          className={`w-full max-w-[26px] rounded-t-lg transition-colors ${
                            isActive
                              ? 'bg-gradient-to-t from-[#B58E24] via-[#D4AF37] to-[#F3E5AB] shadow-sm'
                              : pt.netMinor > 0
                              ? 'bg-gradient-to-t from-[#0F2D56] to-[#274C85] group-hover:from-[#B58E24] group-hover:to-[#D4AF37]'
                              : 'bg-[#0F2D56]/10'
                          }`}
                        />
                      </div>
                      <span
                        className={`text-[9px] sm:text-[10px] font-medium truncate max-w-full ${
                          isActive ? 'text-[#0F2D56] font-bold' : 'text-[#4A5B78]'
                        }`}
                      >
                        {chartRange === 'daily' ? pt.label.replace(/\s+/g, '\u00A0') : pt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* Right: Publication Ratio Donut */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.3 }}
          className="xl:col-span-4 bg-[#FFFDF9] rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#D4AF37]/35 shadow-[0_14px_38px_-14px_rgba(15,45,86,0.09)] flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-[#B58E24]" />
              <h3 className="font-serif text-lg font-bold text-[#0F2D56]">
                Suite Conversion Mix
              </h3>
            </div>
            <p className="text-xs text-[#4A5B78]">
              Published &amp; live suites vs saved drafts
            </p>
          </div>

          <div className="my-6 flex items-center justify-center">
            <div className="relative w-40 h-40 flex items-center justify-center">
              <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                <circle
                  cx="55"
                  cy="55"
                  r={donutRadius}
                  fill="none"
                  stroke="#F3E5AB"
                  strokeOpacity="0.45"
                  strokeWidth="12"
                />
                <motion.circle
                  cx="55"
                  cy="55"
                  r={donutRadius}
                  fill="none"
                  stroke="url(#tisDonutGrad)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={donutCirc}
                  initial={{ strokeDashoffset: donutCirc }}
                  animate={{ strokeDashoffset: donutCirc - publishedDash }}
                  transition={{ duration: 0.85, ease: 'easeOut' }}
                />
                <defs>
                  <linearGradient id="tisDonutGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#0F2D56" />
                    <stop offset="100%" stopColor="#D4AF37" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-serif text-2xl font-bold text-[#0F2D56] tabular-nums">
                  {publishedRatio}%
                </span>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#4A5B78]">
                  Published
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/25">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0F2D56]" />
                <span className="font-medium text-[#0F2D56]">Published &amp; Live</span>
              </div>
              <span className="font-bold text-[#0F2D56] tabular-nums">{publishedInv}</span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#D4AF37]/25">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37]" />
                <span className="font-medium text-[#0F2D56]">Unpublished Drafts</span>
              </div>
              <span className="font-bold text-[#B58E24] tabular-nums">{draftInv}</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Row 4: Category Distribution & Revenue */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, delay: 0.34 }}
        className="bg-[#FFFDF9] rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#D4AF37]/35 shadow-[0_14px_38px_-14px_rgba(15,45,86,0.09)]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#B58E24]" />
            <h3 className="font-serif text-lg font-bold text-[#0F2D56]">
              Invitations &amp; Revenue by Occasion
            </h3>
          </div>
          <span className="text-xs text-[#4A5B78]">
            Click any occasion to open its category workspace
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {categoryList.map((item, idx) => {
            const pct =
              item.count > 0
                ? Math.min(100, Math.max(8, (item.count / (stats.totalInvitations || 1)) * 100))
                : 0;
            return (
              <motion.button
                key={item.category}
                type="button"
                onClick={() => onOpenCategory(item.category)}
                whileHover={{ y: -2 }}
                className="text-left p-4 rounded-2xl bg-[#FAF9F6] hover:bg-white border border-[#D4AF37]/25 hover:border-[#D4AF37]/70 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-[#0F2D56] group-hover:text-[#B58E24] transition truncate">
                    {item.name}
                  </span>
                  <span className="text-xs font-bold text-[#0F2D56] tabular-nums">
                    {item.count} <span className="text-[#4A5B78] font-normal">suites</span>
                  </span>
                </div>

                <div className="w-full bg-[#0F2D56]/10 rounded-full h-2 overflow-hidden mb-2">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.6, delay: idx * 0.04, ease: 'easeOut' }}
                    className="h-2 rounded-full bg-gradient-to-r from-[#0F2D56] via-[#B58E24] to-[#D4AF37]"
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#4A5B78]">
                  <span>
                    Revenue:{' '}
                    <strong className="text-[#0F2D56] tabular-nums">
                      {formatMinorCurrency(item.revenueMinor ?? 0, 'INR')}
                    </strong>
                  </span>
                  <span className="opacity-0 group-hover:opacity-100 text-[#B58E24] font-semibold transition">
                    Explore →
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      {/* Row 5: Recent Users & Recent Invitations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.38 }}
          className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]"
        >
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-serif text-lg font-bold text-[#0F2D56]">Recent Users</h3>
            <button
              type="button"
              onClick={() => onSelectTab('users')}
              className="text-xs font-semibold text-[#B58E24] hover:text-[#0F2D56] transition cursor-pointer"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-[#D4AF37]/20">
            {(stats.recentUsers || []).map((u: any) => (
              <div key={u.id} className="py-3 flex justify-between items-center gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#0F2D56] text-[#F3E5AB] border border-[#D4AF37]/50 flex items-center justify-center font-serif font-bold shrink-0">
                    {(u.name || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-[#0F2D56] truncate">{u.name}</p>
                    <p className="text-[#4A5B78] font-mono text-[11px] truncate">{u.email}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#0F2D56]/5 text-[#0F2D56] border border-[#D4AF37]/35">
                    {(u.role || 'HOST').toUpperCase()}
                  </span>
                  <p className="text-[10px] text-[#4A5B78] mt-1">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.42 }}
          className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]"
        >
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-serif text-lg font-bold text-[#0F2D56]">Recent Invitations</h3>
            <button
              type="button"
              onClick={() => onSelectTab('invitations')}
              className="text-xs font-semibold text-[#B58E24] hover:text-[#0F2D56] transition cursor-pointer"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-[#D4AF37]/20">
            {(stats.recentInvitations || []).map((inv: any) => (
              <div key={inv.id} className="py-3 flex justify-between items-center gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[#0F2D56] truncate">{inv.title}</p>
                  <p className="text-[#4A5B78] text-[11px] truncate">
                    {inv.user?.name || inv.ownerName} ·{' '}
                    <span className="text-[#B58E24] font-semibold capitalize">
                      {(inv.eventType || inv.category || 'other').replace('_', ' ')}
                    </span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      inv.isPublished
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-[#F3E5AB]/45 text-[#8A6410] border-[#D4AF37]/45'
                    }`}
                  >
                    {inv.isPublished ? 'PUBLISHED' : 'DRAFT'}
                  </span>
                  <p className="text-[10px] text-[#4A5B78] mt-1">
                    {new Date(inv.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

