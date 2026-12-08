import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';

interface AuthLayoutProps {
  badge?: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export default function AuthLayout({ badge, title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen tis-ivory-bg relative flex flex-col justify-between overflow-x-clip px-3.5 py-5 sm:px-6 sm:py-8">
      {/* Subtle watercolor blush & lavender ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] max-w-[120vw] h-64 bg-gradient-to-b from-[#F7CBD3]/35 via-[#A7A1D6]/20 to-transparent blur-3xl"
      />

      {/* Top Brand Bar */}
      <header className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between gap-3">
        <BrandLogo to="/" variant="horizontal" theme="light" />

        <Link
          to="/templates"
          className="text-xs sm:text-sm font-semibold text-[#0F2D56] hover:text-[#B58E24] transition whitespace-nowrap px-4 py-2 rounded-full bg-[#FFFDF9]/90 border border-[#D4AF37]/45 shadow-xs"
        >
          Explore Themes
        </Link>
      </header>

      {/* Main Centered Auth Card */}
      <main className="relative z-10 max-w-[440px] w-full mx-auto my-6 sm:my-10">
        <div className="text-center mb-5 sm:mb-7 px-1">
          {badge && (
            <span className="inline-block mb-2.5 px-3.5 py-1 rounded-full bg-[#F7CBD3]/25 border border-[#D4AF37]/45 text-[#0F2D56] text-[11px] font-semibold uppercase tracking-wider">
              {badge}
            </span>
          )}
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2D56] tracking-tight leading-tight">
            {title}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#4A5B78] leading-relaxed">{subtitle}</p>
        </div>

        <div className="bg-[#FFFDF9]/95 backdrop-blur-md rounded-2xl sm:rounded-3xl shadow-[0_20px_50px_-12px_rgba(15,45,86,0.14)] border border-[#D4AF37]/45 p-5 sm:p-8">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center text-xs text-[#4A5B78] pb-1">
        By continuing, you agree to The Invite Studio&apos;s Terms of Service &amp; Privacy Policy
      </footer>
    </div>
  );
}
