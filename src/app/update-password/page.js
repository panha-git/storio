import { redirect } from 'next/navigation';
import UpdatePasswordForm from '../components/update-password-form';
import { createClient } from '../../lib/supabase/server';

export const metadata = {
  title: 'Choose a new password — STORIO',
  description: 'Update the password for your STORIO account.',
};

export default async function UpdatePasswordPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if ((error && error.name !== 'AuthSessionMissingError') || !user) {
    redirect('/login?error=reset-session');
  }

  return <UpdatePasswordForm />;
}
