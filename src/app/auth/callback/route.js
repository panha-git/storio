import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';

function safeNextPath(value) {
  return value === '/update-password' ? value : '/';
}

export async function GET(request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const nextPath = safeNextPath(requestUrl.searchParams.get('next'));

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=auth-link', request.url));
  }

  try {
    const supabase = await createClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      return NextResponse.redirect(new URL('/login?error=auth-link', request.url));
    }

    const { data: { user }, error: verifyError } = await supabase.auth.getUser();
    if (verifyError || !user) {
      return NextResponse.redirect(new URL('/login?error=auth-link', request.url));
    }

    return NextResponse.redirect(new URL(nextPath, request.url));
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return NextResponse.redirect(new URL('/login?error=auth-unavailable', request.url));
  }
}
