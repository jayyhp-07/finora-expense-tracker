import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../AuthProvider';
import { notify } from '../ui';

type EmailOtpType = 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email';

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null &&
    ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'].includes(value);
}

export default function AuthCallback() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const handled = useRef(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const code = params.get('code');
  const tokenHash = params.get('token_hash') ?? hashParams.get('token_hash');
  const otpType = params.get('type') ?? hashParams.get('type');
  const callbackError = params.get('error_description') ??
    params.get('error') ??
    hashParams.get('error_description') ??
    hashParams.get('error');
  const error = processingError ??
    (callbackError
      ? `Email verification failed: ${callbackError}`
      : !loading && !session && !code && !tokenHash
        ? 'The verification link did not establish a session. It may have expired; request a new confirmation email and try again.'
        : null);

  useEffect(() => {
    if (loading || handled.current) return;
    if (callbackError) {
      handled.current = true;
      return;
    }
    if (!session && !code && !tokenHash) {
      return;
    }
    handled.current = true;

    const completeVerification = async () => {
      try {
        const { data: currentData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        let verifiedSession = currentData.session ?? session;

        if (!verifiedSession && code) {
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
          verifiedSession = data.session;
        } else if (!verifiedSession && tokenHash) {
          if (!isEmailOtpType(otpType)) {
            throw new Error('The verification link is missing a valid email token type.');
          }
          const { data, error: verifyError } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType,
          });
          if (verifyError) throw verifyError;
          verifiedSession = data.session;
        }

        if (!verifiedSession) {
          throw new Error('Supabase accepted the callback URL but did not create a session. Request a fresh confirmation email and open its link in this browser.');
        }

        const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
        if (signOutError) {
          throw new Error(`Your email was verified, but the session could not be cleared: ${signOutError.message}`);
        }
        notify('Email confirmed. Sign in to continue.');
        navigate('/login', { replace: true });
      } catch (verificationError: unknown) {
        setProcessingError(
          verificationError instanceof Error
            ? verificationError.message
            : 'Could not finish email verification.',
        );
      }
    };

    void completeVerification();
  }, [callbackError, code, loading, navigate, otpType, session, tokenHash]);

  return (
    <main className="not-found">
      <div>
        <h1>{error ? 'Email verification needs attention' : 'Verifying your email…'}</h1>
        <p style={{ color: 'var(--muted)' }}>
          {error ?? 'Please wait while Finora completes your confirmation.'}
        </p>
        {error && <Link to="/login" className="button button-primary">Return to sign in</Link>}
      </div>
    </main>
  );
}
