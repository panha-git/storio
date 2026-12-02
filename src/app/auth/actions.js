'use server';

import { createClient } from '../../lib/supabase/server';

const passwordMinimum = 12;

export async function updatePasswordAction(previousState, formData) {
  const password = String(formData.get('password') || '');
  const confirmPassword = String(formData.get('confirmPassword') || '');

  if (password.length < passwordMinimum) {
    return {
      status: 'error',
      message: `Use a password with at least ${passwordMinimum} characters.`,
    };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      status: 'error',
      message: 'Include at least one letter and one number in your password.',
    };
  }
  if (password !== confirmPassword) {
    return { status: 'error', message: 'Those passwords do not match.' };
  }

  const supabase = await createClient();
  const { data: { user }, error: verifyError } = await supabase.auth.getUser();
  if ((verifyError && verifyError.name !== 'AuthSessionMissingError') || !user) {
    return {
      status: 'error',
      message: 'Your reset link is invalid or expired. Request a fresh reset email.',
    };
  }

  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      const message = error.code === 'weak_password'
        ? `Choose a stronger password with at least ${passwordMinimum} characters.`
        : 'We could not update your password. Check your connection and try again.';
      return { status: 'error', message };
    }
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return {
      status: 'error',
      message: 'We could not reach STORIO to update your password. Check your connection and try again.',
    };
  }

  return { status: 'success', message: 'Your password has been updated.' };
}
