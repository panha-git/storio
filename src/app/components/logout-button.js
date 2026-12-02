'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

export default function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleLogout() {
    setPending(true);
    setErrorMessage('');
    try {
      const { error } = await createClient().auth.signOut();
      if (error) {
        setErrorMessage('We could not sign you out. Please try again.');
        return;
      }
      router.replace('/');
      router.refresh();
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      setErrorMessage('We could not reach STORIO to sign you out. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button className="header-auth-link header-logout" type="button" onClick={handleLogout} disabled={pending}>
        {pending ? 'Signing out…' : 'Log out'}
      </button>
      {errorMessage && <span className="header-auth-error" role="status">{errorMessage}</span>}
    </>
  );
}
