import { useEffect, useRef, useState } from 'react';
import api from '../lib/api';
import { useAuth, type User } from '../contexts/AuthContext';

interface AuthConfigResponse {
  googleEnabled: boolean;
  googleClientId: string | null;
  emailOtpEnabled: boolean;
  emailDeliveryConfigured: boolean;
}

interface GoogleSignInButtonProps {
  mode?: 'signin_with' | 'signup_with' | 'continue_with';
  dividerLabel?: string;
  onSuccess: (user: User) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

let cachedAuthConfig: AuthConfigResponse | null = null;
let authConfigPromise: Promise<AuthConfigResponse | null> | null = null;
let googleScriptPromise: Promise<void> | null = null;

function fetchAuthConfigOnce(): Promise<AuthConfigResponse | null> {
  if (cachedAuthConfig) return Promise.resolve(cachedAuthConfig);
  if (!authConfigPromise) {
    authConfigPromise = api
      .get('/api/auth/config')
      .then((res) => {
        cachedAuthConfig = res.data as AuthConfigResponse;
        return cachedAuthConfig;
      })
      .catch(() => null);
  }
  return authConfigPromise;
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if ((window as any).google?.accounts?.id) return Promise.resolve();
  if (!googleScriptPromise) {
    googleScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://accounts.google.com/gsi/client"]'
      );
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load Google script')), {
          once: true,
        });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Google Sign-In script'));
      document.head.appendChild(script);
    });
  }
  return googleScriptPromise;
}

export default function GoogleSignInButton({
  mode = 'continue_with',
  dividerLabel,
  onSuccess,
  onError,
  disabled = false,
}: GoogleSignInButtonProps) {
  const { loginWithGoogle } = useAuth();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLDivElement>(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const loginWithGoogleRef = useRef(loginWithGoogle);
  const lastRenderedWidthRef = useRef<number>(0);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;
  loginWithGoogleRef.current = loginWithGoogle;

  const envClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const [clientId, setClientId] = useState<string>(envClientId || cachedAuthConfig?.googleClientId || '');
  const [configLoaded, setConfigLoaded] = useState<boolean>(Boolean(envClientId || cachedAuthConfig));
  const [scriptReady, setScriptReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    if (envClientId) {
      setClientId(envClientId);
      setConfigLoaded(true);
      return;
    }
    void fetchAuthConfigOnce().then((cfg) => {
      if (!active) return;
      if (cfg?.googleClientId) {
        setClientId(cfg.googleClientId);
      }
      setConfigLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [envClientId]);

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    let resizeObserver: ResizeObserver | null = null;

    const renderGoogleBtn = () => {
      const googleId = (window as any).google?.accounts?.id;
      const target = buttonRef.current;
      const wrapper = wrapperRef.current;
      if (!googleId || !target || !wrapper) return;

      const measured = Math.floor(wrapper.clientWidth || 320);
      const clampedWidth = Math.min(Math.max(measured, 210), 400);
      if (Math.abs(clampedWidth - lastRenderedWidthRef.current) < 4 && target.childElementCount > 0) {
        return;
      }

      lastRenderedWidthRef.current = clampedWidth;
      target.innerHTML = '';
      googleId.renderButton(target, {
        theme: 'outline',
        size: 'large',
        type: 'standard',
        shape: 'rectangular',
        text: mode,
        width: clampedWidth,
        logo_alignment: 'left',
      });
      setScriptReady(true);
    };

    void loadGoogleIdentityScript()
      .then(() => {
        if (!active) return;
        const googleId = (window as any).google?.accounts?.id;
        if (!googleId) return;

        googleId.initialize({
          client_id: clientId,
          callback: async (response: { credential?: string }) => {
            if (!response?.credential) {
              onErrorRef.current('Google did not return a sign-in credential. Please try again.');
              return;
            }
            setSubmitting(true);
            try {
              const user = await loginWithGoogleRef.current(response.credential);
              onSuccessRef.current(user);
            } catch (err: any) {
              const msg =
                err.response?.data?.message || err.message || 'Google sign-in failed. Please try again.';
              onErrorRef.current(msg);
            } finally {
              setSubmitting(false);
            }
          },
        });

        renderGoogleBtn();
        if (wrapperRef.current && typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => renderGoogleBtn());
          resizeObserver.observe(wrapperRef.current);
        }
      })
      .catch(() => {
        // Fallback button remains usable
      });

    return () => {
      active = false;
      resizeObserver?.disconnect();
    };
  }, [clientId, mode]);

  if (!clientId) {
    return null;
  }

  const dividerEl = dividerLabel ? (
    <div className="relative flex items-center mt-5">
      <div className="flex-grow border-t border-slate-200" />
      <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
        {dividerLabel}
      </span>
      <div className="flex-grow border-t border-slate-200" />
    </div>
  ) : null;

  return (
    <div ref={wrapperRef} className="w-full min-w-0">
      <div
        className={`w-full overflow-hidden flex justify-center ${
          scriptReady ? 'min-h-[44px]' : 'hidden'
        } ${disabled || submitting ? 'opacity-60 pointer-events-none' : ''}`}
      >
        <div ref={buttonRef} />
      </div>

      {!scriptReady && (
        <button
          type="button"
          disabled={disabled || submitting || !configLoaded}
          onClick={() => {
            onError('Loading Google Sign-In... please wait a moment and try again.');
          }}
          className="w-full py-2.5 px-4 border border-slate-300 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-medium text-sm flex items-center justify-center gap-3 transition shadow-sm disabled:opacity-60"
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          <span>{mode === 'signup_with' ? 'Sign up with Google' : 'Continue with Google'}</span>
        </button>
      )}

      {submitting && (
        <p className="text-xs text-center text-slate-500 mt-1.5">Signing in with Google...</p>
      )}
      {dividerEl}
    </div>
  );
}
