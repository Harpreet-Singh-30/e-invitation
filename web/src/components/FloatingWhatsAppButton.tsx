import { useEffect, useState } from 'react';
import {
  buildWhatsAppChatUrl,
  DEFAULT_SUPPORT_WHATSAPP_NUMBER,
} from '@invitehub/shared';
import api from '../lib/api';

export function WhatsAppIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.531.078-1.203.109-1.953-.125-.453-.141-1.031-.328-1.766-.641-3.109-1.344-5.141-4.484-5.297-4.688-.156-.203-1.266-1.688-1.266-3.219s.797-2.281 1.078-2.594c.281-.313.609-.391.813-.391.203 0 .406 0 .594.016.188.016.438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.156.328-.313.5-.156.172-.328.391-.469.531-.156.156-.328.328-.141.641.188.313.844 1.391 1.813 2.25 1.25 1.109 2.297 1.453 2.609 1.609.313.156.5.125.688-.094.188-.219.797-.922 1.016-1.234.219-.313.422-.266.719-.156.297.109 1.891.891 2.219 1.047.328.156.547.234.625.375.078.141.078.797-.172 1.5z" />
    </svg>
  );
}

interface FloatingWhatsAppButtonProps {
  /** Optional already-fetched WhatsApp support number so redundant requests are avoided. */
  whatsappNumber?: string | null;
  /** Optional custom prefill message. */
  message?: string;
  /** Responsive bottom positioning override when pages render a mobile dock or action FAB. */
  bottomClassName?: string;
}

/**
 * Floating bottom-right WhatsApp chat CTA wired to Admin's `support.whatsapp_number`
 * (defaulting to "6284716328"). Render on public browsing pages, not guest `/i/:slug` pages.
 */
export default function FloatingWhatsAppButton({
  whatsappNumber,
  message,
  bottomClassName = 'bottom-5 sm:bottom-6',
}: FloatingWhatsAppButtonProps) {
  const [resolvedNumber, setResolvedNumber] = useState<string>(
    whatsappNumber?.trim() || DEFAULT_SUPPORT_WHATSAPP_NUMBER
  );

  useEffect(() => {
    if (whatsappNumber && whatsappNumber.trim()) {
      setResolvedNumber(whatsappNumber.trim());
      return;
    }
    let mounted = true;
    api
      .get('/api/public/site-config')
      .then((res) => {
        if (!mounted) return;
        const num = res.data?.supportWhatsappNumber;
        if (typeof num === 'string' && num.trim()) {
          setResolvedNumber(num.trim());
        }
      })
      .catch(() => {
        // Fallback to DEFAULT_SUPPORT_WHATSAPP_NUMBER silently if offline
      });
    return () => {
      mounted = false;
    };
  }, [whatsappNumber]);

  const href = buildWhatsAppChatUrl({
    number: resolvedNumber,
    message,
  });

  return (
    <div
      className={`fixed right-5 sm:right-6 ${bottomClassName} z-50 flex items-center gap-2.5`}
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="floating-whatsapp-btn"
        aria-label="Chat with us on WhatsApp"
        className="group relative inline-flex items-center gap-2.5 rounded-full bg-gradient-to-br from-[#25D366] to-[#128C7E] text-white pl-3.5 pr-3.5 sm:pr-4.5 py-3 shadow-[0_12px_30px_rgba(18,140,126,0.38)] hover:shadow-[0_16px_36px_rgba(37,211,102,0.45)] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 border border-white/30"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-full bg-[#25D366]/25 animate-ping"
          style={{ animationDuration: '2.8s' }}
        />
        <WhatsAppIcon className="w-6 h-6 shrink-0 relative z-10" />
        <span className="hidden sm:inline-block relative z-10 text-xs font-bold tracking-wide whitespace-nowrap pr-0.5">
          Chat with us
        </span>
      </a>
    </div>
  );
}

