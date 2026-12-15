import { ReactNode } from 'react';

interface ConfirmModalProps {
  open: boolean;
  title?: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  confirmOnly?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

/** In-app modal dialog replacing browser native `window.confirm` and `window.alert`. */
export default function ConfirmModal({
  open,
  title = 'Please Confirm',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  confirmOnly = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  const badgeColors =
    variant === 'danger'
      ? 'bg-rose-50 text-rose-600 border border-rose-200'
      : variant === 'warning'
      ? 'bg-[#F3E5AB]/70 text-[#8A6410] border border-[#D4AF37]/45'
      : 'bg-[#0F2D56]/10 text-[#0F2D56] border border-[#0F2D56]/20';

  const confirmBtnColors =
    variant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : variant === 'warning'
      ? 'bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] border border-[#F3E5AB]'
      : 'bg-[#0F2D56] hover:bg-[#1E4276] text-[#FAF9F6]';

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onCancel || onConfirm}
    >
      <div
        className="w-full max-w-sm bg-[#FFFDF9] rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] border border-[#D4AF37]/45 p-6 space-y-4 text-left animate-scaleIn text-[#0F2D56]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-base ${badgeColors}`}>
            {variant === 'danger' ? '🗑️' : variant === 'warning' ? '⚠️' : 'ℹ️'}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-serif font-bold text-[#0F2D56]">{title}</h3>
            <p className="text-xs text-[#4A5B78] mt-1 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          {!confirmOnly && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-full border border-[#D4AF37]/40 bg-white hover:bg-[#FAF9F6] text-xs font-semibold text-[#0F2D56] transition cursor-pointer"
            >
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className={`px-5 py-2 rounded-full text-xs font-bold transition shadow-xs cursor-pointer ${confirmBtnColors}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

