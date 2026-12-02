'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { updatePasswordAction } from '../auth/actions';
import styles from './auth.module.css';

const initialState = { status: 'idle', message: '' };

export default function UpdatePasswordForm() {
  const [state, formAction, pending] = useActionState(updatePasswordAction, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const formRef = useRef(null);

  useEffect(() => {
    if (state.status === 'success') formRef.current?.reset();
  }, [state.status]);

  return (
    <main className={styles.page}>
      <section className={styles.storyPanel} aria-label="About STORIO">
        <Link className={styles.brand} href="/" aria-label="STORIO home">
          <span className={styles.brandMark} aria-hidden="true">S</span>
          <span>STORIO</span>
        </Link>
        <div className={styles.storyCopy}>
          <p className={styles.kicker}>A fresh start</p>
          <p className={styles.quote}>“Keep the moments. Begin again whenever you need.”</p>
          <p className={styles.storyNote}>Choose a new password to return to your personal stories.</p>
        </div>
        <p className={styles.tagline}>Easy to create. Beautiful to revisit. Meaningful to keep.</p>
      </section>

      <section className={styles.formPanel} aria-labelledby="update-password-title">
        <div className={styles.mobileBrand}>
          <Link className={styles.brand} href="/" aria-label="STORIO home">
            <span className={styles.brandMark} aria-hidden="true">S</span>
            <span>STORIO</span>
          </Link>
        </div>
        <div className={styles.formCard}>
          <p className={styles.formKicker}>Account access</p>
          <h1 className={styles.title} id="update-password-title">Choose a new password.</h1>
          <p className={styles.description}>Use at least 12 characters, with a letter and a number.</p>

          {state.status === 'error' && (
            <p className={styles.feedbackError} role="alert">{state.message}</p>
          )}
          {state.status === 'success' && (
            <p className={styles.feedbackSuccess} role="status">{state.message}</p>
          )}

          <form className={styles.form} action={formAction} ref={formRef}>
            <div className={styles.field}>
              <label htmlFor="new-password">New password</label>
              <div className={styles.passwordField}>
                <input
                  autoComplete="new-password"
                  id="new-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={12}
                  disabled={pending}
                />
                <button
                  className={styles.visibilityButton}
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  disabled={pending}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <div className={styles.field}>
              <label htmlFor="confirm-new-password">Confirm new password</label>
              <input
                autoComplete="new-password"
                id="confirm-new-password"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={12}
                disabled={pending}
              />
            </div>
            <button className={styles.submitButton} type="submit" disabled={pending}>
              {pending ? 'Updating…' : 'Update password'}
            </button>
          </form>
          <p className={styles.switchPrompt}>
            {state.status === 'success'
              ? <Link href="/">Return to STORIO</Link>
              : <>Need a fresh reset link? <Link href="/forgot-password">Request another</Link></>}
          </p>
        </div>
      </section>
    </main>
  );
}
