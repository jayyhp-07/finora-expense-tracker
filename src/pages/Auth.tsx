
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../AuthProvider';
import { supabase } from '../supabase';
import { Button, Logo, notify } from '../ui';

type Mode = 'login' | 'signup' | 'forgot' | 'update-password';
type AuthFormValues = { name?: string; email: string; password?: string; confirmPassword?: string };

const emailSchema = z.string().email('Enter a valid email address');

export default function Auth({ mode }: { mode: Mode }) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [localError, setLocalError] = useState('');
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState('');

  const navigate = useNavigate();
  const { authError, clearPasswordRecovery } = useAuth();

  const schema = useMemo(
    () =>
      mode === 'forgot'
        ? z.object({ email: emailSchema })
        : mode === 'update-password'
          ? z.object({
              password: z.string().min(8, 'Use at least 8 characters')
                .regex(/[A-Z]/, 'Add an uppercase letter')
                .regex(/[0-9]/, 'Add a number'),
              confirmPassword: z.string().min(1, 'Confirm your new password'),
            })
        : mode === 'signup'
          ? z.object({
              name: z.string().trim().min(2, 'Enter at least two characters'),
              email: emailSchema,
              password: z.string().min(8, 'Use at least 8 characters')
                .regex(/[A-Z]/, 'Add an uppercase letter')
                .regex(/[0-9]/, 'Add a number'),
            })
          : z.object({
              email: emailSchema,
              password: z.string().min(1, 'Enter your password'),
            }),
    [mode]
  );

  const { register, handleSubmit, watch, formState: { errors } } =
    useForm<AuthFormValues>({ resolver: zodResolver(schema) as Resolver<AuthFormValues> });

  const password = watch('password') as string | undefined;

  const strength = password
    ? [
        password.length >= 8,
        /[A-Z]/.test(password),
        /[0-9]/.test(password),
        /[^A-Za-z0-9]/.test(password),
      ].filter(Boolean).length
    : 0;

  const submit = async (values: AuthFormValues) => {
    setLocalError('');
    setSuccess('');
    setPendingConfirmationEmail('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: values.email.trim(),
          password: values.password ?? '',
          options: {
            data: { full_name: values.name?.trim() },
            emailRedirectTo: new URL('/auth/callback', window.location.origin).toString(),
          },
        });
        if (error) throw error;

        if (data.session) {
          notify('Account created successfully');
          navigate('/app');
        } else {
          setPendingConfirmationEmail(values.email.trim());
          setSuccess('Your account was created. Confirm your email from the link in your inbox before signing in.');
        }
      } else if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: values.email.trim(),
          password: values.password ?? '',
        });
        if (error) {
          if (/email not confirmed/i.test(error.message)) {
            setPendingConfirmationEmail(values.email.trim());
            throw new Error('Your email is not confirmed yet. Open the confirmation link from your inbox, or resend it below.');
          }
          throw error;
        }
        notify('Welcome back to Finora');
        navigate('/app');
      } else if (mode === 'update-password') {
        const password = values.password ?? '';
        if (password !== values.confirmPassword) {
          throw new Error('The passwords do not match.');
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        clearPasswordRecovery();
        notify('Your password has been updated');
        navigate('/app', { replace: true });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(
          values.email.trim(),
          { redirectTo: `${window.location.origin}/login` },
        );
        if (error) throw error;
        setSuccess('If an account exists with this email, a password reset link has been sent.');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
      if (mode === 'login' && /invalid login credentials/i.test(message)) {
        setPendingConfirmationEmail(values.email.trim());
        setLocalError('Supabase did not accept these credentials. If this account is unconfirmed, request a new verification email below; otherwise check the email or reset your password.');
      } else {
        setLocalError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const backToLogin = () => {
    setSuccess('');
    setLocalError('');
    setPendingConfirmationEmail('');
    if (mode !== 'login') navigate('/login', { replace: true });
  };

  const resendConfirmation = async () => {
    const email = pendingConfirmationEmail;
    if (!email) return;
    setLocalError('');
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: new URL('/auth/callback', window.location.origin).toString() },
      });
      if (error) throw error;
      setSuccess('A new confirmation email was requested. Check your inbox and spam folder.');
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Could not resend the confirmation email.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="auth-page">
        <BrandPanel />
        <div className="auth-form-side">
          <div className="auth-form" style={{ textAlign: 'center' }}>
            <div className="empty-icon" style={{ width: 52, height: 52 }}>
              <Check size={23} />
            </div>
            <h2>{pendingConfirmationEmail || mode === 'forgot' ? 'Check your inbox' : 'Success'}</h2>
            <p>{success}</p>
            {pendingConfirmationEmail && <Button onClick={resendConfirmation} disabled={loading} style={{ marginBottom: 9 }}>
              {loading ? 'Sending…' : 'Resend confirmation email'}
            </Button>}
            {localError && <div className="form-error" style={{ marginBottom: 12 }}>{localError}</div>}
            <Button variant="primary" onClick={backToLogin}>
              Back to login
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const title =
    mode === 'signup'
      ? 'Create your account'
      : mode === 'forgot'
        ? 'Reset your password'
        : mode === 'update-password'
          ? 'Choose a new password'
        : 'Welcome back';

  const description =
    mode === 'signup'
      ? 'Start seeing your spending more clearly.'
      : mode === 'forgot'
        ? 'Enter the email address on your account to receive a reset link.'
        : mode === 'update-password'
          ? 'Set a new password for your Finora account.'
        : 'Sign in to your personal finance overview.';

  return (
    <div className="auth-page">
      <BrandPanel />

      <div className="auth-form-side">
        <form className="auth-form" onSubmit={handleSubmit(submit)}>
          <h2>{title}</h2>
          <p>{description}</p>

          {mode === 'signup' && (
            <div className="form-field">
              <label className="form-label" htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                className="input"
                placeholder="Your name"
                {...register('name')}
              />
              {errors.name && <div className="form-error">{String(errors.name.message)}</div>}
            </div>
          )}

          {mode !== 'update-password' && <div className="form-field">
            <label className="form-label" htmlFor="auth-email">Email address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={15} style={{ position: 'absolute', top: 11, left: 10, color: 'var(--subtle)' }} />
              <input
                id="auth-email"
                className="input"
                style={{ paddingLeft: 33 }}
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                {...register('email')}
              />
            </div>
            {errors.email && <div className="form-error">{String(errors.email.message)}</div>}
          </div>}

          {mode !== 'forgot' && (
            <div className="form-field">
              <label className="form-label" htmlFor="auth-password">{mode === 'update-password' ? 'New password' : 'Password'}</label>
              <div style={{ position: 'relative' }}>
                <LockKeyhole size={15} style={{ position: 'absolute', top: 11, left: 10, color: 'var(--subtle)' }} />
                <input
                  id="auth-password"
                  className="input"
                  style={{ paddingLeft: 33, paddingRight: 38 }}
                  type={passwordVisible ? 'text' : 'password'}
                  placeholder={mode === 'login' ? 'Enter your password' : 'At least 8 characters'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  {...register('password')}
                />
                <button
                  type="button"
                  className="icon-button"
                  style={{ position: 'absolute', right: 3, top: 1 }}
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  onClick={() => setPasswordVisible(!passwordVisible)}
                >
                  {passwordVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {errors.password && <div className="form-error">{String(errors.password.message)}</div>}

              {(mode === 'signup' || mode === 'update-password') && (
                <>
                  <div className="password-meter">
                    {[1, 2, 3, 4].map((n) => (
                      <span className={strength >= n ? 'on' : ''} key={n} />
                    ))}
                  </div>
                  <small style={{ color: 'var(--muted)', fontSize: 10 }}>
                    Use 8+ characters, an uppercase letter, and a number.
                  </small>
                </>
              )}
            </div>
          )}

          {mode === 'update-password' && (
            <div className="form-field">
              <label className="form-label" htmlFor="auth-confirm-password">Confirm new password</label>
              <input
                id="auth-confirm-password"
                className="input"
                type={passwordVisible ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && <div className="form-error">{String(errors.confirmPassword.message)}</div>}
            </div>
          )}

          {(localError || authError) && <div className="form-error" role="alert">{localError || authError}</div>}

          {pendingConfirmationEmail && mode === 'login' && <div style={{ marginTop: 9 }}>
            <Button type="button" onClick={resendConfirmation} disabled={loading}>
              {loading ? 'Sending…' : 'Resend confirmation email'}
            </Button>
          </div>}

          {mode === 'login' && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '-4px 0 16px' }}>
              <Link to="/forgot-password" style={{ color: 'var(--primary)', fontSize: 11, fontWeight: 600 }}>
                Forgot password?
              </Link>
            </div>
          )}

          <Button type="submit" variant="primary" style={{ width: '100%', minHeight: 42 }} disabled={loading}>
            {loading ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Continue' : 'Sign in'}
            {!loading && <ArrowRight size={15} />}
          </Button>

          {mode !== 'forgot' && mode !== 'update-password' && (
            <p style={{ textAlign: 'center', margin: '20px 0 0', fontSize: 11 }}>
              {mode === 'signup' ? 'Already have an account?' : 'New to Finora?'}{' '}
              <Link
                to={mode === 'signup' ? '/login' : '/signup'}
                style={{ color: 'var(--primary)', fontWeight: 600 }}
              >
                {mode === 'signup' ? 'Sign in' : 'Create an account'}
              </Link>
            </p>
          )}

          {mode === 'forgot' && (
            <p style={{ textAlign: 'center', margin: '20px 0 0', fontSize: 11 }}>
              <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Back to login
              </Link>
            </p>
          )}

          {mode === 'update-password' && (
            <p style={{ textAlign: 'center', margin: '20px 0 0', fontSize: 11 }}>
              <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Back to sign in
              </Link>
            </p>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, color: 'var(--muted)', fontSize: 9, marginTop: 26 }}>
            <ShieldCheck size={13} /> Passwords are handled securely by Supabase
          </div>
        </form>
      </div>
    </div>
  );
}

function BrandPanel() {
  return (
    <aside className="auth-brand-panel">
      <Link to="/" className="brand">
        <Logo />
        <div className="brand-name" style={{ color: '#f4f3ec' }}>finora<span>.</span></div>
      </Link>
      <div className="auth-copy">
        <div className="demo-pill" style={{ background: 'rgb(255 255 255 / .09)', borderColor: 'rgb(255 255 255 / .16)', color: '#d4b26a' }}>
          Your money, in focus
        </div>
        <h1 className="serif">Know where your money goes.</h1>
        <p>A calmer way to understand your spending, make room for your priorities, and feel more in control.</p>
      </div>
      <div className="auth-note">Your personal finance workspace</div>
    </aside>
  );
}
