import { redirect } from 'next/navigation';
import { createClient } from '../../lib/supabase/server';
import AuthForm from './auth-form';

const authMessages = {
  'auth-link':
    'That confirmation or reset link is invalid, expired, or already used. Request a fresh link and try again.',
  'reset-session':
    'Your password reset session is missing or expired. Request a new reset email to continue.',
  'auth-unavailable':
    'We could not verify that link right now. Check your connection and try again; if it continues, request a fresh link.',
  'session-check':
    'We could not verify your session right now. Refresh this page before continuing.',
};

export default async function AuthPage({ mode, searchParams }) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  const params = await searchParams;
  const sessionMissing = error?.name === 'AuthSessionMissingError';

  if ((!error || sessionMissing) && user) {
    redirect(mode === 'forgot' ? '/update-password' : '/');
  }

  const requestedError = typeof params?.error === 'string'
    && Object.prototype.hasOwnProperty.call(authMessages, params.error)
    ? authMessages[params.error]
    : '';
  const initialError = error && !sessionMissing
    ? authMessages['session-check']
    : requestedError;

  return (
    <AuthForm
      mode={mode}
      initialError={initialError}
      blocked={Boolean(error && !sessionMissing)}
    />
  );
}
