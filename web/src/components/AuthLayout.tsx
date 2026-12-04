import { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface AuthLayoutProps {
  badge?: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export default function AuthLayout({ badge, title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen kora-bg relative flex flex-col justify-between overflow-x-clip px-3.5 py-5 sm:px-6 sm:py-8">
      {/* Subtle warm editorial ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] max-w-[120vw] h-64 bg-gradient-to-b from-rose-200/40 via-amber-100/30 to-transparent blur-3xl"
      />

      {/* Minimal Top Brand Bar */}
      <header className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-slate-900 hover:text-rose-700 transition group min-w-0"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-600 to-amber-500 text-white flex items-center justify-center text-sm shadow-sm shrink-0">
            ✨
          </span>
          <span className="font-serif text-xl sm:text-2xl font-bold tracking-tight truncate">
            InviteHub
          </span>
        </Link>

        <Link
          to="/templates"
          className="text-xs sm:text-sm font-medium text-slate-600 hover:text-rose-700 transition whitespace-nowrap px-3 py-1.5 rounded-full bg-white/75 border border-amber-200/80 shadow-xs"
        >
          Browse Templates
        </Link>
      </header>

      {/* Main Centered Auth Card */}
      <main className="relative z-10 max-w-[440px] w-full mx-auto my-6 sm:my-10">
        <div className="text-center mb-5 sm:mb-7 px-1">
          {badge && (
            <span className="inline-block mb-2.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-700 text-[11px] font-semibold uppercase tracking-wider">
              {badge}
            </span>
          )}
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight">
            {title}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 leading-relaxed">{subtitle}</p>
        </div>

        <div className="bg-white/95 backdrop-blur-md rounded-2xl sm:rounded-3xl shadow-[0_20px_50px_-12px_rgba(159,18,57,0.14)] border border-amber-200/70 p-5 sm:p-8">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center text-xs text-slate-500 pb-1">
        By continuing, you agree to InviteHub&apos;s Terms of Service &amp; Privacy Policy
      </footer>
    </div>
  );
}

