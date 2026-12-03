'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import styles from './auth.module.css';

const passwordMinimum = 12;
const productionOrigin = 'https://storio-five.vercel.app';

function authErrorMessage(error, mode) {
  const code = error?.code || '';
  const message = (error?.message || '').toLowerCase();

  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return 'Please confirm your email before signing in. Check your inbox and spam folder.';
  }
  if (
    code === 'invalid_credentials' ||
    message.includes('invalid login credentials') ||
    message.includes('invalid email or password')
  ) {
    return 'That email and password do not match. Check your details or reset your password.';
  }
  if (
    code === 'user_already_exists' ||
    message.includes('already registered') ||
    message.includes('already exists')
  ) {
    return 'An account may already use this email. Try logging in or resetting your password.';
  }
  if (
    code === 'weak_password' ||
    message.includes('password should be') ||
    message.includes('password is too weak')
  ) {
    return `Choose a stronger password with at least ${passwordMinimum} characters.`;
  }
  if (code === 'invalid_email' || message.includes('invalid email')) {
    return 'Enter a valid email address and try again.';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    message.includes('rate limit') ||
    message.includes('too many requests')
  ) {
    return 'There have been too many requests. Wait a little while, then try again.';
  }
  if (message.includes('fetch') || message.includes('network')) {
    return 'We could not reach STORIO securely. Check your connection and try again.';
  }
  if (message.includes('must be configured')) {
    return 'Authentication is not configured for this deployment. Please contact the site owner.';
  }
  return mode === 'login'
    ? 'We could not sign you in. Check your details and connection, then try again.'
    : 'We could not complete that request. Check your connection and try again.';
}

function callbackUrl(nextPath) {
  const origin = process.env.NODE_ENV === 'production'
    ? productionOrigin
    : window.location.origin;
  const callback = new URL('/auth/callback', origin);
  callback.searchParams.set('next', nextPath);
  return callback.toString();
}

export default function AuthForm({ mode, initialError = '', blocked = false }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [successMessage, setSuccessMessage] = useState('');
  const isBlocked = blocked;

  const content = {
    signup: {
      eyebrow: 'Begin your story',
      title: 'Make room for the moments that matter.',
      description: 'Create a STORIO account to begin building a personal home for your memories.',
      button: 'Create account',
    },
    login: {
      eyebrow: 'Welcome back',
      title: 'Your stories are waiting.',
      description: 'Sign in to continue with STORIO.',
      button: 'Sign in',
    },
    forgot: {
      eyebrow: 'Account access',
      title: 'Let’s get you back in.',
      description: 'Enter your account email and we’ll send a secure password reset link if an account matches.',
      button: 'Send reset link',
    },
  }[mode];

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (mode === 'signup') {
      if (password.length < passwordMinimum) {
        setErrorMessage(`Use a password with at least ${passwordMinimum} characters.`);
        return;
      }
      if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setErrorMessage('Include at least one letter and one number in your password.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Those passwords do not match.');
        return;
      }
    }

    setPending(true);
    try {
      const supabase = createClient();

      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: callbackUrl('/') },
        });
        if (error) throw error;

        if (data.session) {
          const { data: verified, error: verifyError } = await supabase.auth.getUser();
          if (verifyError || !verified.user) {
            setErrorMessage('Your account was created, but we could not verify the session. Refresh and sign in to continue.');
            return;
          }
          router.replace('/');
          router.refresh();
          return;
        }

        setSuccessMessage('If this address can be registered, a confirmation email is on its way. Check your inbox and spam folder.');
        return;
      }

      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        const { data: verified, error: verifyError } = await supabase.auth.getUser();
        if (verifyError || !verified.user) {
          setErrorMessage('We could not verify your sign-in. Please try again.');
          return;
        }
        router.replace('/');
        router.refresh();
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: callbackUrl('/update-password'),
      });
      if (error) throw error;

      setSuccessMessage('If an account matches that email, a password reset link is on its way. Check your inbox and spam folder.');
    } catch (requestError) {
      if (!(requestError instanceof Error)) throw requestError;
      setErrorMessage(authErrorMessage(requestError, mode));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.storyPanel} aria-label="About STORIO">
        <Link className={styles.brand} href="/" aria-label="STORIO home">
          <span className={styles.brandMark} aria-hidden="true">S</span>
          <span>STORIO</span>
        </Link>
        <div className={styles.storyCopy}>
          <p className={styles.kicker}>Your life, beautifully told</p>
          <p className={styles.quote}>“The moments you keep become the stories you return to.”</p>
          <p className={styles.storyNote}>A thoughtful place for the memories that make you, you.</p>
        </div>
        <p className={styles.tagline}>Easy to create. Beautiful to revisit. Meaningful to keep.</p>
      </section>

      <section className={styles.formPanel} aria-labelledby="auth-title">
        <div className={styles.mobileBrand}>
          <Link className={styles.brand} href="/" aria-label="STORIO home">
            <span className={styles.brandMark} aria-hidden="true">S</span>
            <span>STORIO</span>
          </Link>
        </div>
        <div className={styles.formCard}>
          <p className={styles.formKicker}>{content.eyebrow}</p>
          <h1 className={styles.title} id="auth-title">{content.title}</h1>
          <p className={styles.description}>{content.description}</p>

          {errorMessage && (
            <p className={styles.feedbackError} role="alert">{errorMessage}</p>
          )}
          {successMessage && (
            <p className={styles.feedbackSuccess} role="status">{successMessage}</p>
          )}

          <form className={styles.form} onSubmit={handleSubmit} noValidate={false}>
            <div className={styles.field}>
              <label htmlFor={`${mode}-email`}>Email address</label>
              <input
                autoComplete="email"
                id={`${mode}-email`}
                name="email"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck="false"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={pending || isBlocked}
              />
            </div>

            {mode !== 'forgot' && (
              <>
                <div className={styles.field}>
                  <label htmlFor={`${mode}-password`}>Password</label>
                  <div className={styles.passwordField}>
                    <input
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      id={`${mode}-password`}
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={mode === 'signup' ? passwordMinimum : undefined}
                      aria-describedby={mode === 'signup' ? 'password-requirements' : undefined}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={pending || isBlocked}
                    />
                    <button
                      className={styles.visibilityButton}
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                      disabled={pending || isBlocked}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {mode === 'signup' && (
                    <p className={styles.fieldHint} id="password-requirements">
                      At least {passwordMinimum} characters, including a letter and a number.
                    </p>
                  )}
                </div>

                {mode === 'signup' && (
                  <div className={styles.field}>
                    <label htmlFor="signup-confirm-password">Confirm password</label>
                    <input
                      autoComplete="new-password"
                      id="signup-confirm-password"
                      name="confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={passwordMinimum}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      disabled={pending || isBlocked}
                    />
                  </div>
                )}
              </>
            )}

            {mode === 'login' && (
              <div className={styles.forgotRow}>
                <Link href="/forgot-password">Forgot password?</Link>
              </div>
            )}

            <button className={styles.submitButton} type="submit" disabled={pending || isBlocked}>
              {pending ? 'Please wait…' : content.button}
            </button>
          </form>

          <p className={styles.switchPrompt}>
            {mode === 'signup' && <>Already have an account? <Link href="/login">Sign in</Link></>}
            {mode === 'login' && <>New to STORIO? <Link href="/signup">Create an account</Link></>}
            {mode === 'forgot' && <>Remembered your password? <Link href="/login">Return to sign in</Link></>}
          </p>
          <Link className={styles.backLink} href="/">Back to STORIO</Link>
        </div>
      </section>
    </main>
  );
}
